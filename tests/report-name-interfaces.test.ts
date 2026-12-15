// M06.F09 — /api/report-name-interfaces 列表 + 详情 + links list（Phase 1: GET 读端点，rules 单目标）。
//
// SSOT: report-name-interfaces.tsp M06.F09 报告名称级样品扩展属性界面 CRUD + link/unlink
// （2026-11-10 人裁，参考 param-interfaces 同构；取代 inspection_report_names.ext_fields）。
// 本文件覆盖：GET list + GET {code} + GET /links（GET /links 走 ADR-0034 §3 自然豁免，
// suite L5 EXEMPT_PREFIXES——写侧见 report-name-interfaces-write.test.ts）。
//
// REQ-2026-046 fix 轮（2026-12-15 人裁裁定 b）：原「normalize 后骨架全等」「404 envelope
// shape 全等」「status 全等」四方比对断言摘除——本域 probe 集在一切真实配置下都是 rules
// 单目标，比对是 length<2 静默空转（假绿，CT-i63 同款）；oracle 钉死 nextjs 后无 M06/M04
// 比对面，守卫 tests/m06-no-compare.guard.test.ts 钉住禁回填。
import { beforeAll, describe, expect, it } from "vitest";

import { type Probe } from "../src/compare.js";
import { expectAllGone, probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { m06Targets, type Target, selectedTargets } from "../src/targets.js";

const PATH_LIST = "/api/report-name-interfaces";
// 详情路径用 UUID sentinel：SSOT 覆盖解析器把 UUID 段归一为 `{*}`，与 SSOT `{code}` 对齐。
const PATH_DETAIL =
  "/api/report-name-interfaces/00000000-0000-0000-0000-00000000dead";
const PATH_LINKS = "/api/report-name-interfaces/links";

const targets: Target[] = m06Targets();
// ADR-0061 批②：M06/M04 SSOT=rules——靶面=CONTRACT_TARGETS 直选 rules
// ∪ CONTRACT_RULES_TARGET 通道（B3 比对靶面不收 rules，M06/M04 专测走通道）。

const live = targets.length >= 1;

describe.skipIf(!live)(
  `M06.F09.I01 GET ${PATH_LIST} 四方比对 / M01.F05.I01`,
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

    it("Page<ReportNameInterface> envelope 必填", () => {
      for (const p of probes) {
        const body = p.body as Record<string, unknown>;
        for (const key of ["page", "pageSize", "total", "items"]) {
          expect(body[key], `${p.target} list 缺 ${key}`).toBeDefined();
        }
        expect(Array.isArray(body.items), `${p.target} items 应是数组`).toBe(
          true,
        );
      }
    });
  },
);

describe.skipIf(!live)(
  `M06.F09.I02 GET ${PATH_DETAIL} 四方比对 / M00.F01.I01`,
  () => {
    let probes: Probe[];

    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_DETAIL),
      );
    }, 60_000);

    it("不存在 code → 各后端全 404", () => {
      for (const p of probes) {
        expect(p.status, `${p.target} 期望 404 实得 ${p.status}`).toBe(404);
      }
    });
  },
);

// CT 本地锚 M96.F02.I03（SSOT 侧 GET list 走 ADR-0034 §3 自然豁免无 I##，同 param-interfaces 先例）
describe.skipIf(!live)(
  `M96.F02.I03 GET ${PATH_LINKS} 四方比对 / M01.F04.I02`,
  () => {
    let probes: Probe[];

    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_LINKS),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });

    it("Page<ReportNameInterfaceLink> envelope 必填", () => {
      for (const p of probes) {
        const body = p.body as Record<string, unknown>;
        for (const key of ["page", "pageSize", "total", "items"]) {
          expect(body[key], `${p.target} links list 缺 ${key}`).toBeDefined();
        }
        expect(Array.isArray(body.items), `${p.target} items 应是数组`).toBe(
          true,
        );
      }
    });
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

    it(
      `GET ${PATH_LINKS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LINKS}`, () =>
          expectAllGone(selectedTargets(), PATH_LINKS),
        );
      },
      180_000,
    );
  },
);
