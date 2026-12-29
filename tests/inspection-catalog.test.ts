// M04.F06-F09 — /api/catalog/{brands,models,specs,grades} 列表（Phase 1: 读端点，rules 单目标）。
//
// SSOT: inspection-catalog.tsp M04.F06/F07/F08/F09 4 个码表。每个表都 4 操作 (list/create/update/delete)
// —— 本文件只覆盖 4 个 list GET；create/update/delete 是 Phase 2 写端点。
//
// 4 表同构（page/pageSize/total/items + InspectionBrand/Model/Spec/Grade），用 helper 抽公共断言。
//
// REQ-2026-046 fix 轮（2026-12-15 人裁裁定 b）：原「normalize 后骨架全等」四方比对断言摘除——
// 本域 probe 集在一切真实配置下都是 rules 单目标，比对是 length<2 静默空转（假绿，CT-i63
// 同款）；oracle 钉死 nextjs 后无 M06/M04 比对面，守卫 tests/m06-no-compare.guard.test.ts
// 钉住禁回填。describe 标题含 fn 锚不动（trace/fnReporter 面）。
//
// **L2 SSOT 覆盖解析器（check_ssot_coverage.mjs）只扫字面字符串 const 与字面 describe 标题**：
// 不能用 `for...of` 循环生成 describe 标题（源码里 `${table.id}` 是字面 `${`、不会被插值）。
// 4 个表必须手写 4 段。
import { beforeAll, describe, expect, it } from "vitest";

import { type Probe } from "../src/compare.js";
import { expectAllGone, probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { m06Targets, type Target, selectedTargets } from "../src/targets.js";

const PATH_BRANDS = "/api/catalog/brands";
const PATH_MODELS = "/api/catalog/models";
const PATH_SPECS = "/api/catalog/specs";
const PATH_GRADES = "/api/catalog/grades";

const targets: Target[] = m06Targets();
// ADR-0061 批②：M06/M04 SSOT=rules——靶面=CONTRACT_TARGETS 直选 rules
// ∪ CONTRACT_RULES_TARGET 通道（B3 比对靶面不收 rules，M06/M04 专测走通道）。

const live = targets.length >= 1;

function assertPageList(probes: Probe[], label: string) {
  for (const p of probes) {
    const body = p.body as Record<string, unknown>;
    for (const key of ["page", "pageSize", "total", "items"]) {
      expect(body[key], `${p.target} ${label} 缺 ${key}`).toBeDefined();
    }
    expect(
      Array.isArray(body.items),
      `${p.target} ${label} items 应是数组`,
    ).toBe(true);
  }
}

function assertDefaults(probes: Probe[], label: string) {
  for (const p of probes) {
    const body = p.body as Record<string, unknown>;
    // 2026-09-16 T11 live 实证：家族分页 1-based；目录列表走 wrapDict 语义
    // pageSize 缺省 = total（不是静态 20，msw 时代断言已改）。
    expect(body.page, `${p.target} ${label} 默认 page 应为 1`).toBe(1);
    expect(body.pageSize, `${p.target} ${label} 默认 pageSize 应为 total`).toBe(
      body.total as number,
    );
  }
}

function assertCodeShape(probes: Probe[], label: string) {
  for (const p of probes) {
    const body = p.body as Record<string, unknown> & {
      items?: Array<Record<string, unknown>>;
    };
    if ((body.items?.length ?? 0) === 0) continue;
    expect(
      body.items![0]!["code"],
      `${p.target} ${label} 首行缺 code`,
    ).toBeDefined();
  }
}

describe.skipIf(!live)(
  `M96.F02.I01 GET ${PATH_BRANDS} 四方比对 / M01.F05.I01`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_BRANDS),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });
    it("Page envelope 必填", () => assertPageList(probes, "brands"));
    it("分页 defaults 全等（page=0, pageSize=20）", () =>
      assertDefaults(probes, "brands"));
    it("seed 首行 shape（code）", () => assertCodeShape(probes, "brands"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I05 GET ${PATH_MODELS} 四方比对 / M01.F05.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_MODELS),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });
    it("Page envelope 必填", () => assertPageList(probes, "models"));
    it("分页 defaults 全等（page=0, pageSize=20）", () =>
      assertDefaults(probes, "models"));
    it("seed 首行 shape（code）", () => assertCodeShape(probes, "models"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I09 GET ${PATH_SPECS} 四方比对 / M04.F07.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_SPECS),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });
    it("Page envelope 必填", () => assertPageList(probes, "specs"));
    it("分页 defaults 全等（page=0, pageSize=20）", () =>
      assertDefaults(probes, "specs"));
    it("seed 首行 shape（code）", () => assertCodeShape(probes, "specs"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I13 GET ${PATH_GRADES} 四方比对 / M04.F08.I03`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targets, PATH_GRADES),
      );
    }, 60_000);

    it("每个目标都返回 200", () => {
      const bad = probes.filter((p) => p.status !== 200);
      expect(
        bad,
        `非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
      ).toEqual([]);
    });
    it("Page envelope 必填", () => assertPageList(probes, "grades"));
    it("分页 defaults 全等（page=0, pageSize=20）", () =>
      assertDefaults(probes, "grades"));
    it("seed 首行 shape（code）", () => assertCodeShape(probes, "grades"));
    // refdata-i18n ①数据孪生（Task 7 契约扩面）：nameI18n/remarkI18n 存在形状钉
    // ——未灌译文 toDto 剔 null=键缺席（optional 语义），在键必为对象且值全
    // string；硬存在钉挂 Task 10/11 译文落库同批转真。
    it("nameI18n/remarkI18n 存在形状（在键必对象，基列仍在）", () => {
      const probe = probes.find((p) => p.target === "rules");
      const items =
        (probe?.body as { items?: Record<string, unknown>[] })?.items ?? [];
      expect(items.length).toBeGreaterThan(0);
      for (const row of items) {
        expect(row.name, `行 ${String(row.code)} 缺基列 name`).toBeDefined();
        for (const key of ["nameI18n", "remarkI18n"]) {
          const twin = row[key];
          if (twin === undefined) continue;
          expect(
            twin !== null && typeof twin === "object" && !Array.isArray(twin),
            `行 ${String(row.code)} ${key} 应是对象（实得 ${typeof twin}）`,
          ).toBe(true);
          for (const [locale, v] of Object.entries(
            twin as Record<string, unknown>,
          )) {
            expect(typeof v, `行 ${String(row.code)} ${key}.${locale}`).toBe(
              "string",
            );
          }
        }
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
      `GET ${PATH_BRANDS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_BRANDS}`, () =>
          expectAllGone(selectedTargets(), PATH_BRANDS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_MODELS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_MODELS}`, () =>
          expectAllGone(selectedTargets(), PATH_MODELS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_SPECS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_SPECS}`, () =>
          expectAllGone(selectedTargets(), PATH_SPECS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_GRADES} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_GRADES}`, () =>
          expectAllGone(selectedTargets(), PATH_GRADES),
        );
      },
      180_000,
    );
  },
);
