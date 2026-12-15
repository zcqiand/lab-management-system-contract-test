// M96.F02 三方比对逻辑的单元覆盖 + M96.F03 目标声明。不需要后端在跑。
// 2026-09-15 Phase 2 去 msw：oracle 语义回归 shared OpenAPI 契约（spec §3.3）。
// 2026-12-15（REQ-2026-046）：比对基准钉死 nextjs——oracle 按名选择，不再随声明序漂移。
import { describe, expect, it, vi } from "vitest";

import {
  type Probe,
  compareAll,
  compareBodies,
  compareStatuses,
} from "../src/compare.js";
import { TARGETS, TargetError, selectedTargets } from "../src/targets.js";

const REAL = [TARGETS.nextjs, TARGETS.aspnetcore, TARGETS.springboot];

function probe(target: string, status: number, body: unknown): Probe {
  return { target, status, body };
}

describe("M96.F02.I01 status 全等", () => {
  it("状态码一致时无分歧", () => {
    const probes = [probe("nextjs", 200, []), probe("aspnetcore", 200, [])];
    expect(compareStatuses(probes)).toEqual([]);
  });

  it("状态码分叉时点名是哪个后端", () => {
    // springboot 缺 M08 菜单这类缺口就会长这样：一个 200 一个 404。
    const probes = [probe("nextjs", 200, []), probe("springboot", 404, {})];
    const out = compareStatuses(probes);
    expect(out).toHaveLength(1);
    expect(out[0].target).toBe("springboot");
    expect(out[0].detail).toContain("404");
  });

  it("单个目标不比对", () => {
    expect(compareStatuses([probe("nextjs", 200, [])])).toEqual([]);
  });
});

describe("M96.F02.I02 normalize 后 body 全等", () => {
  it("只有字段顺序/日期格式不同 → 不算分歧", () => {
    const probes = [
      probe("nextjs", 200, [
        { status: "active", joinedAt: "2026-08-29T10:00:00Z" },
      ]),
      probe("aspnetcore", 200, [
        { joinedAt: "2026-08-29T10:00:00+00:00", status: "active" },
      ]),
    ];
    expect(compareBodies(probes, REAL)).toEqual([]);
  });

  it("字段值真不同 → 报分歧并指出第一处", () => {
    const probes = [
      probe("nextjs", 200, [{ status: "active" }]),
      probe("aspnetcore", 200, [{ status: "suspended" }]),
    ];
    const out = compareBodies(probes, REAL);
    expect(out).toHaveLength(1);
    expect(out[0].kind).toBe("body");
    expect(out[0].detail).toContain("分叉");
  });

  it("ID 参与比对 —— 三后端共库，UUID 本来就该相等", () => {
    // 2026-12-15（REQ-2026-046）：基准钉死 nextjs——probe 集补 nextjs 基准位，
    // 断言不变（springboot id 与基准分叉 → 1 divergence）。
    const probes = [
      probe("nextjs", 200, [{ id: "aaa", status: "active" }]),
      probe("aspnetcore", 200, [{ id: "aaa", status: "active" }]),
      probe("springboot", 200, [{ id: "bbb", status: "active" }]),
    ];
    expect(compareBodies(probes, REAL)).toHaveLength(1);
  });
});

describe("M96.F02 比对基准钉死 nextjs（2026-12-15 人裁，REQ-2026-046）", () => {
  it("三个 probe 全等 → 零 diff", () => {
    const body = [{ id: "u1", status: "active" }];
    const probes = [
      probe("nextjs", 200, body),
      probe("aspnetcore", 200, body),
      probe("springboot", 200, body),
    ];
    expect(compareAll(probes, REAL)).toEqual([]);
  });

  it("基准是 nextjs：nextjs 在首位且分叉时，分歧点在其余两后端身上，不点基准自己", () => {
    const ok = { status: "active" };
    const odd = { status: "suspended" };
    const probes = [
      probe("nextjs", 500, odd),
      probe("aspnetcore", 200, ok),
      probe("springboot", 200, ok),
    ];
    const out = compareAll(probes, REAL);
    const targets = out.map((d) => d.target);
    expect(targets).toContain("aspnetcore");
    expect(targets).toContain("springboot");
    expect(targets).not.toContain("nextjs");
  });

  it("oracle 钉死 nextjs：nextjs 不在声明序首位时基准不变", () => {
    const probes = [
      probe("self", 500, [{ status: "suspended" }]),
      probe("nextjs", 200, [{ status: "active" }]),
    ];
    // compareStatuses：报 self vs nextjs（500 ≠ 200），不把 nextjs 当被比对象。
    const statusOut = compareStatuses(probes);
    expect(statusOut).toHaveLength(1);
    expect(statusOut[0].target).toBe("self");
    expect(statusOut[0].detail).toContain("nextjs 的 200");
    // compareBodies：同基准，body 不同报 self。
    const bodyOut = compareBodies(probes, REAL);
    expect(bodyOut).toHaveLength(1);
    expect(bodyOut[0].target).toBe("self");
    expect(bodyOut[0].detail).toContain("分叉");
  });

  it("probes 缺 nextjs → 抛错且消息含「基准 nextjs 缺失」（throw 优先于 length<2 早退）", () => {
    const selfProbe = probe("self", 200, []);
    expect(() => compareStatuses([selfProbe])).toThrow(/基准 nextjs 缺失/);
    expect(() => compareBodies([selfProbe], REAL)).toThrow(/基准 nextjs 缺失/);
  });

  it("单 probe 且是 nextjs → 基准在，早退仍返回空（既有语义不变）", () => {
    expect(compareStatuses([probe("nextjs", 200, [])])).toEqual([]);
    expect(compareBodies([probe("nextjs", 200, [])], REAL)).toEqual([]);
  });
});

describe("M96.F03.I01 目标端口声明", () => {
  it("十一个目标端口与 conventions §6 一致（lab=5200 段，2026-09-02 端口分段；X06=rails 5206；X07=fastapi 5207，REQ-2026-007；X13=go 5211，REQ-2026-004；X17=django 5213，REQ-2026-035；X18=rules 5214，REQ-2026-043；X19=print 5215，2026-12-01 print 立项批次；X09=kotlin 5209；X10=laravel 5210，REQ-2026-046）", () => {
    expect(Object.keys(TARGETS).sort()).toEqual([
      "aspnetcore",
      "django",
      "fastapi",
      "go",
      "kotlin",
      "laravel",
      "nextjs",
      "print",
      "rails",
      "rules",
      "springboot",
    ]);
    expect(TARGETS.nextjs.baseUrl).toContain(":5201");
    expect(TARGETS.aspnetcore.baseUrl).toContain(":5204");
    expect(TARGETS.springboot.baseUrl).toContain(":5205");
    expect(TARGETS.rails.baseUrl).toContain(":5206");
    expect(TARGETS.fastapi.baseUrl).toContain(":5207");
    expect(TARGETS.go.baseUrl).toContain(":5211");
    expect(TARGETS.django.baseUrl).toContain(":5213");
    expect(TARGETS.rules.baseUrl).toContain(":5214");
    expect(TARGETS.print.baseUrl).toContain(":5215");
    expect(TARGETS.kotlin.baseUrl).toContain(":5209");
    expect(TARGETS.laravel.baseUrl).toContain(":5210");
  });
});

describe("M96.F03.I02 声明即必须可达", () => {
  it("声明了认识的目标就返回它们（声明序 = 比对序，首位是基准）", () => {
    expect(selectedTargets("nextjs,springboot").map((t) => t.name)).toEqual([
      "nextjs",
      "springboot",
    ]);
  });

  it("声明了不认识的名字 → 抛错，不静默忽略", () => {
    // msw 自 Phase 2 起不再是合法目标 —— 用它当「不认识的名字」的反回归哨兵。
    expect(() => selectedTargets("msw,typo")).toThrow(TargetError);
  });

  it("kotlin 注册后 selectedTargets 可解析（REQ-2026-046）", () => {
    vi.stubEnv("CONTRACT_TARGETS", "nextjs,kotlin");
    try {
      const out = selectedTargets();
      expect(out.map((t) => t.name)).toEqual(["nextjs", "kotlin"]);
      expect(out[1].baseUrl).toBe("http://localhost:5209");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("laravel 注册后 selectedTargets 可解析（REQ-2026-046）", () => {
    vi.stubEnv("CONTRACT_TARGETS", "nextjs,laravel");
    try {
      const out = selectedTargets();
      expect(out.map((t) => t.name)).toEqual(["nextjs", "laravel"]);
      expect(out[1].baseUrl).toBe("http://localhost:5210");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("声明缺基准 nextjs → 抛错（比对基准已钉死 nextjs，2026-12-15 人裁）", () => {
    vi.stubEnv("CONTRACT_TARGETS", "aspnetcore,springboot");
    try {
      expect(() => selectedTargets()).toThrow(/基准 nextjs 缺失/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("M96.F02 compareAll 汇总", () => {
  it("status 与 body 的分歧都收进来", () => {
    const probes = [
      probe("nextjs", 200, [{ a: 1 }]),
      probe("springboot", 500, { code: "BOOM" }),
    ];
    expect(compareAll(probes, REAL).length).toBeGreaterThanOrEqual(2);
  });
});
