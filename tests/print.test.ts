// M06.F11 — print 三端点 CT（2026-12-01 人批三端点提案，print 立项批次 Task 9）。
//
// SSOT: routes/print.tsp M06.F11 报告打印渲染。
// target 定格 [print]：print 是独立 Java 渲染服务（:5215，X19 扩展槽），其他后端
// 无 print 路由 → 单目标无比对面（oracle 钉死 nextjs，REQ-2026-046），断言按 print 仓行为直接钉死。
//
// 鉴权：print 是 resource server 形状（无登录端点）——Bearer 走 CT 侧 HS256 fixture
// 铸 token（src/print-token.ts，LAB_JWT_SECRET/LAB_JWT_ISSUER env 注入，与 print
// 起服同源同值；RS256/5799 JWKS 链已退役）。login(print) 分支已接（src/http.ts），
// tokenless 探针自然走它。
//
// 种子锚：print 模板清单来自 classpath print/templates/manifest.json——本批恰一条
// code="105"（混凝土抗压强度检测报告，version 1）。断言钉这个清单形状；未来加模板
// 时断言按「包含 105」写，不钉清单长度（模板库扩容属 print 仓演进面）。
import { beforeAll, describe, expect, it } from "vitest";

import {
  client,
  login,
  probeAllRequest,
  probeAnonymous,
  probeRequest,
} from "../src/http.js";
import { withLiveExecSuite } from "../src/live-floor.js";
import { mintPrintToken } from "../src/print-token.js";
import { type Target, printDomainTargets } from "../src/targets.js";

const PATH_RENDER = "/api/print/render";
const PATH_TEMPLATES = "/api/print/templates";
// UUID sentinel：normalize 把 UUID 段归一为 `{*}`，与 SSOT /templates/{code}/schema 对齐
const PATH_SCHEMA_MISSING =
  "/api/print/templates/00000000-0000-0000-0000-00000000dead/schema";
const PATH_SCHEMA_105 = "/api/print/templates/105/schema";
const TEMPLATE_CODE = "105";

// print 归 print canonical（独立渲染服务；家族其余后端无 print 路由）——
// 靶面走 printDomainTargets()（CONTRACT_TARGETS ∩ print ∪ CONTRACT_PRINT_TARGET
// 通道，2026-12-22）：print 不能进 CONTRACT_TARGETS（比对测试全量吃
// selectedTargets，print 无业务路由=全 404 红），通道化同 rulesTargets 同形。
const targets: Target[] = printDomainTargets();
const live = targets.length >= 1;

describe.skipIf(!live)(`M06.F11.I01 POST ${PATH_RENDER} 四方比对 / print 单目标钉值`, () => {
  let probe: { target: string; status: number; body: unknown };
  let schemaKeys: string[];

  beforeAll(async (ctx) => {
    // 先取 schema（AcroForm text 域派生面）→ 用全量键组 render 请求（对称差清零 → 200）
    const schemaProbes = await withLiveExecSuite(ctx.name + "-schema", () =>
      probeAllRequest(targets, { method: "GET", path: PATH_SCHEMA_105 }),
    );
    const schema = schemaProbes[0]!;
    expect(schema.status, `schema 前置期望 200 实得 ${schema.status}`).toBe(200);
    schemaKeys = (schema.body as { fieldKeys?: unknown }).fieldKeys as string[];
    expect(schemaKeys.length, "模板 105 须有 text 域键").toBeGreaterThan(0);

    const probes = await withLiveExecSuite(ctx.name, () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_RENDER,
        body: {
          templateCode: TEMPLATE_CODE,
          fields: Object.fromEntries(schemaKeys.map((k) => [k, "ct"])),
        },
      }),
    );
    probe = probes[0]!;
  }, 60_000);

  it("print 返回 200 + %PDF 二进制头", () => {
    expect(probe.status, `print 期望 200 实得 ${probe.status}`).toBe(200);
    expect(
      typeof probe.body === "string" && probe.body.startsWith("%PDF"),
      "render 200 body 须以 %PDF 魔数开头（application/pdf 二进制）",
    ).toBe(true);
  });

  it("content-type 须是 application/pdf（arraybuffer 直打钉 media type）", async () => {
    const http = client(targets[0]!);
    const token = await login(targets[0]!); // print 分支：铸/缓存 HS256 token
    const res = await http.post(
      PATH_RENDER,
      {
        templateCode: TEMPLATE_CODE,
        fields: Object.fromEntries(schemaKeys.map((k) => [k, "ct"])),
      },
      {
        headers: { authorization: `Bearer ${token}` },
        responseType: "arraybuffer",
      },
    );
    expect(res.status).toBe(200);
    expect(String(res.headers["content-type"])).toContain("application/pdf");
    expect(
      Buffer.from(res.data as ArrayBuffer).subarray(0, 4).toString("ascii"),
    ).toBe("%PDF");
  });

  it("Accept-Language: en 头选英文模板（双 200，bytes ≠ 无头渲染；缺头/乱值头=zh-CN 回归钉在既有无头用例）", async () => {
    const http = client(targets[0]!);
    const token = await login(targets[0]!);
    const post = (headers: Record<string, string>) =>
      http.post(
        PATH_RENDER,
        {
          templateCode: TEMPLATE_CODE,
          fields: Object.fromEntries(schemaKeys.map((k) => [k, "ct"])),
        },
        {
          headers: { authorization: `Bearer ${token}`, ...headers },
          responseType: "arraybuffer",
        },
      );
    const zh = await post({});
    const en = await post({ "accept-language": "en" });
    expect(zh.status, `无头 render 期望 200 实得 ${zh.status}`).toBe(200);
    expect(en.status, `en 头 render 期望 200 实得 ${en.status}`).toBe(200);
    expect(
      Buffer.compare(Buffer.from(zh.data as ArrayBuffer), Buffer.from(en.data as ArrayBuffer)),
      "en 头须选英文模板（bytes 必不等）",
    ).not.toBe(0);
  });

  it("未知模板码 → 404 TEMPLATE_NOT_FOUND", async () => {
    const probes = await withLiveExecSuite("print-render-404", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_RENDER,
        body: { templateCode: "no-such-template", fields: {} },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `print 期望 404 实得 ${p.status}`).toBe(404);
    expect((p.body as { code?: string }).code).toBe("TEMPLATE_NOT_FOUND");
  });

  it("字段键对账失败 → 400 FIELD_SCHEMA_MISMATCH + missingKeys 全量（对称差）", async () => {
    const probes = await withLiveExecSuite("print-render-400", () =>
      probeAllRequest(targets, {
        method: "POST",
        path: PATH_RENDER,
        body: {
          templateCode: TEMPLATE_CODE,
          fields: { "definitely-not-a-key": "x" },
        },
      }),
    );
    const p = probes[0]!;
    expect(p.status, `print 期望 400 实得 ${p.status}`).toBe(400);
    const body = p.body as { code?: string; missingKeys?: string[] };
    expect(body.code).toBe("FIELD_SCHEMA_MISMATCH");
    expect(body.missingKeys, "缺键清单须全量含模板 text 域键").toEqual(
      expect.arrayContaining(schemaKeys),
    );
  });

  it("缺 Bearer → 401 UNAUTHORIZED（resource server entry point）", async () => {
    const a = await probeAnonymous(targets[0]!, PATH_RENDER, {
      method: "POST",
      body: { templateCode: TEMPLATE_CODE, fields: {} },
    });
    expect(a.status).toBe(401);
    expect((a.body as { code?: string }).code).toBe("UNAUTHORIZED");
  });

  it("token 有效但缺 tenant_id claim → 403 FORBIDDEN（requireTenant 短路，ADR-0019）", async () => {
    const noTenant = mintPrintToken(); // 显式不带 tenant_id
    const p = await probeRequest(targets[0]!, {
      method: "POST",
      path: PATH_RENDER,
      token: noTenant,
      body: { templateCode: TEMPLATE_CODE, fields: {} },
    });
    expect(p.status, `print 期望 403 实得 ${p.status}`).toBe(403);
    expect((p.body as { code?: string }).code).toBe("FORBIDDEN");
  });
});

describe.skipIf(!live)(`M06.F11.I02 GET ${PATH_TEMPLATES} 四方比对`, () => {
  let probe: { target: string; status: number; body: unknown };

  beforeAll(async (ctx) => {
    const probes = await withLiveExecSuite(ctx.name, () =>
      probeAllRequest(targets, { method: "GET", path: PATH_TEMPLATES }),
    );
    probe = probes[0]!;
  }, 60_000);

  it("print 返回 200 数组（manifest 清单）", () => {
    expect(probe.status, `print 期望 200 实得 ${probe.status}`).toBe(200);
    expect(Array.isArray(probe.body), "templates 须是数组").toBe(true);
  });

  it("清单含模板 105：code/fileName/name/version 四字段（version 数值）", () => {
    const items = probe.body as { code: string; fileName: string; name: string; version: number }[];
    const tpl = items.find((t) => t.code === TEMPLATE_CODE);
    expect(tpl, `清单须含 code=${TEMPLATE_CODE}`).toBeDefined();
    expect(tpl!.fileName).toBe("105_混凝土抗压强度检测报告.pdf");
    expect(tpl!.name).toBe("混凝土抗压强度检测报告");
    expect(typeof tpl!.version).toBe("number");
    expect(tpl!.version).toBeGreaterThanOrEqual(1);
  });
});

describe.skipIf(!live)(`M06.F11.I03 GET ${PATH_SCHEMA_MISSING} 四方比对`, () => {
  let probe: { target: string; status: number; body: unknown };

  beforeAll(async (ctx) => {
    const probes = await withLiveExecSuite(ctx.name, () =>
      probeAllRequest(targets, { method: "GET", path: PATH_SCHEMA_MISSING }),
    );
    probe = probes[0]!;
  }, 60_000);

  it("不存在模板 → 404 TEMPLATE_NOT_FOUND", () => {
    expect(probe.status, `print 期望 404 实得 ${probe.status}`).toBe(404);
    expect((probe.body as { code?: string }).code).toBe("TEMPLATE_NOT_FOUND");
  });

  it("现行模板 schema → 200 {code, fieldKeys}（string[] 升序，AcroForm 派生）", async () => {
    const probes = await withLiveExecSuite("print-schema-ok", () =>
      probeAllRequest(targets, { method: "GET", path: PATH_SCHEMA_105 }),
    );
    const p = probes[0]!;
    expect(p.status, `print 期望 200 实得 ${p.status}`).toBe(200);
    const body = p.body as { code?: string; fieldKeys?: unknown[] };
    expect(body.code).toBe(TEMPLATE_CODE);
    expect(Array.isArray(body.fieldKeys)).toBe(true);
    expect(
      (body.fieldKeys as unknown[]).every((k) => typeof k === "string"),
      "fieldKeys 全 string",
    ).toBe(true);
    const keys = body.fieldKeys as string[];
    expect(keys.length).toBeGreaterThan(0);
    expect(
      [...keys].sort(),
      "fieldKeys 启动期派生升序",
    ).toEqual(keys);
  });
});
