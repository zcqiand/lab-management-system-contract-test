// M96.F02 — /api/technical-requirements 列表 + 详情 四方比对（Phase 1: 读端点）。
//
// SSOT: technical-requirements.tsp M06.F06 三复合主键 (object + parameter + judgment_standard)。
// 本文件只覆盖 GET list + GET 三段路径详情；POST/PUT/DELETE 是 Phase 2。
import { beforeAll, describe, expect, it } from "vitest";

import {
  compareAll,
  compareBodies,
  formatDivergences,
  type Probe,
} from "../src/compare.js";
import { expectAllGone, probeAll } from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { type Target, selectedTargets } from "../src/targets.js";

const PATH_LIST = "/api/technical-requirements";
// 三段路径用 UUID sentinel：SSOT 覆盖解析器的 normalize 把 UUID 段归一为 `{*}`，
// 与 SSOT 的 `{inspectionObjectCode}/{inspectionParameterCode}/{judgmentStandardCode}` 模板对齐。
const PATH_DETAIL =
  "/api/technical-requirements/00000000-0000-0000-0000-00000000dead/00000000-0000-0000-0000-00000000dead/00000000-0000-0000-0000-00000000dead";

const targets: Target[] = selectedTargets().filter((t) =>
  // 终审修3（2026-11-24）：nextjs 迁移域 30 路由物理删除（直连批 T6——浏览器
  // 直连 rules 5214），nextjs 不再是本域活目标（打必 404 假红）——target 收窄
  // 到 rules canonical（calc.test.ts 单目标先例）；live 阈值随单目标降 >=1。
  t.name === "rules",
);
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

    it("TechnicalRequirement[] 数组（不分页，多维 query 过滤）", () => {
      for (const p of probes) {
        expect(Array.isArray(p.body), `${p.target} list 应是数组`).toBe(true);
      }
    });

    it("normalize 后骨架全等（数组内容漂移）", () => {
      const divergences = compareBodies(probes, targets, []);
      expect(
        divergences.filter((d) => d.kind === "status"),
        `\n${formatDivergences(divergences)}\n`,
      ).toEqual([]);
    });

    // 表无 id 列——list 行附加派生 id `tr-<obj>-<param>-<std>`（契约注记
    // lab nextjs data-entry/models/types.ts，与该仓 POST/single 同形）。lab 前端
    // req_select 以 r.id 为 option 锚，缺失=下拉恒「——」（2026-11-22 上屏发现，
    // B1 迁移丢失）。终审修3：nextjs 路由已删，rules canonical 同款派生
    // （src/routes/technical-requirements.ts）——断言面平移到 rules：其余栈无此面，
    // 跨栈对齐挂账另批（候选：shared 契约正式收编派生 id / 各栈补齐 / 前端本地推导）。
    it("rules list 行带派生 id=tr-<obj>-<param>-<std>", () => {
      const nx = probes.find((p) => p.target === "rules");
      if (!nx) return;
      expect(Array.isArray(nx.body), "rules list 应是数组").toBe(true);
      const rows = nx.body as Array<Record<string, string>>;
      expect(rows.length, "种子面应非空").toBeGreaterThan(0);
      for (const r of rows.slice(0, 5)) {
        expect(
          r.id,
          `行 ${r.judgmentStandardCode} 须带派生 id（前端 req_select 锚）`,
        ).toBe(
          `tr-${r.inspectionObjectCode}-${r.inspectionParameterCode}-${r.judgmentStandardCode}`,
        );
      }
    });

    // 契约 minValue/maxValue 声明 number——numeric 列回串违约表现为 nextjs
    // 报告预览 mockResult ≥ 分支字符串拼接 → value.toFixed 崩（2026-11-27
    // 用户实报，rules toDto Number 归一修复）。钉线格式防回潮。
    it("rules list 行 minValue/maxValue 线格式=number 非字符串", () => {
      const nx = probes.find((p) => p.target === "rules");
      if (!nx) return;
      expect(Array.isArray(nx.body), "rules list 应是数组").toBe(true);
      const rows = nx.body as Array<Record<string, unknown>>;
      const withValue = rows.filter(
        (r) => r.minValue != null || r.maxValue != null,
      );
      expect(withValue.length, "种子面应有带限值行").toBeGreaterThan(0);
      for (const r of withValue.slice(0, 10)) {
        if (r.minValue != null) {
          expect(typeof r.minValue, `行 ${r.judgmentStandardCode} minValue`).toBe("number");
        }
        if (r.maxValue != null) {
          expect(typeof r.maxValue, `行 ${r.judgmentStandardCode} maxValue`).toBe("number");
        }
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

    it("不存在三段路径 → 4 后端全 404", () => {
      for (const p of probes) {
        expect(p.status, `${p.target} 期望 404 实得 ${p.status}`).toBe(404);
      }
    });

    it("404 envelope shape 全等", () => {
      const drop = [
        "code",
        "message",
        "error",
        "error_description",
        "details",
        "path",
        "timestamp",
        "traceId",
      ];
      const divergences = compareBodies(probes, targets, drop);
      expect(divergences, `\n${formatDivergences(divergences)}\n`).toEqual([]);
    });

    it("status 全等", () => {
      const divergences = compareAll(probes, targets);
      expect(
        divergences.filter((d) => d.kind === "status"),
        `\n${formatDivergences(divergences)}\n`,
      ).toEqual([]);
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
  },
);
