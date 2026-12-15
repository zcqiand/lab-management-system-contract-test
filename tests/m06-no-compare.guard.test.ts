// 静态守卫（REQ-2026-046 fix 轮，2026-12-15 人裁裁定 b）：M06/M04 测试文件禁调比对函数。
//
// 背景：oracle 钉死 nextjs（REQ-2026-046）后，M06/M04 面的 probe 集在一切真实
// 配置下都是 rules 单目标（m06Targets() = [rules]；nextjs 无 M06/M04 面）——
// compareStatuses/compareBodies/compareAll 对单 probe 曾是 length<2 静默空转
// （假绿，CT-i63 同款），新语义下改抛「基准 nextjs 缺失」。裁定=摘除空转比对
// 调用（清理死代码非断言迁就），且**禁**再加守卫/skip 把它变回静默空转。
// 本守卫钉住「摘除」不可回退：M06/M04 域测试文件一旦再引入比对调用即红。
//
// 文件集定义与 suite 的 m06/m04 域分组同源：引用 m06Targets 或 CONTRACT_RULES_TARGET
// 的 tests/*.test.ts（calc/calculation-methods×2/inspection-*×4/param-interfaces×2/
// report-name*×4/technical-requirements×2，共 15 文件）。
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const GUARD_FILE = "m06-no-compare.guard.test.ts";
// 调用形状（带左括号），避免误伤注释里的语义引用（如「compareAll 单目标 no-op」）。
const COMPARE_CALL = /\bcompare(?:Statuses|Bodies|All)\s*\(/;

describe("M06/M04 测试文件禁调比对函数（oracle 钉死 nextjs，REQ-2026-046）", () => {
  it("引用 m06Targets/CONTRACT_RULES_TARGET 的测试文件不含 compare 调用", () => {
    const violations: string[] = [];
    for (const name of readdirSync("tests")) {
      if (!name.endsWith(".test.ts") || name === GUARD_FILE) continue;
      const text = readFileSync(join("tests", name), "utf8");
      if (!/m06Targets|CONTRACT_RULES_TARGET/.test(text)) continue;
      const lines = text.split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (COMPARE_CALL.test(lines[i])) {
          violations.push(`${name}:${i + 1}: ${lines[i].trim()}`);
        }
      }
    }
    expect(
      violations,
      `M06/M04 文件的比对调用是 rules 单目标空转（裁定 b 已摘除，禁回填）：\n${violations.join("\n")}`,
    ).toEqual([]);
  });
});
