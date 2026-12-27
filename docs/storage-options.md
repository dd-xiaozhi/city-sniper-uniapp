# R01 · 游戏存档数据库选型

2026-12-24 核对 · [需求 1.5](../openspec/changes/refresh-game-and-services/tasks.md) · [服务边界](../openspec/changes/refresh-game-and-services/specs/game-refresh/spec.md)

**本轮选本机 SQLite。** `928ad0d` 的 Go 进度和结算回执只在内存中，进程退出即丢失。R01 工作区的 [Go 入口](../backend/main.go)使用本机数据库文件，[存储层](../backend/store.go)按玩家与局号去重，在同一事务保存进度和回执。保留客户端离线存档。本轮不注册、不创建云资源、不开启付费或自动续费。

## 免费条件与限制

下表的长期免费指目前没有固定试用截止日，额度和政策仍可能调整。容量按数据库计算，不把文件存储算入。

| 方案 | 期限与容量 | 休眠、请求与适用条件 |
|---|---|---|
| 本机 SQLite | [公共领域](https://sqlite.org/copyright.html)，无云服务费。按默认 4 KiB 页和 3.45.0 起的默认页数上限，[理论约 17.5 TB](https://sqlite.org/limits.html)，实际受磁盘、文件系统和配置限制 | 无平台休眠或请求配额。[单库同时只有一个写入者](https://sqlite.org/whentouse.html)，适合单机低并发。自行备份，磁盘和主机仍有成本 |
| Supabase Free | [长期免费层](https://supabase.com/pricing)，最多 2 个活跃免费项目，每项目数据库 500 MB，列明不限 API 请求次数，另有 5 GB 出站流量额度 | [连续 7 天活跃度低可能暂停](https://supabase.com/docs/guides/platform/free-project-pausing)。适合可容忍暂停的 PostgreSQL 原型，不能据此保证持续在线 |
| Cloudflare D1 Free | [长期免费层](https://developers.cloudflare.com/d1/platform/limits/)，每账号最多 10 库、合计 5 GB，单库 500 MB | [每日读 500 万行、写 10 万行](https://developers.cloudflare.com/d1/platform/pricing/)，UTC 零点重置。扫描和索引写入计量，日额度耗尽后查询报错。所引页面未列闲置暂停周期。适合读多写少，需适配远程访问及事务 |
| 腾讯云 CloudBase 文档型数据库（国内候选） | [限时免费体验，上海地域](https://cloud.tencent.com/document/product/876/140498)。每账号凭兑换码可建 1 个体验环境，每月共享 3000 点。容量 40 点/GB/天，调用 200 点/万次 | 例如 1 GB 存 30 天扣 1200 点，余下若只用于数据库调用约够 9 万次。到期前一个月可按当期条件手动续期，每次 6 个月，不自动续。微信体验版不适用该续期规则。到期未续有停服和数据销毁风险，适合短期联调 |

## 何时扩展

- 需要跨设备恢复、多个 Go 实例共享数据，或单机写锁等待、磁盘和备份恢复已不能满足需求时再评估迁移。国内双端先评估 CloudBase 的地域、额度与文档事务改造成本。需要关系型事务时评估 PostgreSQL。接入前按账号和地域复核条款，未经确认不升级付费。
- [M01](../openspec/changes/use-3d-only-in-minigames/specs/minigame-3d/spec.md) 下微信、抖音只用三维档，保留原二维档，H5 两种模式分档。云端先落实平台身份映射、HTTPS 服务域名和双端真机连通性。客户端只调受控后端，不携带数据库密钥。没有可信登录和胜局验证时，不开放公网写档或发奖。
- 切换前停写并备份，用副本验证重启恢复、跨玩家与模式隔离、同局重试不重复发奖和冲突拒绝。核对进度及回执后再切换，失败时保留原库并回退。以上云方案仅查阅公开文档，未实测实例。
