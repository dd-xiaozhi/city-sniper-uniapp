# 城市狙击 · 后端迁移架构

[返回仓库说明](../README.md)

## 当前边界

| 位置 | 实际职责 | 迁移处理 |
|---|---|---|
| frontend/game、frontend/game3d、frontend/pages、frontend/platform | uni-app 客户端，两种渲染入口，共享关卡、计分、控制器。宿主负责输入、存储和广告 | 保持离线可玩，不依赖服务端在线 |
| [frontend/server.mjs](../frontend/server.mjs) | Node 回环静态预览，8080 源码、8081 编译后 H5 | 根目录运行 `node frontend/server.mjs`，预览已编译的 H5 时追加 `--h5` |
| backend/main.go、backend/levels.go、backend/service.go | Go HTTP 只读服务、可信结算、内存回执 | Node 对照版仅供 backend/tests 中的测试与回退 |
| frontend/tests/*.py | Python Playwright 浏览器测试 | 保留。当前项目内未发现 Python 业务服务 |
| output/douyin、frontend/unpackage | 本地测试副本和编译输出 | 不在生成文件内开发业务，不打包对话或进度文档 |

## 当前结构

```mermaid
flowchart TB
  User["竖屏玩家"] --> Client["uni-app · 2D 首页 / WebGL 试验场"]
  Client --> Local["本地进度 · 两个存档空间"]
  Client --> Ads["宿主与广告适配器 · 未配置禁用"]
  Catalog["frontend/game/levels.js · 关卡配置"] --> Client
  Catalog --> Export["构建时导出和一致性检查"]
  Export --> Levels["Go 关卡目录"]
  Test["本地调用者和契约测试"] --> HTTP["Go HTTP · 127.0.0.1:8091"]
  HTTP --> Levels
  HTTP --> Read["查询演示进度"]
  Trusted["仅内部可信胜局输入"] --> Score["校验与计分"]
  Levels --> Score
  Score --> Store["进度和回执 · 一次原子操作"]
  Read --> Store
  Store --> Memory["当前目标 · 单进程内存"]
  Store -.未来替换.-> DB["共享事务数据库 · 尚未部署"]
  classDef client fill:#12344b,stroke:#65caf0,color:#f4fbff
  classDef service fill:#173c37,stroke:#5ee0b1,color:#f1fff9
  classDef future fill:#403459,stroke:#ceadff,color:#fbf7ff
  class User,Client,Local,Ads,Catalog client
  class Export,Levels,Test,HTTP,Read,Trusted,Score,Store,Memory service
  class DB future
```

使用 Go 单进程与标准库。内存存储和结算位于同一文件。在仓库根目录运行 `node backend/scripts/export-levels.mjs`，从现有关卡导出只包含名称、时间、目标数和计分参数的 `backend/levels.json`，测试比较十关并检查过期数据。Go 运行时无需调用 Node。不得手工维护两份关卡表。

## G1 至 G4 兼容标准

| 请求 | 预期 |
|---|---|
| GET /health | 200，JSON `{"ok":true}` |
| GET /levels | 200，按关卡原序返回 index、name、seconds、count，序号从 0 开始，不泄露目标位置与奖励参数 |
| GET /progress | 200，demo 的 version、unlocked、coins、best。初始 version 为 1，最高解锁下标 0，金币 0，十关最佳星级全 0 |
| 其他 GET 路径 | 404，JSON `{"error":"not found"}`。校验带查询串和末尾斜杠时的兼容性 |
| 非 GET，含 HEAD、POST /settle、POST /ads/reward | 405、Allow 为 GET。不能写存档、结算或发奖。遵守 HEAD 的无响应体语义 |

JSON 使用 UTF-8，Cache-Control 为 no-store。旧实现精确匹配 req.url。测试应覆盖正确与错误请求，比较状态码、关键响应头和 JSON 语义。只在回环地址运行。现有客户端不调用演示 API，迁移不隐式增加云同步。

可信结算输入为玩家、局号、关卡下标、用时毫秒和射击次数。拒绝空标识、越界、未解锁、超时、负时间及射击次数少于目标数的胜局。数值边界对照 frontend/game/progress.js，每次通关一星，用时达标和命中率达标各加一星，金币为关卡基础值加每星 25。只更新最佳星和最高解锁，末关不越界。客户端声称的奖励无效。

在同一临界区检查玩家与局号、比较统计、更新进度、存储回执。同玩家同局同参数重试返回原回执，不再加金币。统计冲突拒绝。不同玩家互不影响。返回进度的 best 必须独立复制。测试覆盖并发重复请求和修改返回值后的数据隔离。

## 切换与将来扩容

Go 已接管 8091。[测试、启动及回退](../backend/README.md) 使用独立的本地入口。当前内存重启会丢失进度和幂等记录，不可据此承诺线上存档。

未来可水平扩展无状态 API 实例。共享数据库在同一事务内锁定玩家、更新进度和保存唯一的玩家与局号回执。关卡版本绑定对局，真实写入需身份和对局验证。广告奖励另需可信完成回执及事件去重。以上为设计，尚无生产数据库、负载均衡、容量数据或云部署。

## G1 对照样本

[可复跑契约](../backend/tests/contract.mjs) 从 frontend/game/levels.js 读取十关，覆盖 13 个 HTTP 请求及 50 个胜局。405 的 JSON 为 `{"error":"read only"}`，HEAD 只回响应头。可信输入为 player、roundId、index、elapsedMs、shots，回执去掉 player 并追加 stars、coins。首关 5 发，90000ms 为 2 星 100 币，90001ms 为 1 星 75 币。原 Node 实现漏减 elapsedMs，导致后者多一星，迁移前已按游戏规则修正。
