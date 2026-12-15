// M06.F05 — /api/calculation-methods 列表 + 详情（Phase 1: 读端点，rules 单目标）。
//
// SSOT: calculation-methods.tsp M06.F05 计算方法（复合主键 object + parameter）。
// 本文件只覆盖 GET list + GET {object}/{parameter}；POST/PUT/DELETE 是 Phase 2。
// 详情走 DEAD_CODE 双段路径 —— 验证 404 envelope shape。
// REQ-2026-046 fix 轮（2026-12-15 人裁裁定 b）：原四方比对断言摘除——本域 probe 集
// 在一切真实配置下都是 rules 单目标，比对是 length<2 静默空转（假绿，CT-i63 同款）；
// oracle 钉死 nextjs 后无 M06/M04 比对面，守卫测试 tests/m06-no-compare.guard.test.ts
// 钉住禁回填。
import { beforeAll, describe, expect, it } from "vitest";

import { type Probe } from "../src/compare.js";
import { expectAllGone, probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { m06Targets, type Target, selectedTargets } from "../src/targets.js";

const PATH_LIST = "/api/calculation-methods";
// 双段路径用 UUID sentinel：SSOT 覆盖解析器的 normalize 把 UUID 段归一为 `{*}`，
// 与 SSOT 的 `{inspectionObjectCode}/{inspectionParameterCode}` 模板对齐。
const PATH_DETAIL =
  "/api/calculation-methods/00000000-0000-0000-0000-00000000dead/00000000-0000-0000-0000-00000000dead";

const targets: Target[] = m06Targets();
// ADR-0061 批②：M06/M04 SSOT=rules——靶面=CONTRACT_TARGETS 直选 rules
// ∪ CONTRACT_RULES_TARGET 通道（B3 比对靶面不收 rules，M06/M04 专测走通道）。

const live = targets.length >= 1;

describe.skipIf(!live)(
  `M96.F02.I01 GET ${PATH_LIST} 四方比对 / M01.F05.I01`,
  () => {
    let probes: Probe[];

    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_LIST),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });

    it("CalculationMethod[] 数组（不分页，按双复合主键 — 见 query 过滤）", () => {
      // SSOT: listCalculationMethods 返回 CalculationMethod[] | ErrorResponse，
      // 不是 Page<>（无 page/pageSize/total）。
      for (const p of probes) {
        expect(Array.isArray(p.body), `${p.target} list 应是数组`).toBe(true);
      }
    });

    // REQ-2026-046 fix 轮（2026-12-15 人裁裁定 b）：本文件 probe 集在一切真实配置下
    // 都是 rules 单目标（nextjs 无 M06/M04 面），原「normalize 后骨架全等」比对
    // 断言是 length<2 静默空转（假绿，CT-i63 同款）——摘除（守卫测试钉住禁回填）。

    // 表无 id 列——list 行附加派生 id `cr-<obj>-<param>`（nextjs 首创、POST/single
    // 同形；tech-req tr- 面同批修，2026-11-22）。终审修3：nextjs 路由已删，
    // rules canonical 同款派生（src/routes/calculation-methods.ts）——断言面
    // 平移到 rules，其余栈对齐挂账另批。
    it("rules list 行带派生 id=cr-<obj>-<param>", () => {
      const nx = probes.find((p) => p.target === "rules");
      if (!nx) return;
      expect(Array.isArray(nx.body), "rules list 应是数组").toBe(true);
      const rows = nx.body as Array<Record<string, string>>;
      expect(rows.length, "种子面应非空").toBeGreaterThan(0);
      for (const r of rows.slice(0, 5)) {
        expect(
          r.id,
          `行 ${r.inspectionParameterCode} 须带派生 id`,
        ).toBe(`cr-${r.inspectionObjectCode}-${r.inspectionParameterCode}`);
      }
    });
  },
);

describe.skipIf(!live)(
  `M96.F02.I02 GET ${PATH_DETAIL} 四方比对 / M00.F01.I01`,
  () => {
    let probes: Probe[];

    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_DETAIL),
      );
    }, 60_000);

    it("不存在双段路径 → 4 后端全 404", () => {
      for (const p of probes) {
        expect(p.status, `${p.target} 期望 404 实得 ${p.status}`).toBe(404);
      }
    });

    // REQ-2026-046 fix 轮：原「404 envelope shape 全等」「status 全等」两比对断言
    // 同为 rules 单目标空转，随裁定 b 摘除（见文件头守卫注记）。
  },
);

// REQ-2026-044 批②摘面收口（ADR-0061 2026-12-13 人裁）：M06/M04 面已从全部非 rules
// 后端摘除，未知路径一律 404（2026-12-14 live 定性普查钉值，见 src/http.ts
// expectAllGone）；rules target 的 200 断言由上方 rulesOnly describe 承担。
// 标题不带 M/F/I 字面（fnReporter 误吸防护）。
describe.skipIf(!live)(
  "REQ-2026-044 批② 摘面 404 普查（非 rules target）",
  () => {
    it(
      `GET ${PATH_LIST} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LIST}`, () =>
          expectAllGone(selectedTargets(), PATH_LIST),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_DETAIL} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_DETAIL}`, () =>
          expectAllGone(selectedTargets(), PATH_DETAIL),
        );
      },
      180_000,
    );
  },
);
