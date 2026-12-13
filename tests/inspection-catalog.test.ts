// M96.F02 — /api/catalog/{brands,models,specs,grades} 列表 四方比对（Phase 1: 读端点）。
//
// SSOT: inspection-catalog.tsp M04.F06/F07/F08/F09 4 个码表。每个表都 4 操作 (list/create/update/delete)
// —— 本文件只覆盖 4 个 list GET；create/update/delete 是 Phase 2 写端点。
//
// 4 表同构（page/pageSize/total/items + InspectionBrand/Model/Spec/Grade），用 helper 抽公共断言。
//
// **L2 SSOT 覆盖解析器（check_ssot_coverage.mjs）只扫字面字符串 const 与字面 describe 标题**：
// 不能用 `for...of` 循环生成 describe 标题（源码里 `${table.id}` 是字面 `${`、不会被插值）。
// 4 个表必须手写 4 段。
import { beforeAll, describe, expect, it } from "vitest";

import {
  compareBodies,
  formatDivergences,
  type Probe,
} from "../src/compare.js";
import { expectAllGone, probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { type Target, selectedTargets } from "../src/targets.js";

const PATH_BRANDS = "/api/catalog/brands";
const PATH_MODELS = "/api/catalog/models";
const PATH_SPECS = "/api/catalog/specs";
const PATH_GRADES = "/api/catalog/grades";

const targets: Target[] = selectedTargets().filter((t) =>
  // 终审修3（2026-11-24）：nextjs 迁移域 30 路由物理删除（直连批 T6——浏览器
  // 直连 rules 5214），nextjs 不再是本域活目标（打必 404 假红）——target 收窄
  // 到 rules canonical（calc.test.ts 单目标先例）；live 阈值随单目标降 >=1。
  t.name === "rules",
);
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

function assertBodies(probes: Probe[], label: string) {
  // pageSize 缺省是数据派生（wrapDict=total）：aspnetcore memory provider 空仓 ≠ PG total，
  // 跨 provider 恒不可能相等 → 与 items/total 同列 drop。
  const drop = ["items", "total", "pageSize"];
  const divergences = compareBodies(probes, targets, drop);
  expect(divergences, `\n${formatDivergences(divergences)}\n`).toEqual([]);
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
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes, "brands"));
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
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes, "models"));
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
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes, "specs"));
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
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes, "grades"));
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
