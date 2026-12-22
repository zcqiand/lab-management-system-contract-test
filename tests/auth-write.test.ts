// M96.F02 — auth.tsp POST 写端点（Phase 2）。
//
// 覆盖：refresh/logout/switch-tenant/sso.callback。
// 这些不是「创行」探针，无 cleanup 注册 —— logout 后 token 失效是预期，
// refresh 命中才会返回新 token（错误 token 4xx 是契约面）。
//
// refresh 断言分档（2026-11-24 refresh-token 链批）：rules/nextjs 已落真路径
// （RT 验签 typ=refresh + saas 轮换），钉 200 + 双新 token 轮换面；其余目标
// refresh 属各自 declared gap，维持宽松 [200,400,401]。共享 login() helper 的
// 缓存语义是承重面不动——真路径用例走裸登录取全 body（拿 refreshToken）。
import { describe, expect, it } from "vitest";

import {
  client,
  login,
  probeAnonymous,
  probeGet,
  probeRequest,
  SEED_USER,
} from "../src/http.js";
import { mintLabToken } from "../src/lab-token.js";
import { type Target, m06Targets, selectedTargets } from "../src/targets.js";

const baseTargets: Target[] = selectedTargets();
// 靶面 = selectedTargets ∪ rules 通道（m06Targets）：full tier 的 CONTRACT_TARGETS
// 不含 rules（独立通道，2026-12-14 REQ-2026-044 批③引入），只迭代 selectedTargets
// 会让本文件全部 rules 腿（refresh/require-tenant 严格档 + logout/switch-tenant/
// sso.callback declared_gap 404 钉）静默不跑——2026-12-22 满档 live-floor 定性
// 实锤（M96.F02.I06 组塌缩 {nextjs} 单靶，gate L5 红）。去重按 name。
const targets: Target[] = [
  ...baseTargets,
  ...m06Targets().filter((t) => !baseTargets.some((x) => x.name === t.name)),
];
const live = targets.length >= 2;

// refresh 真路径目标（Task 3 rules + Task 5 nextjs）：缺字段 → 401（ADR-0019）
// garbage RT → 401（verify typ=refresh 验签闸）。
const REFRESH_STRICT_TARGETS = new Set(["rules", "nextjs"]);

// require-tenant 401/403 分档目标（2026-12-05 三缺陷批③）：rules/nextjs 已落
// R16 canonical 语义（rules 6b29a09 / nextjs 6517279），钉 401/403 逐字面；
// 其余目标维持匿名-401 宽档（anonymous-401.test.ts 面不动）。
const TENANT_GUARD_TARGETS = new Set(["rules", "nextjs"]);

/** 解 JWT payload（CT 侧只读：sub/tenant_id 受控实验用）。非 3 段即断言失败。 */
function decodeJwtClaims(jwt: string): { sub?: string; tenant_id?: string } {
  const parts = jwt.split(".");
  expect(parts.length, `期望 3 段 JWT，实得 ${parts.length} 段`).toBe(3);
  return JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8")) as {
    sub?: string;
    tenant_id?: string;
  };
}

// rules（X18 微服务）auth 最小面 = login/me/refresh（M01.F05.I01 + M00.F01.I01 +
// M01.F05.I04）；switch-tenant/sso/menus/permissions/native-login/logout 挂账 R3+
//（rules src/routes/auth.ts 头注 R2 裁量，alignment declared_gap）——这些端点
// rules 一律 404，CT 钉 404 实证（强于 skip：skip=0 门不脏，gap 有断言看门）。
const AUTH_DECLARED_GAP_TARGETS = new Set(["rules"]);

describe.skipIf(!live)(
  "M96.F02.I02 POST /api/auth/refresh 四方比对 / M00.F01.I01",
  () => {
    for (const target of targets) {
      if (REFRESH_STRICT_TARGETS.has(target.name)) {
        it(`${target.name} refresh(裸登录取 RT) → 200 + 双新 token + LoginResponse 必填面`, async () => {
          // 裸登录取全 body（login() 只回 token，拿不到 refreshToken）
          const http = client(target);
          const loginRes = await http.post("/api/auth/login", SEED_USER);
          expect(
            loginRes.status,
            `${target.name} 裸登录期望 200 实得 ${loginRes.status}`,
          ).toBe(200);
          const loginBody = loginRes.data as {
            token: string;
            refreshToken?: string;
          };
          expect(
            loginBody.refreshToken,
            `${target.name} 登录响应必须带 refreshToken（真路径前置）`,
          ).toBeTruthy();
          const oldToken = loginBody.token;
          const oldRt = loginBody.refreshToken!;

          // JWT iat/exp 秒粒度：login→refresh 同秒完成会铸出 claims 全等的
          // access token（逐字节同串），轮换断言吃同秒伪影——停 1.1s 保证 iat 跨秒
          //（2026-11-25 live 探针 rules 面实锤）。
          await new Promise((r) => setTimeout(r, 1100));

          const r = await probeAnonymous(target, "/api/auth/refresh", {
            method: "POST",
            body: { refreshToken: oldRt },
          });
          expect(
            r.status,
            `${target.name} refresh(真 RT) 期望 200 实得 ${r.status} body=${JSON.stringify(r.body).slice(0, 300)}`,
          ).toBe(200);
          const body = r.body as {
            token?: string;
            refreshToken?: string;
            user?: unknown;
            tenants?: unknown;
          };
          const parts = (body.token ?? "").split(".");
          expect(
            parts.length,
            `${target.name} 新 token 必须是 3 段 JWT，实得 ${parts.length} 段`,
          ).toBe(3);
          expect(
            body.token,
            `${target.name} 新 token 必须轮换（≠ 旧 token）`,
          ).not.toBe(oldToken);
          const rtParts = (body.refreshToken ?? "").split(".");
          expect(
            rtParts.length,
            `${target.name} 新 refreshToken 必须是 3 段 JWT，实得 ${rtParts.length} 段`,
          ).toBe(3);
          expect(
            body.refreshToken,
            `${target.name} 新 refreshToken 必须轮换（≠ 旧 RT，saas 轮换语义）`,
          ).not.toBe(oldRt);
          expect(
            body.user,
            `${target.name} LoginResponse.user 必填`,
          ).toBeTruthy();
          expect(
            body.tenants,
            `${target.name} LoginResponse.tenants 必填`,
          ).toBeTruthy();
        }, 30_000);

        it(`${target.name} refresh(garbage RT) → 401`, async () => {
          const r = await probeAnonymous(target, "/api/auth/refresh", {
            method: "POST",
            body: { refreshToken: "ct-garbage-refresh-token" },
          });
          expect(
            r.status,
            `${target.name} refresh( garbage RT) 期望 401 实得 ${r.status}`,
          ).toBe(401);
        }, 30_000);

        it(`${target.name} refresh(缺 refreshToken 字段) → 401`, async () => {
          const r = await probeAnonymous(target, "/api/auth/refresh", {
            method: "POST",
            body: {},
          });
          expect(
            r.status,
            `${target.name} refresh(缺字段) 期望 401（ADR-0019 禁兜底）实得 ${r.status}`,
          ).toBe(401);
        }, 30_000);

        // === 2026-12-05 三缺陷批②：租户保留链契约面 ===
        it(`${target.name} login RT 嵌已选租户 claim（与 token 同租户）`, async () => {
          const http = client(target);
          const loginRes = await http.post("/api/auth/login", SEED_USER);
          expect(loginRes.status).toBe(200);
          const loginBody = loginRes.data as {
            token: string;
            refreshToken: string;
          };
          const tokenClaims = decodeJwtClaims(loginBody.token);
          const rtClaims = decodeJwtClaims(loginBody.refreshToken);
          expect(
            rtClaims.tenant_id,
            `${target.name} RT 必须嵌已选租户 claim（批②，refresh 保留链锚）`,
          ).toBe(tokenClaims.tenant_id);
        }, 30_000);

        it(`${target.name} refresh(Authorization 头过期 access token) → 头 claim 保留已选租户（switch 后不回摆）`, async () => {
          const http = client(target);
          const loginRes = await http.post("/api/auth/login", SEED_USER);
          expect(loginRes.status).toBe(200);
          const loginBody = loginRes.data as {
            token: string;
            refreshToken: string;
            tenants?: { tenantId: string }[];
          };
          const claims = decodeJwtClaims(loginBody.token);
          // 取租户集末位（≠ login 已选首租户时即证明「头 claim 胜 RT claim」）
          const tenantList = loginBody.tenants ?? [];
          expect(
            tenantList.length,
            `${target.name} 登录响应必须带租户集（保留链前置）`,
          ).toBeGreaterThan(0);
          const chosenTenant =
            tenantList[tenantList.length - 1]!.tenantId ?? claims.tenant_id;
          // 铸已过期 access token（ttlSeconds 负值）：refresh 路由必须
          // ignoreExpiration 验签信其租户 claim（批②链第一环）
          const expired = mintLabToken({
            sub: claims.sub,
            tenantId: chosenTenant,
            ttlSeconds: -60,
          });
          const r = await http.post(
            "/api/auth/refresh",
            { refreshToken: loginBody.refreshToken },
            { headers: { authorization: `Bearer ${expired}` } },
          );
          expect(
            r.status,
            `${target.name} refresh(头链保留) 期望 200 实得 ${r.status} body=${JSON.stringify(r.data).slice(0, 300)}`,
          ).toBe(200);
          const newClaims = decodeJwtClaims(
            (r.data as { token: string }).token,
          );
          expect(
            newClaims.tenant_id,
            `${target.name} 新 token 租户必须保 Authorization 头 claim（不回摆首租户）`,
          ).toBe(chosenTenant);
          const newRtClaims = decodeJwtClaims(
            (r.data as { refreshToken: string }).refreshToken,
          );
          expect(
            newRtClaims.tenant_id,
            `${target.name} 轮换 RT 必须同步嵌保下来的租户`,
          ).toBe(chosenTenant);
        }, 30_000);
      } else {
        it(`${target.name} refresh(有效 token) → 200 + 新 token`, async () => {
          // 走登录拿真实 token → refresh 期望 200 + LoginResponse shape
          const token = await login(target);
          // refresh 需要原 refreshToken（不是 access token）；传一个不存在的应得到 401/400
          const r = await probeRequest(target, {
            method: "POST",
            path: "/api/auth/refresh",
            body: { refreshToken: token }, // 用 access token 当 refresh token 应 4xx
          });
          // 4 后端可能 200（同 JWT 兼 refresh）也可能 401（独立 refresh secret）
          expect(
            [200, 400, 401],
            `${target.name} refresh 期望 200/4xx 实得 ${r.status}`,
          ).toContain(r.status);
        }, 30_000);
      }
    }
  },
);

describe.skipIf(!live)(
  "M96.F02.I05 POST /api/auth/logout 四方比对 / M01.F05.I02",
  () => {
    for (const target of targets) {
      if (AUTH_DECLARED_GAP_TARGETS.has(target.name)) {
        it(`${target.name} logout → 404（auth 最小面 declared_gap，挂账 R3+）`, async () => {
          const r = await probeAnonymous(target, "/api/auth/logout", {
            method: "POST",
            body: { token: "ct-gap-probe" },
          });
          expect(
            r.status,
            `${target.name} logout 期望 404（未实现实证）实得 ${r.status}`,
          ).toBe(404);
        }, 30_000);
        continue;
      }
      it(`${target.name} logout → 200/204`, async () => {
        const token = await login(target);
        const r = await probeRequest(target, {
          method: "POST",
          path: "/api/auth/logout",
          body: { token },
        });
        expect(
          [200, 204],
          `${target.name} logout 期望 200/204 实得 ${r.status}`,
        ).toContain(r.status);
      }, 30_000);
    }
  },
);

describe.skipIf(!live)(
  "M96.F02.I03 POST /api/auth/switch-tenant 四方比对 / M01.F04.I02",
  () => {
    for (const target of targets) {
      if (AUTH_DECLARED_GAP_TARGETS.has(target.name)) {
        it(`${target.name} switch-tenant → 404（auth 最小面 declared_gap，挂账 R3+）`, async () => {
          const r = await probeAnonymous(target, "/api/auth/switch-tenant", {
            method: "POST",
            body: { tenantId: "00000000-0000-0000-0000-00000000dead" },
          });
          expect(
            r.status,
            `${target.name} switch-tenant 期望 404（未实现实证）实得 ${r.status}`,
          ).toBe(404);
        }, 30_000);
        continue;
      }
      it(`${target.name} switch-tenant(有效租户) → 200 + 真 JWT token`, async () => {
        const token = await login(target);
        // 有效租户从 /api/auth/me 拿（后端各自真实数据，不写死 demo 字面量）
        const me = await probeGet(target, "/api/auth/me", token);
        expect(me.status, `${target.name} /me 期望 200 实得 ${me.status}`).toBe(
          200,
        );
        const session = me.body as {
          currentTenantId?: string;
          tenants?: { tenantId: string }[];
        };
        const tid = session.currentTenantId ?? session.tenants?.[0]?.tenantId;
        expect(
          tid,
          `${target.name} /me 必须返回可切换租户（currentTenantId 或 tenants[0]）`,
        ).toBeTruthy();
        const r = await probeRequest(target, {
          method: "POST",
          path: "/api/auth/switch-tenant",
          body: { tenantId: tid },
          token,
        });
        expect(
          r.status,
          `${target.name} switch-tenant(有效) 期望 200 实得 ${r.status}`,
        ).toBe(200);
        // 2026-09-14 硬规则同步：真 HS256 token（3 段 base64url），
        // 防 opaque mock-jwt-tenant-${tid} 回归（lab-nextjs 曾漏网）
        const parts = ((r.body as { token?: string }).token ?? "").split(".");
        expect(
          parts.length,
          `${target.name} switch-tenant token 必须是 3 段 JWT，实得 ${parts.length} 段`,
        ).toBe(3);
      }, 30_000);

      it(`${target.name} switch-tenant → 200 或 4xx（tenant 不存在）`, async () => {
        await login(target);
        const r = await probeRequest(target, {
          method: "POST",
          path: "/api/auth/switch-tenant",
          body: { tenantId: "00000000-0000-0000-0000-00000000dead" },
        });
        expect(
          [200, 400, 404],
          `${target.name} switch-tenant 期望 200/4xx 实得 ${r.status}`,
        ).toContain(r.status);
      }, 30_000);
    }
  },
);

describe.skipIf(!live)(
  "M96.F02.I03 POST /api/auth/sso/callback 四方比对 / M01.F04.I02",
  () => {
    for (const target of targets) {
      if (AUTH_DECLARED_GAP_TARGETS.has(target.name)) {
        it(`${target.name} sso.callback → 404（auth 最小面 declared_gap，挂账 R3+）`, async () => {
          const r = await probeAnonymous(target, "/api/auth/sso/callback", {
            method: "POST",
            body: {
              grant_type: "authorization_code",
              code: "ct-invalid-code",
              redirect_uri: "http://localhost:5201/api/auth/sso/callback",
              state: "ct-state-fixture",
            },
          });
          expect(
            r.status,
            `${target.name} sso.callback 期望 404（未实现实证）实得 ${r.status}`,
          ).toBe(404);
        }, 30_000);
        continue;
      }
      it(`${target.name} sso.callback → 200/4xx/502（code 不可用）`, async () => {
        await login(target);
        const r = await probeRequest(target, {
          method: "POST",
          path: "/api/auth/sso/callback",
          body: {
            grant_type: "authorization_code",
            code: "ct-invalid-code",
            redirect_uri: "http://localhost:5201/api/auth/sso/callback",
            state: "ct-state-fixture",
          },
        });
        // code 不可用 → 400/401/422（code 真无效）；502 = saas 不可达时 exchange
        // 发不出去的网关语义（2026-09-29 人裁并入：nextjs/springboot/rails 三实现
        // 黑洞 saas 下统一 502，live run2-4 实锤；真 saas 可达时走 4xx 分支）。
        expect(
          [200, 400, 401, 422, 502],
          `${target.name} sso.callback 期望 2xx/4xx/502 实得 ${r.status}`,
        ).toContain(r.status);
      }, 30_000);
    }
  },
);

// 2026-09-15 Phase 2 去 msw：原 msw oracle 侧的 sso/callback happy-path MyTenant
// 形状锁已契约化为 shared OpenAPI 静态断言（tests/mytenant-shape.test.ts，spec §3.3）。
// 真后端 happy-path 需 saas 授权码 + state cookie 完整舞步，Phase 3 跟进（当前真后端
// 只跑上方 invalid-code 冒烟）。

// M96.F02.I06 require-tenant 401/403 分档（2026-12-05 三缺陷批③，rules 6b29a09 /
// nextjs 6517279）——R16 canonical 语义契约化：
//   缺头/garbage/验签失败 → 401「missing or invalid bearer token」
//   有效签名缺 tenant_id claim → 403 FORBIDDEN「tenant_id claim is required (ADR-0019)」
// 受控实验：自铸 token（src/lab-token.ts）只操纵目标 claim，sub 照抄真实登录
// token——403 用例与 200 用例除 tenant_id 外全等，排除混淆变量。
//
// 探针路径按 target 映射（2026-11-23 rules 域直连改造后两仓业务面不相交：
// nextjs 只剩自有域 BFF、rules 只承载搬过去的 rules 域）——各取一个
// requireTenant 守卫的 GET list 端点，语义同形（缺 claim 403 / 带 claim 200 /
// garbage 401 只看守卫不看数据面）。
const TENANT_GUARD_PROBE_PATH: Record<string, string> = {
  rules: "/api/inspection/standards",
  // nextjs 探针 2026-12-14 换 B3 自有域：/api/inspection/* 随 ADR-0061 批②
  // 已不在 nextjs（2026-11-24 迁移域 30 路由物理删除 + 批② 摘面收尾），
  // 旧路径 404 会让三档断言全假红。/api/contracts 是 nextjs requireTenant
  // 守卫的 GET list（route.ts:35），语义同形。
  nextjs: "/api/contracts",
};

describe.skipIf(!live)(
  "M96.F02.I06 require-tenant 401/403 分档 / M00.F01.I01",
  () => {
    for (const target of targets) {
      if (!TENANT_GUARD_TARGETS.has(target.name)) continue;
      const probePath = TENANT_GUARD_PROBE_PATH[target.name]!;

      it(`${target.name} 有效签名缺 tenant_id claim → 403 FORBIDDEN 逐字面`, async () => {
        const http = client(target);
        const loginRes = await http.post("/api/auth/login", SEED_USER);
        expect(
          loginRes.status,
          `${target.name} 裸登录期望 200 实得 ${loginRes.status}`,
        ).toBe(200);
        const claims = decodeJwtClaims(
          (loginRes.data as { token: string }).token,
        );
        const noTenant = mintLabToken({ sub: claims.sub });
        const r = await probeGet(target, probePath, noTenant);
        expect(
          r.status,
          `${target.name} 缺 claim 期望 403 实得 ${r.status} body=${JSON.stringify(r.body).slice(0, 300)}`,
        ).toBe(403);
        expect(r.body).toEqual({
          code: "FORBIDDEN",
          message: "tenant_id claim is required (ADR-0019)",
        });
      }, 30_000);

      it(`${target.name} 自铸 token 带真租户 claim → 200（fixture 与服务同源密钥）`, async () => {
        const http = client(target);
        const loginRes = await http.post("/api/auth/login", SEED_USER);
        expect(loginRes.status).toBe(200);
        const claims = decodeJwtClaims(
          (loginRes.data as { token: string }).token,
        );
        expect(
          claims.tenant_id,
          `${target.name} 登录 token 必须带 tenant_id（受控实验锚）`,
        ).toBeTruthy();
        const minted = mintLabToken({
          sub: claims.sub,
          tenantId: claims.tenant_id,
        });
        const r = await probeGet(target, probePath, minted);
        expect(
          r.status,
          `${target.name} 同源自铸带 claim 期望 200 实得 ${r.status} body=${JSON.stringify(r.body).slice(0, 300)}`,
        ).toBe(200);
      }, 30_000);

      it(`${target.name} garbage bearer → 401「missing or invalid bearer token」逐字面`, async () => {
        const http = client(target);
        const res = await http.get(probePath, {
          headers: { authorization: "Bearer ct-garbage.token.value" },
        });
        expect(
          res.status,
          `${target.name} garbage bearer 期望 401 实得 ${res.status}`,
        ).toBe(401);
        expect(res.data).toEqual({
          code: "UNAUTHORIZED",
          message: "missing or invalid bearer token",
        });
      }, 30_000);
    }
  },
);
