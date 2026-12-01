// print CT 鉴权 fixture（2026-12-01 print 立项批 Task 9 建；同日 HS256 接线批改铸）。
//
// print 服务是独立 Java 渲染服务（:5215），jwtDecoder = 家族 HS256 SecretKeySpec
// （LAB_JWT_SECRET / LAB_JWT_ISSUER env，无默认禁兜底；无 JWKS 端点——家族 IdP/lab
// 签发是 HS256 对称密钥）。RS256 自铸链（node:crypto RSA 钥对 + 127.0.0.1:5799
// JWKS HTTP 服务 + .state/print-ct-rsa.json 盘上钥件）随 HS256 接线批退役。
//
// 现款：本 fixture 直接铸 HS256 token，密钥自 env 注入（fail-fast 无兜底）：
//   LAB_JWT_SECRET   >=32 字节（与 print 起服同源；家族 dev 值见 nextjs .env.example）
//   LAB_JWT_ISSUER   家族统一 lab-management-system
// live 跑法（print 起服与 CT run 用同一对 env 值）：
//   SERVER_PORT=5215 LAB_JWT_SECRET=... LAB_JWT_ISSUER=lab-management-system \
//     mvn spring-boot:run
//   CONTRACT_TARGETS=print TRACE_MAP=1 npx vitest run tests/print.test.ts
// claim 形状照家族（nextjs LabJwtSigner.issue）：sub/iat/exp/typ=access/iss/tenant_id?
// （tenant_id 按参携带——403 用例显式不带，requireTenant 短路面）。
import { createHmac } from "node:crypto";

const MIN_SECRET_BYTES = 32;

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export interface MintOptions {
  /** tenant_id claim（ADR-0019：缺省不带给 403 用例用） */
  tenantId?: string;
  /** TTL 秒（缺省 3600，与家族 token 对齐） */
  ttlSeconds?: number;
}

/** 铸 HS256 Bearer token（print resource server 语义面）。env 缺失/弱密钥即抛，无兜底。 */
export function mintPrintToken(opts: MintOptions = {}): string {
  const secret = process.env.LAB_JWT_SECRET;
  if (!secret) {
    throw new Error(
      "LAB_JWT_SECRET required (>=32 bytes). print fixture 与 print 起服须同源 env。",
    );
  }
  const secretBytes = Buffer.byteLength(secret, "utf8");
  if (secretBytes < MIN_SECRET_BYTES) {
    throw new Error(
      `LAB_JWT_SECRET must be >=${MIN_SECRET_BYTES} bytes (got ${secretBytes}). Use openssl rand -base64 48.`,
    );
  }
  const issuer = process.env.LAB_JWT_ISSUER;
  if (!issuer) {
    throw new Error("LAB_JWT_ISSUER required (家族统一 lab-management-system).");
  }
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims: Record<string, unknown> = {
    sub: "ct-print",
    iat: now,
    exp: now + (opts.ttlSeconds ?? 3600),
    typ: "access",
    iss: issuer,
  };
  if (opts.tenantId !== undefined) {
    claims.tenant_id = opts.tenantId;
  }
  const payload = b64url(JSON.stringify(claims));
  const signature = b64url(
    createHmac("sha256", Buffer.from(secret, "utf8"))
      .update(`${header}.${payload}`)
      .digest(),
  );
  return `${header}.${payload}.${signature}`;
}
