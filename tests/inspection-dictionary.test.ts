// M06.F01-F04 — /api/inspection/{specialties,objects,parameters,standards} + 4 个 link 列表（Phase 1，rules 单目标）。
//
// SSOT: inspection-dictionary.tsp M06.F01/F02/F03/F04 + 4 junction link/unlink。
// 4 个 list 端点 page/pageSize/total/items + 4 个 junction list 端点。
// 本文件只覆盖 GET list；create/update/delete/link/unlink 是 Phase 2 写端点。
//
// REQ-2026-046 fix 轮（2026-12-15 人裁裁定 b）：原「normalize 后骨架全等」四方比对断言摘除——
// 本域 probe 集在一切真实配置下都是 rules 单目标，比对是 length<2 静默空转（假绿，CT-i63
// 同款）；oracle 钉死 nextjs 后无 M06/M04 比对面，守卫 tests/m06-no-compare.guard.test.ts
// 钉住禁回填。describe 标题含 fn 锚不动（trace/fnReporter 面）。
//
// **L2 SSOT 覆盖解析器（check_ssot_coverage.mjs）只扫字面字符串 const 与字面 describe 标题**：
// 不能用 `for...of` 循环生成 describe 标题（源码里 `${table.id}` 是字面 `${`、不会被插值）。
// 8 个端点必须手写 8 段。
import { beforeAll, describe, expect, it } from "vitest";

import { type Probe } from "../src/compare.js";
import { expectAllGone, probeAll, probeAllRequest } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { m06Targets, type Target, selectedTargets } from "../src/targets.js";

const PATH_SPECIALTIES = "/api/inspection/specialties";
const PATH_OBJECTS = "/api/inspection/objects";
const PATH_PARAMETERS = "/api/inspection/parameters";
const PATH_STANDARDS = "/api/inspection/standards";
const PATH_LINK_SPECIALTY_OBJECT = "/api/inspection/links/specialty-object";
const PATH_LINK_OBJECT_PARAMETER = "/api/inspection/links/object-parameter";
const PATH_LINK_OBJECT_STANDARD = "/api/inspection/links/object-standard";
const PATH_LINK_STANDARD_PARAMETER = "/api/inspection/links/standard-parameter";

const targets: Target[] = m06Targets();
// rules 单目标常态（calc.test.ts:49 同款）：live 阈值 ≥1
const live = targets.length >= 1;
// ADR-0061 / REQ-2026-044 批①（2026-12-13 人裁）：M06 全域 + M04 四码表收敛
// rules 服务，前端直连——本文件 8 个端点全部只剩 rules target 断言（单目标）。
// 历史注记：2026-11-24 终审修3 曾剔除 nextjs 三件套（迁移域 30 路由物理删除）；
// 2026-11-23 剔除 rules（当时 specialties/objects 未落地）——批① 承接后翻转。
// 注（REQ-2026-046 fix 轮更新）：原「targets <2 时骨架比对空转」的挂账注记随裁定 b
// 摘除比对断言一并销账——200/envelope 断言面保留，比对空转不再存在。
const rulesOnly = targets.filter((t) => t.name === "rules");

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

describe.skipIf(!live)(
  `M96.F02.I01 GET ${PATH_SPECIALTIES} 四方比对 / M01.F05.I01`,
  () => {
    let probes: Probe[];
    // refdata-i18n keyword 三路匹配探针（Task 8）：seed 首行 nameI18n.en 为关键词，
    // en 头与缺头各探一次（en 命中译文=第三路；缺头命中=全扫回退）。
    let kwEnProbes: Probe[] = [];
    let kwBareProbes: Probe[] = [];
    let kwCode = "";
    let kwEnValue = "";
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, async () => {
        const base = await probeAll(rulesOnly, PATH_SPECIALTIES);
        const items =
          (base[0]?.body as { items?: Record<string, unknown>[] })?.items ?? [];
        const first = items[0] as { code?: unknown; nameI18n?: Record<string, string> } | undefined;
        kwCode = String(first?.code ?? "");
        kwEnValue = String(first?.nameI18n?.en ?? "");
        if (kwCode && kwEnValue) {
          const kwPath = `${PATH_SPECIALTIES}?keyword=${encodeURIComponent(kwEnValue)}`;
          kwEnProbes = await probeAllRequest(rulesOnly, {
            method: "GET",
            path: kwPath,
            headers: { "accept-language": "en" },
          });
          kwBareProbes = await probeAllRequest(rulesOnly, {
            method: "GET",
            path: kwPath,
          });
        }
        return base;
      });
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "specialties"));
    it("Page envelope 必填", () => assertPageList(probes, "specialties"));
    it(
      "nameI18n 五语孪生透出（refdata-i18n ①数据孪生）：基行 items[].nameI18n.en 存在且非空",
      () => {
        const probe = probes.find((p) => p.target === "rules");
        const items =
          (probe?.body as { items?: Record<string, unknown>[] })?.items ?? [];
        expect(items.length).toBeGreaterThan(0);
        for (const row of items) {
          const i18n = row.nameI18n as Record<string, string> | undefined;
          expect(i18n, `行 ${String(row.code)} 缺 nameI18n`).toBeDefined();
          expect(i18n?.en, `行 ${String(row.code)} nameI18n.en 空`).toBeTruthy();
        }
      },
    );
    it(
      "keyword 三路匹配（refdata-i18n Task 8）：en 头 + en 译文关键词命中该行",
      () => {
        expect(kwCode, "seed 首行缺 code/nameI18n.en").toBeTruthy();
        expect(kwEnValue).toBeTruthy();
        for (const p of kwEnProbes) {
          expect(p.status, `${p.target} keyword 探针非 200`).toBe(200);
          const items = (p.body as { items: Record<string, unknown>[] }).items;
          expect(
            items.some((r) => r.code === kwCode),
            `${p.target} en 头 keyword=${kwEnValue} 未命中行 ${kwCode}`,
          ).toBe(true);
        }
      },
    );
    it(
      "keyword 三路匹配：缺 Accept-Language 头回退全扫，同一 en 关键词仍命中",
      () => {
        for (const p of kwBareProbes) {
          expect(p.status, `${p.target} 缺头 keyword 探针非 200`).toBe(200);
          const items = (p.body as { items: Record<string, unknown>[] }).items;
          expect(
            items.some((r) => r.code === kwCode),
            `${p.target} 缺头 keyword=${kwEnValue} 未命中行 ${kwCode}`,
          ).toBe(true);
        }
      },
    );
  },
);

describe.skipIf(!live)(
  `M96.F02.I05 GET ${PATH_OBJECTS} 四方比对 / M01.F05.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_OBJECTS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "objects"));
    it("Page envelope 必填", () => assertPageList(probes, "objects"));
    // refdata-i18n ①数据孪生（Task 7 契约扩面）：nameI18n/sourceProjectNameI18n
    // 存在形状钉——未灌译文 toDto 剔 null=键缺席（optional 语义），在键必为对象
    // 且值全 string；硬存在钉挂 Task 10/11 译文落库同批转真。
    it("nameI18n/sourceProjectNameI18n 存在形状（在键必对象，基列仍在）", () => {
      const probe = probes.find((p) => p.target === "rules");
      const items =
        (probe?.body as { items?: Record<string, unknown>[] })?.items ?? [];
      expect(items.length).toBeGreaterThan(0);
      for (const row of items) {
        expect(row.name, `行 ${String(row.code)} 缺基列 name`).toBeDefined();
        expect(
          row.sourceProjectName,
          `行 ${String(row.code)} 缺基列 sourceProjectName`,
        ).toBeDefined();
        for (const key of ["nameI18n", "sourceProjectNameI18n"]) {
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

describe.skipIf(!live)(
  `M96.F02.I09 GET ${PATH_PARAMETERS} 四方比对 / M04.F07.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_PARAMETERS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "parameters"));
    it("Page envelope 必填", () => assertPageList(probes, "parameters"));
    // refdata-i18n ①数据孪生（Task 7 契约扩面）：nameI18n/unitI18n 存在形状钉
    // （同 objects 域注释）。
    it("nameI18n/unitI18n 存在形状（在键必对象，基列仍在）", () => {
      const probe = probes.find((p) => p.target === "rules");
      const items =
        (probe?.body as { items?: Record<string, unknown>[] })?.items ?? [];
      expect(items.length).toBeGreaterThan(0);
      for (const row of items) {
        expect(row.name, `行 ${String(row.code)} 缺基列 name`).toBeDefined();
        for (const key of ["nameI18n", "unitI18n"]) {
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

describe.skipIf(!live)(
  `M96.F02.I13 GET ${PATH_STANDARDS} 四方比对 / M04.F08.I03`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_STANDARDS),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "standards"));
    it("Page envelope 必填", () => assertPageList(probes, "standards"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I17 GET ${PATH_LINK_SPECIALTY_OBJECT} 四方比对 / M06.F02.I05`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_LINK_SPECIALTY_OBJECT),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "specialty-object"));
    it("Page envelope 必填", () => assertPageList(probes, "specialty-object"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I18 GET ${PATH_LINK_OBJECT_PARAMETER} 四方比对 / M06.F03.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_LINK_OBJECT_PARAMETER),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "object-parameter"));
    it("Page envelope 必填", () => assertPageList(probes, "object-parameter"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I19 GET ${PATH_LINK_OBJECT_STANDARD} 四方比对 / M06.F04.I02`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_LINK_OBJECT_STANDARD),
      );
    }, 180_000);
    it("每个目标都返回 200", () => assertStatus200(probes, "object-standard"));
    it("Page envelope 必填", () => assertPageList(probes, "object-standard"));
  },
);

describe.skipIf(!live)(
  `M96.F02.I20 GET ${PATH_LINK_STANDARD_PARAMETER} 四方比对 / M06.F03.I05`,
  () => {
    let probes: Probe[];
    beforeAll(async (ctx) => {
      probes = await withLiveExecSuite(ctx.name, () =>
        probeAll(rulesOnly, PATH_LINK_STANDARD_PARAMETER),
      );
    }, 180_000);
    it("每个目标都返回 200", () =>
      assertStatus200(probes, "standard-parameter"));
    it("Page envelope 必填", () =>
      assertPageList(probes, "standard-parameter"));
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
      `GET ${PATH_SPECIALTIES} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_SPECIALTIES}`, () =>
          expectAllGone(selectedTargets(), PATH_SPECIALTIES),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_OBJECTS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_OBJECTS}`, () =>
          expectAllGone(selectedTargets(), PATH_OBJECTS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_PARAMETERS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_PARAMETERS}`, () =>
          expectAllGone(selectedTargets(), PATH_PARAMETERS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_STANDARDS} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_STANDARDS}`, () =>
          expectAllGone(selectedTargets(), PATH_STANDARDS),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_LINK_SPECIALTY_OBJECT} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LINK_SPECIALTY_OBJECT}`, () =>
          expectAllGone(selectedTargets(), PATH_LINK_SPECIALTY_OBJECT),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_LINK_OBJECT_PARAMETER} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LINK_OBJECT_PARAMETER}`, () =>
          expectAllGone(selectedTargets(), PATH_LINK_OBJECT_PARAMETER),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_LINK_OBJECT_STANDARD} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LINK_OBJECT_STANDARD}`, () =>
          expectAllGone(selectedTargets(), PATH_LINK_OBJECT_STANDARD),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_LINK_STANDARD_PARAMETER} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_LINK_STANDARD_PARAMETER}`, () =>
          expectAllGone(selectedTargets(), PATH_LINK_STANDARD_PARAMETER),
        );
      },
      180_000,
    );
  },
);
