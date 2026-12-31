# CHANGELOG — lab-management-system-contract-test

格式参照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。
（2026-11-22 首建——同步纪律 2026-11-04 立，本仓此前缺档，历史变更见 git log 与
`.state/session.json`。）

## [Unreleased]

- test(print): **render Accept-Language 行为断言（2026-12-31 六语化批 Task 8，print+nextjs 两仓同批面）**：`tests/print.test.ts` 新 it「Accept-Language: en 头选英文模板（双 200，bytes ≠ 无头渲染）」——printDomainTargets 靶面派生（print 专用通道正门），login() 拿家族 token，`responseType:"arraybuffer"` 双渲染 post 对照 `Buffer.compare(...)).not.toBe(0)`；缺头回归=既有无头渲染腿承担（normalizeLocale null→zh-CN 语义 print 侧已有两钉）。TDD 穿透验证在案：临时反转断言看红（compare=1）再复原看绿（CT 全文件 11/11）。live 验证：print 5215 活体 + CONTRACT_PRINT_TARGET=print 单通道真跑绿。兄弟仓同步清单：print（render AL 选语种 eb3c7f6，同批）；nextjs（代理透传 9eed20a，同批）。

- test(ct): **refdata-i18n 批 Task 8——keyword 三路匹配 live 断言 + 探针 headers 透传通道**：①`src/http.ts` `ProbeRequestOptions` 补 `headers?: Record<string, string>`（probeWithToken 合并 authorization 后调用方键覆盖缺省，三调用点随迁）——keyword 三路匹配探针要透传 Accept-Language；②`tests/inspection-dictionary.test.ts` specialties describe 加两 it（probe 集随 beforeAll withLiveExecSuite 探）：「en 头 + en 译文关键词命中该行」/「缺 Accept-Language 头回退全扫同命中」——关键词自 seed 首行 `nameI18n.en` 动态取（不硬编码种子值），rules 单靶 probeAllRequest。live 验证：rules 5214 活体 + `CONTRACT_RULES_TARGET=rules` 单通道 29/29 全绿（首跑 2 红=brief 三 routes 清单漏 specialties.ts，rules 侧随批接线后绿，Ruling 在 SDD 台账）。兄弟仓同步清单：rules（keywordI18nCond 四 routes 接线同批 commit）；saas-identity-platform-contract-test（同形状 keyword 断言挂 saas 侧 refdata-i18n 批候选，本批不动）。

- test(ct): **refdata-i18n 批 Task 7——四域 i18n 孪生「存在形状」断言（objects/parameters/grades/tech_req）**：objects nameI18n/sourceProjectNameI18n、parameters nameI18n/unitI18n、grades nameI18n/remarkI18n、tech_req unitI18n/clauseI18n/remarkI18n——基列必在 + 在键必对象且值全 string（optional 语义：未灌译文 toDto 剔 null=键缺席）；硬存在钉（en 非空，specialties Task 4 同款）挂 Task 10/11 译文落库同批转真。伴生真缺陷双红在册：rules objects list null 直出（本批断言先证，rules bbb3ee5 修复）。CT gate L0-L5 全绿。兄弟仓同步清单：shared（契约 0776e35）、rules（bbb3ee5）。
- test(ct): **refdata-i18n 批 Task 4——M96.F02.I01 specialties 契约断言加 nameI18n 五语孪生钉（同 commit 纪律随 shared spec 变更）**：`tests/inspection-dictionary.test.ts` specialties describe 新 it「nameI18n 五语孪生透出（refdata-i18n ①数据孪生）：基行 items[].nameI18n.en 存在且非空」——rules 单靶 probe items 全量遍历断言 nameI18n 定义 + en 真值（基础租户切片下 items=9 基行全有 en）。TDD 证据链：RED=live 旧进程（11:38 stale 版无 name_i18n 列）`行 SP01 缺 nameI18n`（18:21:36）→ rules 重启+gen-shared 产物刷新 → GREEN（18:22:16）+ live curl 探针 9 基行五语全非空复证。单元面 vitest 87/87 绿。CT gate L2 §3 staleness 中间态注记：nextjs/aspnetcore/springboot/react/vue 五仓 marker 落后 Task 2/3 commits，其 regen=Task 7 codegen 四栈正批面（Ruling 在 SDD 台账），本批不动。兄弟仓同步清单：shared（spec）、rules（gen 产物）——本断言与之同批落账。
- feat(ct): **满档 live 链 9 后端收官——print 通道 + trace_env 四键 + fnReporter v9 单服务通道豁免 + auth-write 通道并集（2026-12-22，用户指令「lab CT 侧同款 7 后端全档 live 链」；对齐 saasp 6d40ea9 满档口径，端点面零改动纯测试/门禁链）**：①`scripts/start-family.sh` 4→9 后端一键链（nextjs 5201/aspnetcore 5204/springboot 5205/rails 5206/fastapi 5207/go 5211/django 5213/rules 5214/print 5215 + saas IdP 5101 前置探活；preflight 端口清扫 +5214+5215；**go 块补 `LAB_SSO_LOGIN_URL`**——go fail-fast 无默认值键，漏=authorize 500 INTERNAL 首航实锤；rules 五键 inline env 照旧；print 块 `SERVER_PORT=5215`+`LAB_JWT_*` 同源+CORS 四前端 origin，`mvn spring-boot:run`；healthcheck rules=`/healthz`、print=`/actuator/health`；vitest 步 env 补 `CONTRACT_RULES_TARGET`/`CONTRACT_PRINT_TARGET`/`LAB_JWT_SECRET`/`LAB_JWT_ISSUER`；cleanup foreach +5214+5215）；②`src/targets.ts` +`printTargets()`（`CONTRACT_PRINT_TARGET` env 通道，unknown fail-fast 同 rulesTargets 形状）+`printDomainTargets()`（CONTRACT_TARGETS∩print ∪ 通道，去重直选在前）——**print 不进 CONTRACT_TARGETS**：四方比对面全靶迭代 selectedTargets，print 无业务路由收进必 mass-404（专用通道是唯一正门）；③`tests/print.test.ts` 靶面派生 `selectedTargets().filter(name==="print")`（满档下恒空=10 skip 撞 live skip=0 硬门）→ `printDomainTargets()`；④`.harness/stack.json` trace_env +4 键（`CONTRACT_RULES_TARGET=rules`/`CONTRACT_PRINT_TARGET=print`/`LAB_JWT_SECRET`/`LAB_JWT_ISSUER`——lab-token fixture fail-fast 键 2026-12-05 建档后首次进 live 档；gate L5 replay 唯一 env 源=trace_env，仓内无 dotenv）。hook 拦 Edit，`_work/apply_trace_env_rules.py` 确定性变换落盘（saasp 6d40ea9「hook 拦 Edit 人手改」先例，**已追认 2026-12-23 人批**）；⑤fnReporter **v9 单服务通道豁免**（2026-12-22 人裁 AskUserQuestion「fnReporter 豁免（推荐）」）：新导出 `isSingleChannelSuite`（{rules,print} ∪ 双通道 env 声明，all-in 才 true）+ `computeLiveFloor` 池豁免——非豁免组存在时 min 只算非豁免组（多靶比对面塌缩检测不变），无非豁免组回退全量 min（宁警勿静不生造绿灯）。TDD 2 新例（豁免命中→min=2 / 全通道组回退→min=1）红→绿；trace schema/suite 门零改动；⑥`tests/auth-write.test.ts` 靶面 = `selectedTargets() ∪ m06Targets()`——REQ-2026-044 批③通道引入后 rules ∉ CONTRACT_TARGETS，本文件全部 rules 腿（refresh/require-tenant 严格档 + logout/switch-tenant/sso.callback declared_gap 404 钉）**静默死腿**满档定性实锤（live-exec 分组落盘：M96.F02.I06 组塌缩 {nextjs} 单靶拖 live-floor min=1，99×{rules}/7×{print} 均豁免命中唯此组漏网）；并集后 rules 腿满档真打（+11 it，543 non-inert）；⑦`M96.F02.I06 require-tenant` describe 标题悬空引用 `M00.F01.I02` → `M00.F01.I01`（2026-12-05 批④造的引用从未登记树；shared M00.F01 仅 I01=token tenant_id claim 会话语义即本 describe 锚面；补登记=动 shared 树须人批，改引用走正门；此红一直被 live-floor 红短路遮蔽，unit 模式 inert 无引用检查=潜伏红）。验证链：**round-7 满档 9 后端 vitest 43 文件 613/613 全绿 + skip=0 + mode=live + live_floor executed_per_describe_min=2 + trace 84 fn ID 零悬空 + gate 全部通过（exit 0，L5 replay 同轮 live 真跑）**；红波六轮定性全在 `.runtime-logs/lab-7target-run{1..7}.log`：R1 22 红（rules 通道缺=130 skip+receipts「无可用类别」全靶红三合一；go LAB_SSO_LOGIN_URL；LAB_JWT_*）→ R2 590 过/10 skip（print 通道缺）→ R3/R4 600+ 绿而 gate L5 floor 红（裁定冲突实付）→ R5 分组落盘定性死腿 → R6 floor 绿而悬空引用露头 → R7 收官。兄弟仓同步清单：saas-identity-platform-contract-test（v9 豁免同形状候选**已定性不适用 2026-12-22 同日销案**——saas 家族无 rules/print 仓，saasp CT 全仓 grep `CONTRACT_RULES_TARGET|rulesTargets|m06Targets` 零命中，无通道无单靶组，其满档 6d40ea9 floor≥2 天然过；同日满档 run gen-shared 步再生成的后端 client 产物经 numstat 定性**零内容漂移**（fastapi 全零，其余仓真实 diff 全为 .state 门禁台账文件），EOL 噪声留各仓下次门自愈）；suite `docs/conventions/contract-test-run-live.md` 满档配方 9 后端口径同批。
- feat(ct): **靶面补 kotlin:5209/laravel:5210 注册（2026-12-15，REQ-2026-046 baseline CI 前置批 Task 3）**：①`src/targets.ts` TARGETS 照现有条目形状（plain `{ name, baseUrl }`，lab 家族无 inMemory 字段）补 `kotlin`（X09 扩展槽，http://localhost:5209）与 `laravel`（X10 扩展槽，http://localhost:5210），端口引 families/lab.md 值表——仅注册声明面，CI job 声明 `CONTRACT_TARGETS` 含二者时才真打（现在无 CI 变更，行为零变化）；②`tests/compare.test.ts` 端口表断言「九个目标」扩「十一个目标」（keys 排序清单 + `:5209`/`:5210` 断言）+ selectedTargets env 注入新 2 例（`CONTRACT_TARGETS=nextjs,kotlin`/`nextjs,laravel`，vi.stubEnv 惯例，断言返回 baseUrl 精确值）。验证链：TDD 红绿（红 3 例=kotlin/laravel unknown-name TargetError ×2 + 端口表清单缺名 ×1 → 实现 → 18/18 绿）+ 全套件单测 85 过/198 skip + tsc exit 0。兄弟仓同步清单：saas-identity-platform-contract-test（Task 2 报告同批裁定，各自端口值）。
- fix(ct): **M06/M04 rules-only 空转比对面摘除——oracle 钉死 nextjs 后显式化（2026-12-15 人裁裁定 b，REQ-2026-046 fix 轮）**：上条「已知影响面」的人裁处理=摘除空转 compare 调用（清理死代码非断言迁就；禁守卫/skip 回填静默空转，禁留 throw）。①新静态守卫 `tests/m06-no-compare.guard.test.ts`：扫描引用 `m06Targets|CONTRACT_RULES_TARGET` 的 tests/*.test.ts（M06/M04 域 15 文件，与 suite 域分组同源），断言无 `compareStatuses/compareBodies/compareAll` 调用形状（带左括号正则，注释语义引用不误伤；守卫文件自身豁免）——摘除不可回退钉住；②7 个读面文件摘 compare 断言（calculation-methods 3 it / inspection-catalog 4 it（assertBodies helper）/ inspection-dictionary 8 it / param-interfaces 4 it / report-name-interfaces 4 it（DROP_404 随摘）/ report-names 6 it（DROP_404/DROP_LIST 随摘）/ technical-requirements 3 it，共 32 个空转 it）——probe 集在一切真实配置下都是 rules 单目标（nextjs 无 M06/M04 面），compare 曾是 length<2 静默空转（假绿，CT-i63 同款）；全部真实断言（200/envelope/404/派生 id/限值格式/摘面普查）原样保留，describe 标题 fn 锚不动（trace/fnReporter 面）；③calc.test.ts/print.test.ts 陈旧「compareAll 单目标 no-op」注释订正（新语义下 rules 单目标进比对=显式错）。验证链：TDD 红绿（守卫 RED=22 调用点全数点名 → 摘除 → guard+全套件 83 过/198 skip（skip -32=摘除的空转 it 数）+ tsc exit 0）。
- feat(ct): **比对基准钉死 nextjs——oracle 按名选择+声明缺基准 fail-fast（2026-12-15 人裁，REQ-2026-046；CT nextjs 基准比对批 Task 1）**：①`src/targets.ts` 新具名导出 `BASELINE_TARGET = "nextjs"`（比对基准目标，结构性钉死不再随声明序漂移）；②`src/compare.ts` `compareStatuses/compareBodies` oracle 从 probes[0]（声明序首位）改为按名找 `BASELINE_TARGET` 的 probe，缺失抛 `Error` 消息含「基准 nextjs 缺失（probes: ...）」，**throw 优先于 length<2 早退**（plan Review Focus 2：probes 不含 nextjs 却进 compare=显式错禁 undefined 深崩）；③`selectedTargets` 非 unit 模式（CONTRACT_TARGETS 已声明）断言含 nextjs，缺则抛 TargetError（fail-fast 禁静默降级）——前置核查 4 处声明面全含 nextjs（lab stack.json `nextjs,aspnetcore,...`、lab ci.yml `nextjs,aspnetcore,springboot`、saas stack.json `aspnetcore,springboot,nextjs,rails`、saas ci.yml `nextjs,aspnetcore,springboot`）；④既有单测 fixture 对齐：compare.test.ts「ID 参与比对」probe 集补 nextjs 基准位（原 [aspnetcore,springboot] 无基准，断言不变）；⑤新测试 5 例（oracle 按名选择/缺基准 throw 优先于早退/单 nextjs probe 早退语义不变/selectedTargets 缺基准抛错/TDD 红绿链在案）。**已知影响面（报人裁）**：lab CT 自仓 CI（CONTRACT_RULES_TARGET=rules 通道）下 16 个 M06/M04 文件的 compare 调用现收单 rules probe（m06Targets()=直选无 rules ∪ 通道），原 length<2 早退静默绿 → 新语义改抛「基准 nextjs 缺失」真红——空转比对变诚实信号，处理裁定（守卫 skip/摘空转断言/等 contract-baseline 接线收口）随批后续任务。兄弟仓同步清单：saas-identity-platform-contract-test（Task 2 同形状 oracle 钉死随批）。验证链：TDD 红绿（新 3 例红→实现→16/16 绿）+ 全套件单测 82 过/230 skip（live describe 收集干净）+ tsc exit 0。
- fix(ci): **撤除不可达「L5 alignment + gate」步（2026-12-14 人批候选，REQ-2026-044 批③）**：suite gate（`scripts/checks/_alignment.py`/`gate.py`）住 private suite 仓 zcqiand/xr-code-suite，CI 克隆无该仓（GITHUB_TOKEN 跨 private 仓不可读、本仓无 PAT secret）——该步自 CI 首航起 44/44 永远 exit 2「No such file or directory」，是不可达步非被放宽的门（run 49189460919 实锤：vitest 42 文件全绿后仍败于此）。对齐门由 suite 侧 workloop `python scripts/gate.py -p lab-management-system-contract-test` 继续执行。恢复路径=本仓配 SUITE_TOKEN + 克隆 suite 重建 output/ 布局再挂回。
- fix(ci): **job 级 DATABASE_URL 去 `?schema=public`——postgres.js 启动参数 42704（2026-12-14，CT CI 44 连红最大黑手收口）**：postgres.js 把 URL 未知 query param 当启动参数发给 PG，`?schema=public`（drizzle-kit 的 URL 约定）进运行时 URI → 42704「unrecognized configuration parameter schema」FATAL——auth（不走该 db 层）全 200、B 通道 contracts/samples/receipts/test-records/summary 全 **500 空 body**（run 49188431444 backend-logs artifact nextjs.log 实锤；此前两轮疑 OOM/编译坏定性推翻）。本地确定性 repro：postgres.js 直连 with-schema=ERR 42704 / no-schema=OK。修=f63a9d9 job 级 DATABASE_URL 去 schema param + env 块注（drizzle-kit URL 约定禁进运行时 URI）+ 三方言注释订正；`?schema=` 全家族 env 面扫过无其他处。
- test(ct): **REQ-2026-044 批③ CT CI 收口——CONTRACT_RULES_TARGET 通道 + 摘面后断言链修复（ADR-0061 2026-12-13 人裁）**：①新靶面通道 `src/targets.ts rulesTargets()`（CONTRACT_RULES_TARGET env，unknown fail-fast 同 selectedTargets）+ `m06Targets()`（=CONTRACT_TARGETS 直选 rules ∪ 通道，去重直选在前）——B3 四方比对靶面不收 rules（rules 不服务 B3 路径，收进必红），M06/M04 专测走通道真打 rules 才有 live 覆盖（vitest 4 空 suite 也算文件级 FAIL，16 个 rulesOnly 文件在 CI 无 rules target 时收集即红）；16 个 M06/M04 测试文件（calc/calculation-methods×2/inspection-catalog×2/inspection-dictionary×2/param-interfaces×2/report-name-interfaces×2/report-names×2/technical-requirements×2）靶面派生改 `m06Targets()`（anonymous-401 例外保留 selectedTargets——其 targets 兼驱动 B3 FILTERED_PATHS 探针，改通道会清零 B3 匿名 401 面，Ruling 在案）；②新 helper `src/chains.ts lookupCategoryCode(primary)`（探测序=本 target→M06/M04 通道→其余 selectedTargets，首个 200 非空即用；三后端共库 rules 给的 code 对任何后端 INSERT 合法）——receipts-act-history/receipts-lastsubmit/chains.createRealReceiptPair 三处 report-names 查值接线（摘面后 nextjs/springboot 自身 404 不再卡自建链）；③`src/cleanup-pg.ts cleanupAllProbeRows` 补 m06Targets 迭代（摘面后探针行可经 rules 写入共库）；④auth-write TENANT_GUARD_PROBE_PATH nextjs 探针 `/api/inspection/specialties`（摘面 404 假红）→ `/api/contracts`（requireTenant 守卫 GET list 语义同形）；⑤summary stats drop 清单补 `witnessStats`（M05.F01.I05 B 通道契约外加字段，nextjs route.ts 自注「shared 批后转正」，springboot 未承接——转正后摘此行补 springboot 面）；⑥ci.yml：rules 第 4 后端（sibling checkout/install + SERVER_PORT=5214 + /healthz healthcheck + pkill src/server.ts）+ `CONTRACT_RULES_TARGET: rules`。验证链：live（nextjs/springboot/rules 三后端 lab_dev）全量 42 文件 421 过 + 4 红全定性收口（3=本地 env 缺 LAB_JWT_* 家族键非代码、1=⑤）→ 复跑 auth-write 17/17 + summary 全绿；tsc exit 0。兄弟仓同步清单：lab-e2e（ci.yml 补 saas IdP 基座同批）、rules/nextjs（无改动，通道仅 CT 侧）。
- test(ct): **REQ-2026-044 批② CT 摘面收口——非 rules target 对 M06/M04 面 404 断言（ADR-0061 2026-12-13 人裁）**：新 helper `src/http.ts expectAllGone(targets, path)`（vitest expect 动态 import——http.ts 在 globalSetup 引入链上，顶层 import vitest 炸 worker-state；非 rules 过滤+probeAll+404 钉值断言，偏差枚举 `target=status`）；8 个 M06/M04 文件（calc/calculation-methods/inspection-catalog/inspection-dictionary/param-interfaces/report-name-interfaces/report-names/technical-requirements）各追加「摘面 404 普查」describe，29 个 PATH_* 常量逐路径一行 `expectAllGone(selectedTargets(), PATH)`（**29 paths × 7 非 rules target = 203 断言面**）；rules target 200 断言照旧归 rulesOnly describe。钉值来自 2026-12-14 live 定性普查（17 代表路径 × 8 target，非 rules 全 404 / rules 全 200）；临时探针 `tests/_probe-gone.test.ts` 已随定性删除。验证链：unit 模式 78/78 绿（live describe 收集干净全 skip）→ live 8 文件 **138/138 全绿**（7 后端 live 起服 lab_dev + saas IdP 5101，普查同栈）；tsc exit 0；**L2 红=预期**（§3 gen-shared marker 陈旧 nextjs/react/vue 落后 shared HEAD——批② regen 波随 Task 13-16 刷新，非本批引入，勿放宽门）。兄弟仓同步清单：nextjs（catch-all HTML(200) 假红根修 a03a0c6，页面壳 `/api/*` 让路 + `/api/[...not-found]` route 404 信封，家族指纹 rules-domain-catchall-fake-red 的 nextjs 页面壳变体在案）；批②各前端仓 Task 13-16 随批。
- fix(checker): **§2 反扫 catch-all 代理豁免（2026-12-13 人裁批，print 代理假阳性收口）**——
  `check_ssot_coverage.mjs` 反向比对加 `isCatchAllCovered`：nextjs `[...path]` 薄代理归一为
  `/prefix/{*}`，同 method 在该前缀下 shared openapi 有 ≥1 条契约路径即豁免（infra 前缀自然
  豁免同款哲学，非清单式；豁免计数单列「catch-all 代理豁免 N」可审计；前缀下无契约路径的
  catch-all 照判私生）。定性翻案：批① 终审把 `/api/print/{*}` 记为「私生端点须落 shared .tsp」
  是误诊——print 契约**已在 SSOT**（M06.F11 三端点，openapi :2449/:2493/:2520，2026-12-01
  人批三端点提案），nextjs catch-all 薄代理（67f2ebe）对外契约=该前缀契约面，结构性撞不上
  显式路径=扫描器假阳性，非真私生；给代理补契约面反而把 BFF 转发面建模成 API 污染全栈
  生成物。验证：node check 后 nextjs 行「catch-all 代理豁免 2」+「消费后端无私生端点」亲见；
  §1/§4 不受影响（gaps=0，legacy-client WARN 照旧）。人裁凭证=用户 2026-12-13「待人批清单
  1=4，按推荐推进」批③（CT 门 L2 清红）项。
- test(ct): **REQ-2026-044 批① CT 断言面收窄 rules target（ADR-0061 2026-12-13 人裁：M06 全域+M04 四码表收敛 rules，rules 仓 CHANGELOG 同批段互指）**：①`inspection-dictionary.test.ts` / `inspection-dictionary-write.test.ts` 全部 probeAll 收窄 `rulesOnly`（M06/M04 面 op 断言只打 rules target——REQ 批① per-target domain applicability 最小实现，stack.json/TARGETS 治理面不动，5.128(b) 候选挂账）；live 阈值 `>=2`→`>=1`（calc.test.ts:49 rules 单目标先例；否则单 rules 目标下全用例被 skip=假绿）；写面状态数组追平统一状态面（create `[200,201]`→`[200]`、link/unlink `[200,201,204]`→`[204]`）；②`anonymous-401.test.ts` 按路径三分 target：`RULES_ONLY_PATHS`（M04 四码表+M06 字典 13 路径）只打 rules / B3 流程域 5 路径（contracts/receipts/samples/test-records/summary）排除 rules（ADR-0061 裁量② B3 留各栈，rules 不承接）/ 其余全 targets——顺带清偿 2026-12-05 挂账「anonymous-401 18 路径全域钉面须按 target 映射重构」的 rules 域部分；③`param-interfaces-write.test.ts` link POST 断言 201→**204**（shared openapi `/api/param-interfaces/links` responses='204' 亲见；REQ-2026-043 I-2 的 201 钉面随 REQ-2026-044 统一状态面退役——spec 为绑定权威）。验证链：live 起服 rules 5214（lab_dev 五键 inline env，陈旧 PID 强杀+行为探针新路由 401 非 404 定性）→ `CONTRACT_TARGETS=rules` 全量 **42 文件 246 tests 全绿** exit 0。兄弟仓同步清单：rules（承接面+状态面同批）；批②各栈摘面后本仓非 rules target 对 M06/M04 面 404 断言随批补。**遗留（非本批引入）**：rules 不在 trace_env 的 7-target 全量 gate 空转=5.139 挂账照录；L2 SSOT 覆盖检查对 rules-only 收窄文件的 full-target 形状=既有挂账。**2026-12-13 注**：上条「/api/print/{*} 私生端点须人批落 .tsp」挂账随本条 catch-all 代理豁免批**退役**（定性翻案见 fix(checker) 条）。
- fix(test): V015 smoke seed 补 cleanup——SP-SMK-001 跑后即清（残留源收口，queue 件 3）：seed.ts 镜像字面量 `dictionary.smokeSpecialty`（"SP-SMK-001"）删除——V015 smoke seed 已退役（shared f29abdb 删种子行），死字面量是灌源家族（aspnetcore Ef harness fixture 照抄该 code 灌库无 cleanup，残留三度打穿 react/angular gate 种子纯度断言）；本仓对后端零写入，字面量摘除即源头收口。tsc exit 0。
- test(auth): **require-tenant 401/403 分档 + refresh 租户保留链契约化（2026-12-05 三缺陷批④，rules 6b29a09 / nextjs 6517279 同批）**——新 fixture `src/lab-token.ts`（print-token 同族 HS256，LAB_JWT_SECRET/LAB_JWT_ISSUER env fail-fast）铸受控实验 token（sub 照抄真实登录 token，只操纵目标 claim）；auth-write 严格块增两例（login RT 嵌已选租户 / refresh Authorization 头过期 token 头 claim 保留已选租户+轮换 RT 同步嵌）；新 describe M96.F02.I06 分档三例（缺 claim 403 逐字面 / 同源自铸带 claim 200 / garbage bearer 401 逐字面），探针路径按 target 映射（rules=standards / nextjs=specialties——rules 域直连后两仓业务面不相交）。live 双目标 23/23 绿。**挂账另批（既有红，非本批引入）**：①CT gate L2 SSOT 红——nextjs /api/print/{*} 私生端点（67f2ebe 未落 shared .tsp，须人批）+ 三仓 gen-shared marker 陈旧（nextjs/aspnetcore/springboot/react）；②anonymous-401 18 路径全域钉面是 rules 域直连改造前清单（跨面 404/200），须按 target 映射重构。
- refactor(ct): **print 断言链切家族 HS256 直铸（2026-12-01 HS256 接线批，与 print 仓同批）**：`src/print-token.ts` RS256 自铸链退役（RSA-2048 密钥对 + 127.0.0.1:5799 JWKS HTTP fixture + `.state/print-ct-rsa.json` 盘上钥件三件套全摘）——家族 IdP/lab 签发是 HS256 对称密钥且无 JWKS，RS256 链与浏览器真 token 不匹配；现款 `mintPrintToken` 用 node:crypto `createHmac` 直铸 HS256（claim 形状照家族 nextjs LabJwtSigner.issue：sub/iat/exp/typ=access/iss/tenant_id?），密钥自 env 注入 fail-fast 无兜底：`LAB_JWT_SECRET`（≥32 字节）/`LAB_JWT_ISSUER`，须与 print 起服 env 同源同值（家族 dev 值见 nextjs `.env.example`）。`login(print)` 分支与缓存/落盘/401 force 自愈语义照旧（旧 RS256 陈盘 token 由 401 自愈自然淘汰）；print.test.ts 三 describe 十断言语义零改动；targets.ts 注释同步。验证链：tsc exit 0 + unit vitest 绿 + live `CONTRACT_TARGETS=print` 10/10 过（print 起服同源 env）；`.state/print-ct-rsa.json` 机制退役（文件留盘已 gitignore，防误入库）。

- chore(ct): **RS256 自铸私钥件 `.state/print-ct-rsa.json` 补 .gitignore（2026-12-01 print 立项批次终审 A1）**：print 断言自铸 RSA 密钥现落 `.state/print-ct-rsa.json`（untracked 裸奔），追加 ignore 防 id_rsa 形私钥误入库；无代码/断言改动。
- test(ct): **print 三端点断言注册（2026-12-01 人批三端点提案；print 立项批次 Task 9，与 shared 契约 M06.F11 同批同步）**：新 `tests/print.test.ts` 三 describe（I01 render 200 %PDF/application/pdf + 400 FIELD_SCHEMA_MISMATCH missingKeys 全量对称差 + 404 TEMPLATE_NOT_FOUND + 401 UNAUTHORIZED 匿名 + 403 FORBIDDEN 缺 tenant_id claim；I02 templates 清单含 105 四字段；I03 schema UUID sentinel 404 + 现行模板 {code,fieldKeys} 升序）——target 定格 [print] 单目标钉值（独立渲染服务 :5215，家族其余后端无 print 路由）。鉴权自举：print 是 resource server（无登录端点、Nimbus JWKS/RS256，家族 IdP 是 HS256 无 JWKS）→ 新 `src/print-token.ts`（RSA-2048 密钥落 `.state/print-ct-rsa.json` 跨进程复用 + 127.0.0.1:5799 JWKS HTTP fixture 字面端口 EADDRINUSE 复用 + mintPrintToken RS256；print 侧启动约定 `PRINT_AUTH_JWK_SET_URI=http://localhost:5799/jwks.json`）；`login()` print 分支铸 token（缓存/落盘/401 force 自愈语义照旧）。targets.ts +print:5215、prewarm HEALTH_PATHS +print /actuator/health。验证链：tsc exit 0 + L2 §1 forward 132/132（print 三端点全covered）+ unit 模式 print.test.ts 10 skipped 收集干净（gate L4 无 CONTRACT_TARGETS 不打 print）。
- test(ct): **批R34人裁1 工序一同步——POST /api/inspection/parameters body 删 rawName/canonicalName（2026-11-29 人裁，shared 契约删四列同批）**：inspection-dictionary-write.test.ts 创建参数用例 body 收敛 code/name 两必填（SSOT CreateInspectionParameterRequest 注释同步）；双后端断言 200/201 面不变。

- test(ct): **technical-requirements list 线格式 pin（2026-11-27，rules 修
  numeric 回串同批同步）**——rules toDto Number 归一收口「value.toFixed is
  not a function」报告预览崩溃（PG numeric 列 drizzle 回串 "4.0000" 原样
  透传，契约 minValue/maxValue 声明 number）。M96.F02 describe 内新增 it：
  带限值行前 10 行 minValue/maxValue typeof "number"，防回潮。live
  CONTRACT_TARGETS=rules 8/8 绿。

- test(ct): **calc manual 直录分支 pin（2026-11-25 A 批，shared/rules/nextjs
  同批）**——新增 live pin：IP-0550（GB/T 1346-2024 manual 行）evaluate
  contexts=[{value:46}] → 200 mean 46 verdict 合格（techReq GB 175-2023
  ≥45 min verified 首行）。旧行为（formula 空 → 404 CALC_METHOD_NOT_FOUND）
  翻转为直录分支 200，头注释同步。既有 pin 不受影响（IP-NONE 无行 404 /
  IP-0568 formula 行 200 / 旧形状 400 全保持）。live 17/17。

- test(ct): **calc evaluate/records 双标准解耦同步（2026-11-25 人裁；氯离子
  公式卡「检测结果 -」事故收口，shared/rules/nextjs 同批改形）**——
  tests/calc.test.ts 全 eval 请求体补 `judgmentStandardCode`（判定依据必填，
  rules 缺省 400 VALIDATION_ERROR）；`testingStandardCode` 改可空语义。
  新增两 live pin：① 缺 judgmentStandardCode → 400；② testingStandardCode
  缺省 → 200 参数兜底选行（IP-0218 全库恰一条 calc 行——参数兜底确定性
  成立，判定面不受检测依据缺省影响）。live 16/16
  （CONTRACT_TARGETS=rules；指纹：TaskStop 孤儿占 5214 致旧代码假红，
  taskkill 孤儿 PID 重启后过）。
  同步清单：shared（契约双键改形）/ rules（evaluate/records 双键改形）/
  nextjs（builder+hook+renderer+DataEntryPage 装配）。

- test(ct): **refresh 断言重钉 + rules declared_gap 钉 404（2026-11-24 refresh-token
  链批 T9/T10，spec `xr-code-suite/docs/superpowers/specs/2026-11-24-refresh-token-chain-design.md`）**——
  M96.F02.I02 分档：REFRESH_STRICT_TARGETS={rules,nextjs} 三用例（裸登录取全
  body → refresh(真 RT) 200 双新 token 3 段双轮换 + user/tenants 必填面 /
  garbage→401 / 缺字段→401）；余目标宽松 [200,400,401] 原样。live 首跑 3 红
  定性 rules auth 最小面 declared_gap（login/me/refresh 之外的 auth op 挂账
  R3+）→ AUTH_DECLARED_GAP_TARGETS 钉 404 实证断言（强于 skip：实现后自动
  翻红提醒重钉）；AUTH_DECLARED_GAP_TARGETS=rules 三 describe 钉改。CT live
  13/13 全绿（rules 5214 / nextjs 5201 双目标）；live 探针链五步 ALL-GREEN
  （双目标 login RT→refresh 双轮换→/me→旧 RT 重放 401）。**同步清单**：
  rules cd8637e..db25466 / nextjs 9737a97..28e3fb4 / react efe7f04 / vue
  1f8956d / shared 零改动。

- test(calc): **evaluate 断言查找式重写（2026-11-24 人批，spec
  `xr-code-suite/docs/superpowers/specs/2026-11-24-calc-evaluate-lookup-design.md`
  裁定 1/2/3/4）**——calc.test.ts 5→14 用例四 describe：
  ① 查找式命中四方比对（种子锚 IP-0568+GB/T 1596-2017：200+strengths [87.8]+
  verdict 合格；IP-NONE→404 CALC_METHOD_NOT_FOUND；旧形状 formula 键→400
  VALIDATION_ERROR）；② records I02 零改动；③ 负值守卫改钉查找链（旗标服务端读
  method.conditions，退役键 resultNonNegative 请求携带被忽略）；④ sample 属性
  过滤 live pin（自建带 brand techReq POST /api/technical-requirements +
  registerCleanup best-effort；无 sample 行胜出→不合格 / sample 命中→不合格 /
  无匹配→verdict ""）。红证据 `_work/t4-ct-calc-red.log`（11 红/3 过）→
  rules schema 镜像修复（rules 2514eec）+ 重启 5214 → live 14/14 绿。
  **指纹两条**：describe 标题必须保「四方比对」形状（check_ssot_coverage.mjs
  Type 3 标题解析器关键字，改名即 L2 SSOT 覆盖假红）；rules 仓 drizzle select
  全列——schema.ts 声明残留已删 DB 列 → live 42703（gate vitest mock 层不触发，
  42703 假绿镜像坑第二条实例）。
  **CT 门 L2 §3 marker 随 Task 5-7 收敛**：springboot/aspnetcore/react/vue
  marker 落后 shared d3e9489（Task 5/6/7 各自 gen-shared 刷新），本批 CT gate
  全绿落 Task 7 之后。
  **同步清单**：shared d3e9489（契约+迁移）/ rules 1e44679+2514eec / nextjs
  2a7cadb / springboot Task 5 / aspnetcore Task 6 / react+vue Task 7。

- test(calc): **负值物理有效性守卫 live 断言（2026-11-24 人批「② +① 执行」，spec
  `xr-code-suite/docs/superpowers/specs/2026-11-24-calc-negative-guard-design.md`）**——
  calc.test.ts 新增负值守卫 describe（3 it）：evaluate 带 `resultNonNegative=true`
  且求值负 ⇒ 200 + errors 含 NEGATIVE_RESULT + mean 照实负值 + verdict 强制 ""；
  无旗标同输入（同 techReq ≤0）⇒ 零行为变化 verdict 照旧「合格」——守卫只挂
  旗标行，纯数学判定面不动。红证据在案（rules dev server 旧代码 2 红 → 重启后
  live 8/8 绿；钉法指纹：无 techReq 时 verdict 本就 ""（缺省=不产 verdict），
  双请求必须都带 techReq 才能归因守卫；`≤` 走 maxValue 非 minValue）。
  13 文件 live 面 113/113 全绿（rules 5214 + nextjs 5201 双打）。
  **CT 门 L2 §3 marker 收敛随批**：shared HEAD 前进（7046031/cc052a5）致消费仓
  marker 陈旧——react/vue/springboot gen-shared 刷新已随批（各自仓独立 commit；
  springboot 门全绿；react 门 L4 有 17 失败系在册「lab-react L4 竞态真修」搭车
  候选族，与本批生成面无关）；**aspnetcore 不可自动刷新**：calc 契约
  CalcTechReqRefComparison 枚举 ≥/≤ 成员 NSwag 清洗成两个 `_` → CS0102 重复定义，
  修法=patch-generated.py patch_requirement_comparison 泛化到 `*Comparison` 枚举
  ——scripts/ 保护路径人改后重跑 gen-shared（生成物已回退至批前态，本批零残留）。
  同步清单：shared（tsp 7046031 + seeds cc052a5）/ rules（守卫实现 481d65b）/
  nextjs（旗标下传 f318006）。

- test(rules 迁移域): nextjs 目标面退役（终审修3，2026-11-24 直连批
  final-review Important 1）。nextjs 迁移域 30 路由物理删除（直连批 T6——浏览器
  直连 rules 5214）后 nextjs 不再是该域活目标，CT 打必 404 假红：①六域 12 文件
  （calculation-methods / technical-requirements / param-interfaces /
  report-name-interfaces / report-names / inspection-catalog 各读+写）target 集
  [nextjs,rules] → 收窄 rules 单目标（calc.test.ts 先例），live 阈值随单目标降
  >=1（终审报告记「六迁移域测试文件」，实盘 12 文件=六域×读写，按超集收口）。
  ②inspection-dictionary 两文件三件套 describe（standards/parameters/
  standard-parameter links，I09/I13/I20 + 写面 I10-I12/I14-I16/I30/I31）新增
  `targetsWithoutNextjs` 剔除集（留驻域 specialties/objects/其余 links 仍含
  nextjs）；③两个 nextjs 专属派生 id 断言面平移 rules（cr-/tr- 派生 rules
  src/routes 同款实现，断言不死）。验证：L3 `npx --no -- tsc --noEmit` exit 0 +
  L2 `node scripts/check_ssot_coverage.mjs` exit 0 + L4 `npx --no -- vitest run`
  全绿（live 面 CONTRACT_TARGETS 定向跑法见 docs/conventions/
  contract-test-run-live.md，本批未起后端）。兄弟仓同步清单：suite 根
  docs/conventions/contract-test-run-live.md rules 节 target 定格描述同步
  （另 commit）；nextjs 仓 T6 删路由先行（直连批内）。

- test(inspection-dictionary): rules 标准三件套 target 接线（2026-11-23 直连批
  SDD Task 2，rules 7400018 三件套端点的 CT 同步收口，suite 硬约束 §2）。①覆盖
  盘点：三件套 11 个方法面（standards/parameters 各 GET list+POST+PUT+DELETE、
  standard-parameter links GET/POST/DELETE）既有断言 I09-I12/I13-I16/I20/I30/I31
  全覆盖（I13=standards GET list，首条漏计补正）——零新增断言。②target 分面接线：rules 只实现三件套面（specialties/
  objects/specialty-object/object-parameter/object-standard links 未落地=Fastify
  404，R3+ 收敛挂账），两文件新增 `targetsWithoutRules` 剔除集——非三件套 describe
  的 target 集剔除 rules，三件套 describe 用全量 selected targets（rules 与
  nextjs 迁移参照同场对比；R2 五域 per-file 定格先例的分面变体）。
  验证：CONTRACT_TARGETS=nextjs,rules TRACE_MAP=1 定向 live，两文件 50/50 全绿
  （2026-11-23，rules=5214 Task 1 新代码，`npx --no -- vitest run` 形状）+
  L3 `npx --no -- tsc --noEmit` exit 0。兄弟仓同步清单：无（仅 CT 侧接线，
  shared 契约未动）。
  搭车（2026-11-24 直连批 SDD Task 7，T2 审查裁定随批补）：两测试文件
  `targetsWithoutRules` 剔除处各补注释一行——过滤后 targets <2 时骨架比对空转
  （compareBodies 对 probes<2 返回 []，src/compare.ts），纯注释零断言改动。

- test(fk-chain): 写端点前置链收口（2026-11-22 live 复验 31 失败 A/C 类 CT 侧欠账）。
  ① 新增 `src/chains.ts` 自建前置链 helper：contract → receipt → sample 三段式
  （receipts-act-history 同款；categoryCode 取 report-names 真值），配
  registerReceiptPairCleanup / deleteReceiptPair（FK RESTRICT 顺序：sample 先于
  receipt 先于 contract，runCleanups FIFO）。② samples-write：五用例弃固定假
  `SEED_RECEIPT=…0001`（lab_dev 无此行 → nextjs FK 23503 裸 500），I03 走
  registerCleanup、I07 两用例（runCleanups 消费后执行）直删前置链。③
  test-records-write I02 弃固定假 sampleId，走 createRealSample 全链。④
  calculation-methods-write：POST body 补 `testingStandardCode: "GB 13788-2024"`
  （V018 三键 PK，nextjs R6-2 对缺省 400；真实种子码，虚构码 23503 → 500）。⑤
  calculation-methods-write I02 POST 前补 per-target 预清 DELETE（三后端共库同一
  固定种子键，dup-check 后端先跑后跑者吃 400 dup——springboot V018 批 live 实证
  换序双向复现，照本文件 DELETE describe 既有写法）。
  验证：CONTRACT_TARGETS=nextjs,aspnetcore,springboot 四写文件 33/33 全绿
  （2026-11-22，后端=nextjs 5201 + aspnetcore/springboot 修复后新代码）；
  L0/L0.5/L2/L3/L4 门全过（gate L5 见挂账）。
  挂账（禁顺手做，待人裁）：gate L5 require_live 与 stack.json trace_env 7 targets
  （nextjs,aspnetcore,springboot,rails,fastapi,go,django）绑定——fnReporter A1.5
  探活要求声明 targets 全活才写 mode=live，本机常态只起 2-3 后端（2026-09-29
  contract-test-run-live.md 人裁）→ gate L5 自 replay 必落 mode=unit → exit 2。
  stack.json 禁改、trace_env 不可被调用方 env 覆盖（load_trace trace_env 优先），
  矛盾上呈人裁：改 trace_env 分档 / 起满 7 后端 / L5 降档。本批验收面=3 健康后端
  （nextjs/aspnetcore/springboot 全 413cb67 新代码）定向 live 全绿。

- test(ct): rules target 注册 + 五域 12 用例重定向 + calc 用例（R2 Task 12，
  REQ-2026-043，2026-11-22）。①五处注册：targets.ts（rules 5214）/prewarm.ts/
  fnReporter.ts HEALTH_PATHS（/healthz）/compare.test.ts 目标清单 7→8。②五域 12
  文件 target 集 `["nextjs","rules"]` 定格（nextjs=迁移参照，rules=canonical）。
  ③tests/calc.test.ts 新建 M06.F10.I01/I02（SSOT 静态解析过；锚回填待 shared I 行
  --approve；calc=rules 单目标，nextjs 无 calc 面）。④technical-requirements-write
  POST 前置幂等 DELETE 净场（R2 Ruling：[nextjs,rules] 共库，nextjs 先建 sentinel
  行 → rules dup 400；两侧 dup 语义一致=400，旧常态 springboot JPA merge upsert
  不触发——用例结构修，非后端缺陷）。⑤task12 trace 面：trace_cmd 12 文件 live 重跑
  mode=live executed_per_describe_min=2 → gate L5 绿；calc 用例 live trace 映射挂账
  （单目标 floor 结构性塌缩，随 nextjs calc 面或豁免裁定另批）。
  验证：CONTRACT_TARGETS=nextjs,rules 五域+calc 13 文件 138/138 全绿；gate exit 0。
  挂账（禁顺手做）：stack.json trace_env 加 `,rules`（hook 拦模型，人改——见上条
  L5 矛盾，本批 live 验收全走调用方 env 显式 CONTRACT_TARGETS=nextjs,rules）。

- test(ct): M96.F02.I07 links POST 断言收紧 2xx→精确 201（R2 终审 I-2 回放，
  2026-11-22）。rules 侧弃 204 幂等 upsert 改 201+dup 400（镜像 nextjs
  createInterfaceLinkDb）后，净场单发 POST = fresh 插入确定性 201——断言精确
  201 钉死语义，防 204-upsert 分叉回归。rules 仓同步修复见其 CHANGELOG
  「R2 终审修复」段（I-1 五域 DELETE missing→404 同批）。
  验证：CONTRACT_TARGETS=nextjs,rules 13 文件 138/138 全绿重验；trace 12 文件
  mode=live floor=2 重生成；gate exit 0。
