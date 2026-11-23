// M96.F02 — /api/inspection/{specialties,objects,parameters,standards} + 4 个 link 列表 四方比对（Phase 1）。
//
// SSOT: inspection-dictionary.tsp M06.F01/F02/F03/F04 + 4 junction link/unlink。
// 4 个 list 端点 page/pageSize/total/items + 4 个 junction list 端点。
// 本文件只覆盖 GET list；create/update/delete/link/unlink 是 Phase 2 写端点。
//
// **L2 SSOT 覆盖解析器（check_ssot_coverage.mjs）只扫字面字符串 const 与字面 describe 标题**：
// 不能用 `for...of` 循环生成 describe 标题（源码里 `${table.id}` 是字面 `${`、不会被插值）。
// 8 个端点必须手写 8 段。
import { beforeAll, describe, expect, it } from "vitest";

import {
  compareBodies,
  formatDivergences,
  type Probe,
} from "../src/compare.js";
import { probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { type Target, selectedTargets } from "../src/targets.js";

const PATH_SPECIALTIES = "/api/inspection/specialties";
const PATH_OBJECTS = "/api/inspection/objects";
const PATH_PARAMETERS = "/api/inspection/parameters";
const PATH_STANDARDS = "/api/inspection/standards";
const PATH_LINK_SPECIALTY_OBJECT = "/api/inspection/links/specialty-object";
const PATH_LINK_OBJECT_PARAMETER = "/api/inspection/links/object-parameter";
const PATH_LINK_OBJECT_STANDARD = "/api/inspection/links/object-standard";
const PATH_LINK_STANDARD_PARAMETER = "/api/inspection/links/standard-parameter";

const targets: Target[] = selectedTargets();
const live = targets.length >= 2;
// rules（X18，2026-11-23 标准三件套直连批）只实现 standards/parameters/
// standard-parameter links 三件套——specialties/objects/其余三 links 未落地
// （Fastify 404，R3+ 收敛挂账），这些 describe 的 target 集剔除 rules。
// 终审修3（2026-11-24）：nextjs 迁移域 30 路由物理删除（直连批 T6——浏览器直连
// rules 5214），standards/parameters/standard-parameter 三件套在 nextjs 已 404，
// 不再是活目标——三件套 describe 的 target 集同步剔除 nextjs（留驻域仍含 nextjs）。
const targetsWithoutRules = targets.filter((t) => t.name !== "rules");
const targetsWithoutNextjs = targets.filter((t) => t.name !== "nextjs");
// 注：过滤后 targets <2 时骨架比对空转（compareBodies 对 probes<2 返回 []）——
// 剔除集只影响比对 oracle 数，不影响 200/envelope 断言面。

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

function assertStatus200(probes: Probe[], label: string) {
  const bad = probes.filter((p) => p.status !== 200);
  expect(
    bad,
    `${label} 非 200: ${bad.map((p) => `${p.target}=${p.status}`).join(", ")}`,
  ).toEqual([]);
}

function assertBodies(probes: Probe[]) {
  // wrapDict：pageSize 缺省 = total（数据派生）。aspnetcore memory 空仓 ≠ PG total
  // → 跨 provider 恒不等，与 items/total 同列 drop。
  const drop = ["items", "total", "pageSize"];
  const divergences = compareBodies(probes, targets, drop);
  expect(divergences, `\n${formatDivergences(divergences)}\n`).toEqual([]);
}

describe.skipIf(!live)(
  `M96.F02.I01 GET ${PATH_SPECIALTIES} 四方比对 / M01.F05.I01`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutRules, PATH_SPECIALTIES),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "specialties"));
    it("Page envelope 必填", () => assertPageList(probes, "specialties"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I05 GET ${PATH_OBJECTS} 四方比对 / M01.F05.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutRules, PATH_OBJECTS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "objects"));
    it("Page envelope 必填", () => assertPageList(probes, "objects"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I09 GET ${PATH_PARAMETERS} 四方比对 / M04.F07.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutNextjs, PATH_PARAMETERS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "parameters"));
    it("Page envelope 必填", () => assertPageList(probes, "parameters"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I13 GET ${PATH_STANDARDS} 四方比对 / M04.F08.I03`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutNextjs, PATH_STANDARDS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "standards"));
    it("Page envelope 必填", () => assertPageList(probes, "standards"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I17 GET ${PATH_LINK_SPECIALTY_OBJECT} 四方比对 / M06.F02.I05`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutRules, PATH_LINK_SPECIALTY_OBJECT),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "specialty-object"));
    it("Page envelope 必填", () => assertPageList(probes, "specialty-object"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I18 GET ${PATH_LINK_OBJECT_PARAMETER} 四方比对 / M06.F03.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutRules, PATH_LINK_OBJECT_PARAMETER),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "object-parameter"));
    it("Page envelope 必填", () => assertPageList(probes, "object-parameter"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I19 GET ${PATH_LINK_OBJECT_STANDARD} 四方比对 / M06.F04.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutRules, PATH_LINK_OBJECT_STANDARD),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "object-standard"));
    it("Page envelope 必填", () => assertPageList(probes, "object-standard"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);

describe.skipIf(!live)(
  `M96.F02.I20 GET ${PATH_LINK_STANDARD_PARAMETER} 四方比对 / M06.F03.I05`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(targetsWithoutNextjs, PATH_LINK_STANDARD_PARAMETER),
      );
    }, 180_000);
    it("每个目标都返回 200", () =>
      assertStatus200(probes, "standard-parameter"));
    it("Page envelope 必填", () =>
      assertPageList(probes, "standard-parameter"));
    it("normalize 后骨架全等（items/total 漂移，drop）", () =>
      assertBodies(probes));
  },
);
