// lab 种子镜像 —— 契约测试用来构造带参路径，不向任何后端写入。
//
// **唯一真源**：lab-management-system-shared/seeds（DB 快照权威源，Phase 1 迁入；saas 家族同款）
// + lab-management-system-shared/sql/migrations/V015__smoke_seed_dict.sql（真后端共库 seed）。
//
// lab 与 saas 的差异：单租户、字典主键是业务 code（如 SP01）不是 UUID。
// tenantId 用 seed 快照的字面量 TENANT-001（真后端恒真链下 membership 信 saas，
// seed 快照字面量保留供构造带参路径）。
//
// **恒真链（2026-09-20 人裁，no-sso 降级已删）**：/api/auth/login 密码登录内部走
// saas 服务账号换 token/菜单快照；saas 不可达时降级空快照。三方比对会强制
// 登录响应 shape 不得分叉。
//
// 改 seed → 直接改 shared/seeds + shared 迁移，同仓同源；漏一处 = 后端分叉 = L5 假红。

export const SEED = {
  /** seed 用户 id；真后端 whoami 同款 USER-A。 */
  userId: "USER-A",
  /** seed tenants[0] + 真后端 /api/auth/me 租户列表一致。 */
  tenantId: "TENANT-001",
  tenants: {
    city: "TENANT-001",
    district: "TENANT-002",
    thirdParty: "TENANT-003",
  },
  /** seed 快照 inspection_specialties 共有的 code。
   *  smokeSpecialty（SP-SMK-001）字面量已删（2026-12-13 残留源收口，queue 件 3）：
   *  V015 smoke seed 已退役（shared f29abdb 删种子行，迁移文件移除），本镜像字面量
   *  成为灌源家族——消费方（如 aspnetcore Ef harness fixture）照抄该 code 灌库
   *  无 cleanup，残留三度打穿 react/angular gate 种子纯度断言。 */
  dictionary: {
    specialty: "SP01",
  },
} as const;

/** read 端点共用的固定路径参数。 */
export const READ_PARAMS = {
  tenantId: SEED.tenantId,
} as const;
