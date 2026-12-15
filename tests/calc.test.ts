// M06.F10 — /api/calc evaluate + records 复现 CT（R2 Task 12 Step 3，REQ-2026-043；
// 2026-11-24 evaluate 查找式改形重写——spec
// xr-code-suite/docs/superpowers/specs/2026-11-24-calc-evaluate-lookup-design.md
// 裁定 1/2/3/4）。
//
// SSOT: calc.tsp M06.F10 公式求值与记录复现。
// target 定格 [rules]：calc 归 rules canonical（R2 裁定——verdict 归服务），
// nextjs 无 calc 路由（src/app/api 下无 calc 目录）→ 单目标无比对面
// （REQ-2026-046 fix 轮：oracle 钉死 nextjs 后 rules 单目标进比对=显式错，
// 故本文件从不调比对函数，断言按规则仓行为直接钉死）；nextjs calc 面
// 若未来落契约，target 扩容另批。
//
// 查找式 wire + 2026-11-25 人裁双标准解耦：请求 = {parameterCode,
// judgmentStandardCode, testingStandardCode?, contexts, sample?}——formula/
// 守卫旗标/techReq 全服务端读：techReq 按**判定依据**查（judgmentStandardCode
// 必填，缺省 400 VALIDATION_ERROR），calc_methods 行按**检测依据**查（可空——
// 缺省按参数兜底选行 obj 升序首个；无行 → 404 CALC_METHOD_NOT_FOUND；
// manual 行（formula 空）→ 200 直录分支（2026-11-25 人裁 A 批：contexts
// 首个有限数值作 mean，verdict 随 techReq）；旧形状 formula 键 → 400）。
// 种子锚（live 库=shared/seeds 镜像）：IP-0568 + GB/T 1596-2017 formula 行
// `IP-0621 + IP-0622 + IP-0623`（conditions 带 resultNonNegative 旗标，
// OBJ-SP01-P7）+ techReq ≥70 verified（sortOrder 首行）。
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  expectAllGone,
  probeAllRequest,
  probeAnonymous,
  probeRequest,
} from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { registerCleanup, runCleanups } from "../src/teardown.js";
import { uniqueName } from "../src/unique.js";
import { m06Targets, type Target, selectedTargets } from "../src/targets.js";

const PATH_EVAL = "/api/calc/evaluate";
// UUID sentinel：normalize 把 UUID 段归一为 `{*}`，与 SSOT /calc/records/{recordId} 对齐
const PATH_RECORD_MISSING =
  "/api/calc/records/00000000-0000-0000-0000-00000000dead";

// 查找式种子锚：formula 行 + techReq ≥70（OBJ-SP01-P7 域）——shared/seeds 直引面
const SEED_PARAM = "IP-0568";
const SEED_STD = "GB/T 1596-2017";
const POS_CONTEXTS = [
  { "IP-0621": 70.5, "IP-0622": 5.2, "IP-0623": 12.1 }, // 合成 87.8 ≥ 70
];
const NEG_CONTEXTS = [
  { "IP-0621": -20, "IP-0622": 5, "IP-0623": 5 }, // 合成 -10（旗标行负值）
];

const targets: Target[] = m06Targets();
// ADR-0061 批②：M06/M04 SSOT=rules——靶面=CONTRACT_TARGETS 直选 rules
// ∪ CONTRACT_RULES_TARGET 通道（B3 比对靶面不收 rules，M06/M04 专测走通道）。

const live = targets.length >= 1;

describe.skipIf(!live)(
  `M06.F10.I01 POST ${PATH_EVAL} 四方比对 / 查找式改形（选行+守卫+sample 过滤）`,
  () => {
  let probe: { target: string; status: number; body: unknown };

  beforeAll(async (ctx) => {
    const probes = await withLiveExecSuite(ctx.name, () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_EVAL,
        body: {
          parameterCode: SEED_PARAM,
          judgmentStandardCode: SEED_STD,
          testingStandardCode: SEED_STD,
          contexts: POS_CONTEXTS,
        },
      }),
    );
    probe = probes[0]!;
  }, 60_000);

  it("rules 返回 200（请求不带 formula/techReq——全服务端读）", () => {
    expect(probe.status, `rules 期望 200 实得 ${probe.status}`).toBe(200);
  });

  it("CalcEvaluationResult：strengths/mean 与种子行公式预期一致 + verdict 非空", () => {
    const body = probe.body as {
      strengths: (number | null)[];
      mean: number | null;
      errors: unknown[];
      verdict: string;
    };
    expect(body.strengths).toEqual([87.8]); // 70.5+5.2+12.1
    expect(body.mean).toBeCloseTo(87.8, 6);
    expect(body.errors).toEqual([]);
    expect(body.verdict).toBe("合格"); // 服务侧 techReq ≥70 首行（verified+sortOrder）
  });

  it("无行 param → 404 CALC_METHOD_NOT_FOUND（选行空集）", async () => {
    const probes = await withLiveExecSuite("calc-eval-404", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_EVAL,
        body: {
          parameterCode: "IP-NONE",
          judgmentStandardCode: SEED_STD,
          testingStandardCode: SEED_STD,
          contexts: POS_CONTEXTS,
        },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `rules 期望 404 实得 ${p.status}`).toBe(404);
    expect((p.body as { code?: string }).code).toBe("CALC_METHOD_NOT_FOUND");
  });

  it("manual 直录行（formula 空）→ 200 直录分支（2026-11-25 A 批，contexts=[{value}]）", async () => {
    const probes = await withLiveExecSuite("calc-eval-manual", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_EVAL,
        body: {
          parameterCode: "IP-0550",
          judgmentStandardCode: "GB 175-2023",
          testingStandardCode: "GB/T 1346-2024",
          contexts: [{ value: 46 }],
        },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `rules 期望 200 实得 ${p.status}`).toBe(200);
    const body = p.body as { strengths: unknown[]; mean: number; verdict: string };
    expect(body.strengths).toEqual([46]);
    expect(body.mean).toBe(46);
    expect(body.verdict).toBe("合格"); // techReq GB 175-2023 ≥45 min（verified 首行）
  });

  it("旧形状 formula 键（请求键退役）→ 400 VALIDATION_ERROR", async () => {
    const probes = await withLiveExecSuite("calc-eval-400", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_EVAL,
        body: { formula: "avg(R1, R2)", contexts: [{ R1: 1, R2: 2 }] },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `rules 期望 400 实得 ${p.status}`).toBe(400);
    expect((p.body as { code?: string }).code).toBe("VALIDATION_ERROR");
  });

  it("缺 judgmentStandardCode → 400 VALIDATION_ERROR（判定依据必填，2026-11-25 人裁）", async () => {
    const probes = await withLiveExecSuite("calc-eval-judgment-missing", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_EVAL,
        body: {
          parameterCode: SEED_PARAM,
          testingStandardCode: SEED_STD,
          contexts: POS_CONTEXTS,
        },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `rules 期望 400 实得 ${p.status}`).toBe(400);
    expect((p.body as { code?: string }).code).toBe("VALIDATION_ERROR");
  });
});

describe.skipIf(!live)(
  `M06.F10.I02 GET ${PATH_RECORD_MISSING} 四方比对`,
  () => {
    let probe: { target: string; status: number; body: unknown };
    let anon: { status: number };

    beforeAll(async (ctx) => {
      const probes = await withLiveExecSuite(ctx.name, () =>
        probeAllRequest(targets, { method: "GET", path: PATH_RECORD_MISSING }),
      );
      probe = probes[0]!;
      const a = await probeAnonymous(targets[0]!, PATH_RECORD_MISSING);
      anon = { status: a.status };
    }, 60_000);

    it("不存在记录 → 404（tenant 收口语义）", () => {
      expect(probe.status, `rules 期望 404 实得 ${probe.status}`).toBe(404);
    });

    it("404 带 code 信封（NOT_FOUND）", () => {
      const body = probe.body as { code?: string };
      expect(body.code).toBe("NOT_FOUND");
    });

    it("缺 token → 401（BFF 全域 token 化，ADR-0019）", () => {
      expect(anon.status).toBe(401);
    });
  },
);

// 负值物理有效性守卫（2026-11-24 人批；查找式改形后旗标服务端读
// method.conditions——请求不可伪造，旧 resultNonNegative 请求键钉法退役）：
// 种子 IP-0568 行带旗标，负值 contexts ⇒ errors 追加 NEGATIVE_RESULT +
// verdict 强制 ""（mean 照实返回不抹零）；正值同输入零守卫行为。
describe.skipIf(!live)(
  `M06.F10.I01 ${PATH_EVAL} 负值守卫（查找链，旗标服务端读）`,
  () => {
    let probeGuard: { target: string; status: number; body: unknown };
    let probeUnguarded: { target: string; status: number; body: unknown };

    beforeAll(async (ctx) => {
      const probes = await withLiveExecSuite(ctx.name, () =>
        probeAllRequest(targets, {
          method: "POST",
          path: PATH_EVAL,
          body: {
            parameterCode: SEED_PARAM,
            judgmentStandardCode: SEED_STD,
            testingStandardCode: SEED_STD,
            contexts: NEG_CONTEXTS,
          },
        }),
      );
      probeGuard = probes[0]!;
      const unguarded = await withLiveExecSuite(ctx.name + "-pos", () =>
        probeAllRequest(targets, {
          method: "POST",
          path: PATH_EVAL,
          body: {
            parameterCode: SEED_PARAM,
            judgmentStandardCode: SEED_STD,
            testingStandardCode: SEED_STD,
            contexts: POS_CONTEXTS,
          },
        }),
      );
      probeUnguarded = unguarded[0]!;
    }, 60_000);

    it("旗标行负值 → 200 + errors 含 NEGATIVE_RESULT", () => {
      expect(
        probeGuard.status,
        `rules 期望 200 实得 ${probeGuard.status}`,
      ).toBe(200);
      const body = probeGuard.body as {
        errors: { code?: string }[];
        mean: number | null;
        verdict: string;
      };
      expect(
        body.errors.some((e) => e.code === "NEGATIVE_RESULT"),
        "errors 须含 NEGATIVE_RESULT",
      ).toBe(true);
    });

    it("旗标行负值 → mean 照实返回负值 + verdict 强制空串", () => {
      const body = probeGuard.body as { mean: number | null; verdict: string };
      expect(body.mean, "mean 照实返回不抹零").toBeLessThan(0);
      expect(body.verdict, "守卫强制 verdict 空（阻断判定不阻断录入）").toBe("");
    });

    it("旗标行正值同输入 → 零守卫行为（verdict 照旧判定；请求无旗标键）", () => {
      expect(
        probeUnguarded.status,
        `rules 期望 200 实得 ${probeUnguarded.status}`,
      ).toBe(200);
      const body = probeUnguarded.body as { errors: unknown[]; verdict: string };
      expect(body.errors).toEqual([]);
      expect(body.verdict, "87.8 ≥ 70 照旧判定").toBe("合格");
    });

    it("退役键 resultNonNegative 请求携带被忽略（旗标服务读，不可伪造）", async () => {
      const probes = await withLiveExecSuite("calc-guard-legacy", () =>
        probeAllRequest(targets, {
          method: "POST",
          path: PATH_EVAL,
          body: {
            parameterCode: SEED_PARAM,
            judgmentStandardCode: SEED_STD,
            testingStandardCode: SEED_STD,
            contexts: POS_CONTEXTS,
            resultNonNegative: true, // 退役键：不得因请求翻面（正值仍零守卫）
          },
        }),
      );
      const p = probes[0]!;
      expect(p.status, `rules 期望 200 实得 ${p.status}`).toBe(200);
      const body = p.body as { errors: unknown[]; verdict: string };
      expect(body.errors, "退役键不得凭空启用守卫").toEqual([]);
      expect(body.verdict).toBe("合格");
    });
  },
);

// sample 属性过滤 live pin（spec 裁定 3）：种子无 brand 变体 techReq 行
// → CT 自建前置行（POST /api/technical-requirements 带 brand，uniqueName 防
// 跨 run dup；rules DELETE 只删哨兵行，变体残留 dev 库可容忍——本文件
// technical-requirements-write 先例）。
// 锚对：IP-0218 + GB/T 176-2025（formula 行 `(m - m1) / m * 100`，OBJ-SP01-P1；
// 种子该三键 techReq 零行 → 无 sample 时 verdict 原为 ""）。
describe.skipIf(!live)(
  `M06.F10.I01 ${PATH_EVAL} sample 属性过滤（自建行 live pin）`,
  () => {
    // 自建行 verified + sortOrder 10（远小于种子行族）→ 无 sample 时它胜出
    const CT_OBJ = "OBJ-SP01-P1";
    const CT_PARAM = "IP-0218";
    const CT_STD = "GB/T 176-2025";
    const brand = uniqueName("ctbrand");
    const evalBody = (sample?: Record<string, string>, testingStandardCode?: string) => ({
      parameterCode: CT_PARAM,
      judgmentStandardCode: CT_STD,
      ...(testingStandardCode ? { testingStandardCode } : {}),
      contexts: [{ m: 10, m1: 9 }], // (10-9)/10*100 = 10
      ...(sample ? { sample } : {}),
    });
    const evalOnce = async (
      ctxName: string,
      sample?: Record<string, string>,
      testingStandardCode?: string,
    ) => {
      const probes = await withLiveExecSuite(ctxName, () =>
        probeAllRequest(targets, {
          method: "POST",
          path: PATH_EVAL,
          body: evalBody(sample, testingStandardCode),
        }),
      );
      return probes[0]!;
    };

    it("自建带 brand techReq → 无 sample 时行胜出（10 > 5 → 不合格）", async () => {
      const created = await probeRequest(targets[0]!, {
        method: "POST",
        path: "/api/technical-requirements",
        body: {
          inspectionObjectCode: CT_OBJ,
          inspectionParameterCode: CT_PARAM,
          judgmentStandardCode: CT_STD,
          comparison: "≤",
          maxValue: 5,
          valueType: "numeric",
          judgmentMode: "automatic",
          verificationStatus: "verified",
          sortOrder: 10,
          brand,
          unit: "%",
        },
      });
      expect(
        [200, 201],
        `自建 techReq 期望 2xx 实得 ${created.status} body=${JSON.stringify(created.body).slice(0, 200)}`,
      ).toContain(created.status);
      // 清理尽力面：rules DELETE 只删哨兵行（变体族保留），404/204 皆不断言；
      // 自建行 brand 非空 → DELETE 不命中种子哨兵行（种子该三键本就零行）
      registerCleanup(`delete-tr-ctbrand:${targets[0]!.name}`, async () => {
        await probeRequest(targets[0]!, {
          method: "DELETE",
          path: `/api/technical-requirements/${CT_OBJ}/${CT_PARAM}/${encodeURIComponent(CT_STD)}`,
        });
      });
      const p = await evalOnce("calc-sample-baseline");
      expect(p.status).toBe(200);
      const body = p.body as { mean: number | null; verdict: string };
      expect(body.mean).toBeCloseTo(10, 6);
      expect(body.verdict, "自建行 ≤5 verified+sortOrder 首行胜出").toBe("不合格");
    });

    it("sample.brand 命中自建行 → 同判不合格（过滤后仍可选行）", async () => {
      const p = await evalOnce("calc-sample-hit", { brand });
      expect(p.status).toBe(200);
      expect((p.body as { verdict: string }).verdict).toBe("不合格");
    });

    it("sample.brand 无匹配 → 非空 brand 行被排除（通配 '' 种子行该三键零行）→ verdict ''", async () => {
      const p = await evalOnce("calc-sample-nomatch", { brand: "ct-nomatch-no-such-brand" });
      expect(p.status).toBe(200);
      expect((p.body as { mean: number | null }).mean).toBeCloseTo(10, 6);
      expect(
        (p.body as { verdict: string }).verdict,
        "过滤后空集 ⇒ techReq undefined ⇒ verdict ''（未选=不评定接棒）",
      ).toBe("");
    });

    it("testingStandardCode 缺省 → 按参数兜底选行（检测依据可空，2026-11-25 人裁）", async () => {
      // 种子 IP-0218 全库恰一条 calc 行（OBJ-SP01-P1 + GB/T 176-2025）——
      // 参数兜底选行确定性成立；判定依据照传（techReq 照判不合格）。
      const p = await evalOnce("calc-testing-std-omitted", undefined, undefined);
      expect(p.status).toBe(200);
      expect((p.body as { mean: number | null }).mean).toBeCloseTo(10, 6);
      expect(
        (p.body as { verdict: string }).verdict,
        "参数兜底选到同一条 calc 行，判定面不受检测依据缺省影响",
      ).toBe("不合格");
    });

    afterAll(async () => {
      await runCleanups();
    }, 60_000);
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
      `GET ${PATH_EVAL} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_EVAL}`, () =>
          expectAllGone(selectedTargets(), PATH_EVAL),
        );
      },
      180_000,
    );

    it(
      `GET ${PATH_RECORD_MISSING} → 非 rules 404`,
      async () => {
        await withLiveExecSuite(`摘面普查 ${PATH_RECORD_MISSING}`, () =>
          expectAllGone(selectedTargets(), PATH_RECORD_MISSING),
        );
      },
      180_000,
    );
  },
);
