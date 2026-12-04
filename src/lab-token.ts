// lab CT 鉴权 fixture（2026-12-05 三缺陷批④ 建，print-token.ts 同族 HS256 形）。
//
// 用途：require-tenant 401/403 分档 + refresh 租户保留链的**受控实验**——
// 自铸 token 与服务同源密钥（LAB_JWT_SECRET/LAB_JWT_ISSUER env fail-fast），
// 只操纵目标 claim、其余 claim（sub）照抄真实登录 token，排除混淆变量。
// 服务面 = lab 家族 HS256 resource 语义（nextjs/rules requireTenant；
// claim 形状照 nextjs LabJwtSigner.issue：sub/iat/exp/typ=access/iss/tenant_id?）。
import { createHmac } from "node:crypto";

const MIN_SECRET_BYTES = 32;

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export interface MintLabOptions {
  /** sub claim（缺省 "ct-lab"；受控实验建议照抄真实登录 token 的 sub） */
  sub?: string;
  /** tenant_id claim（ADR-0019：缺省不带，给 403 用例用） */
  tenantId?: string;
  /** TTL 秒（缺省 3600；负值 = 已过期 token，refresh 链 ignoreExpiration 用例用） */
  ttlSeconds?: number;
}

/** 铸 HS256 Bearer token（lab 家族语义面）。env 缺失/弱密钥即抛，无兜底。 */
export function mintLabToken(opts: MintLabOptions = {}): string {
  const secret = process.env.LAB_JWT_SECRET;
  if (!secret) {
    throw new Error(
      "LAB_JWT_SECRET required (>=32 bytes). lab fixture 与被测服务须同源 env。",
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
    throw new Error(
      "LAB_JWT_ISSUER required (家族统一 lab-management-system).",
    );
  }
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims: Record<string, unknown> = {
    sub: opts.sub ?? "ct-lab",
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
