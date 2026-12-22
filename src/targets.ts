// M96.F03 目标声明与可达性。
//
// 端口是 conventions §6 的显式字面量，不是 env 兜底（CLAUDE.md 硬规则：禁止 env 默认值兜底）。
// 「打哪些目标」由 CONTRACT_TARGETS 显式声明；**声明了就必须可达**，连不上是红不是跳过。
// 2026-09-15 Phase 2 去 msw：oracle 语义回归 shared OpenAPI 契约（spec §3.3）。
// 2026-12-15（REQ-2026-046）：比对基准钉死 nextjs——oracle 按名选择，不再随声明序漂移。

export interface Target {
  readonly name: string;
  readonly baseUrl: string;
}

/** 比对基准目标（2026-12-15 人裁，REQ-2026-046）：oracle 按名钉死 nextjs。 */
export const BASELINE_TARGET = "nextjs";

/** conventions §6 端口表（lab 家族，2026-09-02 起与 saas 家族错开）。改这里必须同步改 conventions。 */
export const TARGETS: Readonly<Record<string, Target>> = {
  nextjs: { name: "nextjs", baseUrl: "http://localhost:5201" },
  aspnetcore: { name: "aspnetcore", baseUrl: "http://localhost:5204" },
  springboot: { name: "springboot", baseUrl: "http://localhost:5205" },
  rails: { name: "rails", baseUrl: "http://localhost:5206" },
  fastapi: { name: "fastapi", baseUrl: "http://localhost:5207" },
  // go 后端（REQ-2026-004 lab-go 全量批注册；X13 扩展槽，families/lab.md 值表）
  go: { name: "go", baseUrl: "http://localhost:5211" },
  // django 后端（REQ-2026-035 lab-django 全量切片注册；X17 扩展槽，families/lab.md 值表）
  django: { name: "django", baseUrl: "http://localhost:5213" },
  // rules 后端（REQ-2026-043 标准规则服务 R2 五域注册；X18 扩展槽，families/lab.md 值表）
  rules: { name: "rules", baseUrl: "http://localhost:5214" },
  // print 服务（2026-12-01 人批三端点提案，print 立项批次 Task 9；X19 扩展槽，
  // families/lab.md 值表）——独立 Java 渲染服务，无家族登录端点（resource server
  // 形状，token 走 src/print-token.ts HS256 fixture，LAB_JWT_* env 注入）。
  print: { name: "print", baseUrl: "http://localhost:5215" },
  // ktor 后端（REQ-2026-046 baseline CI 前置批注册；X09 扩展槽，families/lab.md 值表）
  kotlin: { name: "kotlin", baseUrl: "http://localhost:5209" },
  // laravel 后端（REQ-2026-046 baseline CI 前置批注册；X10 扩展槽，families/lab.md 值表）
  laravel: { name: "laravel", baseUrl: "http://localhost:5210" },
};

export class TargetError extends Error {}

/**
 * M96.F03.I02 —— 从 CONTRACT_TARGETS 读要打的目标。
 * 未设置返回空数组（只跑单元测试）；设置了但名字不认识 → 抛错，不静默忽略。
 * 2026-12-15（REQ-2026-046）：声明缺基准 nextjs → 抛错（比对基准已钉死 nextjs）。
 */
export function selectedTargets(raw = process.env.CONTRACT_TARGETS): Target[] {
  if (!raw || raw.trim() === "") return [];
  const names = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = names.filter((n) => !(n in TARGETS));
  if (unknown.length > 0) {
    throw new TargetError(
      `CONTRACT_TARGETS 里有不认识的目标: ${unknown.join(", ")}。` +
        `可选: ${Object.keys(TARGETS).join(", ")}`,
    );
  }
  if (!names.includes(BASELINE_TARGET)) {
    throw new TargetError(
      `CONTRACT_TARGETS 声明缺基准：基准 nextjs 缺失（比对基准已钉死 nextjs，2026-12-15 人裁）` +
        `—— 声明值: ${names.join(", ")}`,
    );
  }
  return names.map((n) => TARGETS[n]);
}

/**
 * M06/M04 域靶面（ADR-0061 批②：码表/检测能力 SSOT=rules，传统后端已摘面）。
 * = CONTRACT_TARGETS 里的 rules ∪ CONTRACT_RULES_TARGET 声明通道（去重）。
 *
 * 为什么单独一条通道：B3 四方比对（contracts/receipts/...）的靶面不能收 rules
 * （rules 不服务 B3 路径，收进来比对必红），而 M06/M04 写面又必须真打 rules
 * 才有 live 覆盖。CI 用 CONTRACT_RULES_TARGET=rules 专供本通道，比对靶面不动。
 * 设置了但名字不认识 → 抛错，不静默忽略（fail-fast 同 selectedTargets）。
 */
export function rulesTargets(raw = process.env.CONTRACT_RULES_TARGET): Target[] {
  if (!raw || raw.trim() === "") return [];
  const names = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = names.filter((n) => !(n in TARGETS));
  if (unknown.length > 0) {
    throw new TargetError(
      `CONTRACT_RULES_TARGET 里有不认识的目标: ${unknown.join(", ")}。` +
        `可选: ${Object.keys(TARGETS).join(", ")}`,
    );
  }
  return names.map((n) => TARGETS[n]);
}

/**
 * M06/M04 测试文件统一入口：CONTRACT_TARGETS 过滤 rules + CONTRACT_RULES_TARGET
 * 通道合并（按名字去重，直选在前）。
 */
export function m06Targets(all: Target[] = selectedTargets()): Target[] {
  const direct = all.filter((t) => t.name === "rules");
  const extra = rulesTargets().filter(
    (t) => !direct.some((d) => d.name === t.name),
  );
  return [...direct, ...extra];
}

/**
 * print 域靶面（M06.F11：PDF 渲染归 print canonical 独立服务，家族其余后端无
 * print 路由——2026-12-22 满档首航实锤：print.test.ts 原走 selectedTargets()
 * 过滤 print，而 print 不能进 CONTRACT_TARGETS（比对测试全量吃 selectedTargets，
 * print 无业务路由=全 404 红），声明 7 靶下必 skip=10 撞 live skip=0 硬门）。
 * = CONTRACT_TARGETS 里的 print ∪ CONTRACT_PRINT_TARGET 声明通道（去重，同形
 * rulesTargets/m06Targets）。设置了但名字不认识 → 抛错，不静默忽略（fail-fast
 * 同 selectedTargets）。
 */
export function printTargets(raw = process.env.CONTRACT_PRINT_TARGET): Target[] {
  if (!raw || raw.trim() === "") return [];
  const names = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = names.filter((n) => !(n in TARGETS));
  if (unknown.length > 0) {
    throw new TargetError(
      `CONTRACT_PRINT_TARGET 里有不认识的目标: ${unknown.join(", ")}。` +
        `可选: ${Object.keys(TARGETS).join(", ")}`,
    );
  }
  return names.map((n) => TARGETS[n]);
}

/** print 测试统一入口：CONTRACT_TARGETS 过滤 print + CONTRACT_PRINT_TARGET 通道合并。 */
export function printDomainTargets(all: Target[] = selectedTargets()): Target[] {
  const direct = all.filter((t) => t.name === "print");
  const extra = printTargets().filter(
    (t) => !direct.some((d) => d.name === t.name),
  );
  return [...direct, ...extra];
}
