// tests/fnReporter-live-floor.test.ts
// fnReporter v8 live_floor 三态分立单测（spec §3；fixture 直接操纵 .state/live-exec.jsonl）。
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { computeLiveFloor } from "./fnReporter.js";

// W4 端到端实锤（2026-09-23，saas 镜像同修）：live 全量轮按 size 序执行，小 fixture 文件
// 排队尾时 afterEach 删掉真实 side channel → fnReporter flush 读缺文件 →
// executed_per_describe_min=null（side channel 故障假信号）。本仓当前 file size 序恰好
// fixture 不在队尾（live 实证 {3,3,3}），属潜伏 flake——快照/恢复防患。
// beforeAll 快照 + afterAll 恢复：unit 轮本就无真实数据，快照 miss → 恢复=删，行为不变。
let stash: string | null = null;
beforeAll(() => {
  try {
    stash = readFileSync(".state/live-exec.jsonl", "utf-8");
  } catch {
    stash = null;
  }
});
afterAll(() => {
  if (stash === null) rmSync(".state/live-exec.jsonl", { force: true });
  else writeFileSync(".state/live-exec.jsonl", stash, "utf-8");
});

afterEach(() => {
  rmSync(".state/live-exec.jsonl", { force: true });
});

function seedJsonl(content: string): void {
  mkdirSync(".state", { recursive: true });
  writeFileSync(".state/live-exec.jsonl", content, "utf-8");
}

describe("computeLiveFloor（v8，ADR-0040）", () => {
  it("live + 多 suite 记录 → distinct target 取 min", () => {
    seedJsonl(
      [
        JSON.stringify({ suite: "A", target: "nextjs", status: 200 }),
        JSON.stringify({ suite: "A", target: "aspnetcore", status: 200 }),
        JSON.stringify({ suite: "A", target: "springboot", status: 200 }),
        JSON.stringify({ suite: "B", target: "nextjs", status: 200 }),
        JSON.stringify({ suite: "B", target: "aspnetcore", status: 200 }),
      ].join("\n"),
    );
    expect(computeLiveFloor("live", 3, 3)).toEqual({
      declared: 3,
      effective: 3,
      executed_per_describe_min: 2,
    });
  });

  // v9（2026-12-22 人批「fnReporter 豁免」）：M06/M04 rules 单目标（ADR-0062 批④）
  // + print canonical 单目标（REQ-2026-046）的 describe 天然单靶——ADR-0040 floor≥2
  // 前提（每个 live describe 都是 ≥2 靶比对）对通道域不成立，满档首航实付
  // （vitest 600/600 绿而 gate L5 live-floor 红）。豁免面=distinct 靶集 ⊆
  // {rules,print}∪环境通道声明；有非豁免组时 min 只算非豁免组。
  it("live + 单服务通道 describe（rules/print）→ 豁免，min 只算多靶比对 describe", () => {
    seedJsonl(
      [
        JSON.stringify({ suite: "A", target: "nextjs", status: 200 }),
        JSON.stringify({ suite: "A", target: "aspnetcore", status: 200 }),
        JSON.stringify({ suite: "M06rules", target: "rules", status: 200 }),
        JSON.stringify({ suite: "M06print", target: "print", status: 200 }),
      ].join("\n"),
    );
    expect(computeLiveFloor("live", 3, 3).executed_per_describe_min).toBe(2);
  });

  it("live + 全部为通道 describe → 回退全量 min（宁警勿静，不因豁免生造绿灯）", () => {
    seedJsonl(JSON.stringify({ suite: "R", target: "rules", status: 200 }));
    expect(computeLiveFloor("live", 3, 3).executed_per_describe_min).toBe(1);
  });

  it("live + 文件缺失 → null（side channel 故障，门侧只警不红）", () => {
    expect(computeLiveFloor("live", 3, 3)).toEqual({
      declared: 3,
      effective: 3,
      executed_per_describe_min: null,
    });
  });

  it("live + 文件在但零记录 → 0（全塌缩，宁警勿静）", () => {
    seedJsonl("");
    expect(computeLiveFloor("live", 3, 3).executed_per_describe_min).toBe(0);
  });

  it("unit + 文件缺失 → 0（常态真值，非故障）", () => {
    expect(computeLiveFloor("unit", 0, 0).executed_per_describe_min).toBe(0);
  });
});
