// print CT RS256 鉴权 fixture（2026-12-01 print 立项批次 Task 9）。
//
// print 服务是独立 Java 渲染服务（:5215），jwtDecoder = NimbusJwtDecoder.withJwkSetUri
// （RS256 默认，print.auth.jwk-set-uri property 无默认禁兜底，指向外部 JWKS 端点）。
// 家族 IdP（saas :5101）发 HS256 对称密钥 token 且无 JWKS 端点 → print 的 live 200 面
// 需要本 fixture 自举一条 RS256 链（Task 8 smoke 摘录：「live 面无家族 IdP 私钥，
// 留待 contract-test live 批」——即本件）：
//
//   1. node:crypto 生成 RSA-2048 密钥对，落 .state/print-ct-rsa.json（跨进程/跨 run
//      复用同一把——Nimbus 侧会缓存 JWKS，换钥会让已起 print 在缓存窗口内全部 401）
//   2. 本进程起极简 JWKS HTTP 服务（127.0.0.1:5799/jwks.json，端口字面量禁 env 兜底）；
//      EADDRINUSE = 前一个 vitest worker 已持有端口 → 直接复用（密钥盘上共享，
//      谁持有端口都服务同一份 JWKS；fileParallelism: false 串行下常规只有一份）
//   3. mintPrintToken({ tenantId }) 签 RS256 JWT（kid 对齐 JWKS；tenant_id claim
//      按参携带——403 用例显式不带，requireTenant 短路面）
//
// 与 print 的启动约定（live 跑法，print 仓 _work/smoke-probe-task8.md 同款）：
//   SERVER_PORT=5215 PRINT_AUTH_JWK_SET_URI=http://localhost:5799/jwks.json
// Nimbus 首次 decode 才拉 JWKS（懒加载）——print 先于本 fixture 起也不竞争。
import { createServer, type Server } from "node:http";
import {
  createPublicKey,
  createSign,
  generateKeyPairSync,
  randomUUID,
} from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const JWKS_PORT = 5799;
const KEY_FILE = resolve(".state", "print-ct-rsa.json");

interface RsaFixture {
  kid: string;
  privateKeyPem: string;
}

interface StoredFixture {
  kid: string;
  privateKeyPem: string;
  createdAt: number;
}

/** 读盘或首铸（单文件原子面：单机单 run 纪律下无并发写竞争；读失败重铸兜底）。 */
function loadOrCreateFixture(): RsaFixture {
  try {
    const stored = JSON.parse(
      readFileSync(KEY_FILE, "utf8"),
    ) as StoredFixture;
    if (stored.kid && stored.privateKeyPem) {
      return { kid: stored.kid, privateKeyPem: stored.privateKeyPem };
    }
  } catch {
    // 不存在/损坏 → 重铸
  }
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const fixture: RsaFixture = { kid: `ct-print-${randomUUID()}`, privateKeyPem: privateKey };
  mkdirSync(dirname(KEY_FILE), { recursive: true });
  writeFileSync(KEY_FILE, JSON.stringify({ ...fixture, createdAt: Date.now() } satisfies StoredFixture));
  return fixture;
}

/** 公钥 → JWKS 条目（kty/n/e 从 SPKI 导出，kid/use/alg 本 fixture 钉值）。 */
function jwkOf(fixture: RsaFixture): Record<string, string> {
  const jwk = createPublicKey(fixture.privateKeyPem).export({
    format: "jwk",
  }) as Record<string, string>;
  return {
    kid: fixture.kid,
    kty: jwk.kty,
    n: jwk.n,
    e: jwk.e,
    use: "sig",
    alg: "RS256",
  };
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

let serverStarted = false;

/**
 * 起 JWKS HTTP 服务（懒启动：login()/mintPrintToken 前调用）。
 * EADDRINUSE = 别的 worker 已在服务同一份 JWKS（密钥共享盘）→ 复用不报错。
 */
export function ensureJwksServer(): void {
  if (serverStarted) return;
  const fixture = loadOrCreateFixture();
  const body = JSON.stringify({ keys: [jwkOf(fixture)] });
  const server: Server = createServer((req, res) => {
    if (req.url === "/jwks.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(body);
      return;
    }
    res.writeHead(404);
    res.end();
  });
  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") return; // 复用既有实例（密钥同一把，JWKS 等价）
    throw err;
  });
  server.listen(JWKS_PORT, "127.0.0.1");
  serverStarted = true;
}

export interface MintOptions {
  /** tenant_id claim（ADR-0019：缺省不带给 403 用例用） */
  tenantId?: string;
  /** TTL 秒（缺省 3600，与家族 token 对齐） */
  ttlSeconds?: number;
}

/** 铸 RS256 Bearer token（print resource server 语义面）。 */
export function mintPrintToken(opts: MintOptions = {}): string {
  ensureJwksServer();
  const fixture = loadOrCreateFixture();
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(
    JSON.stringify({ alg: "RS256", typ: "JWT", kid: fixture.kid }),
  );
  const claims: Record<string, unknown> = {
    sub: "ct-print",
    iat: now,
    exp: now + (opts.ttlSeconds ?? 3600),
  };
  if (opts.tenantId !== undefined) {
    claims.tenant_id = opts.tenantId;
  }
  const payload = b64url(JSON.stringify(claims));
  const signature = b64url(
    createSign("RSA-SHA256")
      .update(`${header}.${payload}`)
      .sign(fixture.privateKeyPem),
  );
  return `${header}.${payload}.${signature}`;
}
