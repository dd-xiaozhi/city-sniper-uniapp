# 城市狙击 · 后端架构

[返回仓库说明](../README.md)

## S02 抖音广告与按用户存档

**方案 1.0 · 2026-12-24 · 设计提案**　[需求与验收](specs/S02-douyin-progress.md) · [执行状态](status.md)。用户已确定游戏和后端并行推进、广告优先抖音。先确定架构，数据库、写接口和真实广告尚未启用。现有只读服务继续按下文 G1–G4 运行。

玩家可以直接离线玩。需要跨设备续关时再登录，同一账号的原版和 WebGL 各自保留进度。广告播放在宿主端完成。后端负责身份、进度、对局和可核验的权益。街景中的灯箱与商铺招牌是本地美术，独立于商业广告。

### 组件与数据流

```mermaid
flowchart LR
  Game["原版 / WebGL"] --> Local["本机存档<br/>访客或账号 × 入口"]
  Game --> Client["平台适配层<br/>首期抖音"]
  Client -->|登录、用户选择看广告| Host["抖音宿主"]
  Client -->|一次性登录凭证| Auth["Go · 身份与会话"]
  Auth -->|服务端换取身份| Platform["抖音开放平台"]
  Game -->|会话、入口、版本| Save["Go · 存档与对局"]
  Client -->|申请、查询本局权益| Grant["Go · 广告权益"]
  Platform -.->|如有可验证的完成凭证| Grant
  Auth --> DB[("事务数据库")]
  Save --> DB
  Grant --> DB
  classDef local fill:#11344d,stroke:#67c7fb,color:#f0faff
  classDef core fill:#123a35,stroke:#54d9b0,color:#e3fff9
  classDef host fill:#382c56,stroke:#c0a0ff,color:#faf5ff
  class Game,Client,Local local
  class Auth,Save,Grant,DB core
  class Host,Platform host
```

### 平台边界与接入前提

当前 [manifest](../frontend/manifest.json) 走 `mp-toutiao` 小程序构建，AppID 为空，[广告配置](../frontend/platform/config.js) 关闭。上线前核实实际应用是抖音小程序还是抖音小游戏、对应类目准入、广告权限、广告位及可用的奖励验证方式。项目现有构建不能证明可作为小游戏发布。

| 对接项 | 首期设计依据 |
|---|---|
| 登录 | 参考[小程序登录流程](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/tutorial/basic-ability/microapp-login)及[小程序 code2Session](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/server/basic-abilities/log-in/code-2-session)。若最终是小游戏，改用[小游戏 code2Session](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/server/log-in/code-2-session) 并核实对应构建链。不同应用的身份命名空间分开 |
| 广告 | 核对[小程序流量主接入](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/tutorial/open-capabilities/monetization/ad)、[小程序激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/open-interface/ads/rewarded-video)或[小游戏激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/ad/incentive-ads)。客户端完整观看事件仅供本局判断。当前没有核实本项目可用的服务端完成凭证，图中虚线按条件启用 |

在 [services.js](../frontend/platform/services.js) 保留宿主选择，[ads.js](../frontend/platform/ads.js) 负责加载、展示、关闭、错误、清理与频控。按平台核对广告实例生命周期和频率，尤其复核小程序激励视频单例与现有每次销毁逻辑。配置按环境、应用、入口及广告位区分。总开关、宿主能力或广告位缺一即关闭。以后接第二个平台时增加登录换码和广告适配，复用进度、结算及去重规则。

### 身份、离线与持久化

1. 访客继续使用现有 `city-sniper.v1` 和 `webgl.city-sniper.v1`。玩家主动开启云存档后，客户端取 `tt.login` 的一次性 code 发给 Go。Go 按部署配置换取平台身份，映射到内部用户并签发有期限、可撤销的会话。未经登录、取消或服务不可用时仍可本地游戏。登录失败不能把用户映射到 demo。
2. 每次请求从会话取用户，校验入口为 `classic` 或 `webgl`。缓存和离线待同步记录按账号与入口分区。退出、切号时撤销会话、停止旧请求回写，清空内存中的上一个账号数据。
   - 旧档没有账号标识。沿用 [loadProgress](../frontend/game/progress.js) 的旧关卡扩容规则，缺少 current 时取 unlocked。认领前展示本地与云端摘要，保留双方，禁止自动覆盖或叠加金币。
   - 玩家确认后生成稳定的迁移编号，服务端按来源、入口与编号记录归属。成功后把原档移入该账号的只读备份，访客使用新空档。其他账号不得再次认领。失败保留源档和原申请，查询结果后再决定重试。
3. 第一阶段先同步个人续关进度。允许保存本地解锁、最佳星级和续关位置的**个人备份**，注明来源未经对局验证。校验关卡范围、星级 0–3、数组长度及当前关不超过最高解锁。个人备份仅用于休闲续玩，不能作为可信胜局、付费权益或发奖依据。旧档和离线金币可保留为独立展示值，不能进入可信余额。切换时明确区分来源。
4. 选关或结算后先保存到本机，失败显示未保存。云端失败显示待同步，重连后按原操作号补交。`version` 表示存档格式，`revision` 表示并发修订号。旧修订返回 409 与最新摘要，按关取最高星、最高解锁。续玩位置冲突时让玩家选择，不以设备时间覆盖另一台设备。金币由已确认回执对账。第一阶段恢复到关卡开局，不恢复剩余秒数、未完广告或局内道具。

| 拟存数据 | 唯一约束与写入边界 |
|---|---|
| 用户身份、会话 | 平台、应用标识、平台用户标识唯一映射内部用户。会话仅保存令牌摘要、过期与撤销时间。登录密钥仅存服务端，客户端不接收 AppSecret 或 session_key |
| 个人存档、同步记录 | 用户和入口唯一一份当前存档，保存 version、revision、current、unlocked、best、备份来源与更新时间。操作号在用户和入口内唯一，保存请求摘要和回执，先查重再比较 revision。409 合并后用最新 revision 和新操作号提交 |
| 可信进度、对局与结算回执 | 可信解锁、星级和余额与个人备份分表，仅验证器可更新。服务端签发 roundId，绑定用户、入口、关卡下标、关卡版本与验证状态。可信结算以用户、入口、局号唯一，更新进度、金币和回执同事务提交 |
| 广告权益 | grantId 绑定用户、入口、局号、用途、广告位、到期时间与状态。可信事件按平台、应用、事件号唯一。续命每局唯一，探测按局号、用途和服务端确认的耗尽序号唯一。失败可重试同一权益，申请、确认和应用分别去重 |

### 拟议接口与样例

以下是新版本契约草案。现有 `GET /progress` 仍只查 demo，旧 `POST /settle` 与 `POST /ads/reward` 仍拒绝。新接口均使用 HTTPS，登录之外的客户端请求必须携带有效会话。存档、对局和权益写请求携带唯一操作号，重试复用原号。相同操作号不同内容返回 409。

| 路径 | 输入及输出 | 交付批次 |
|---|---|---|
| `POST /v1/sessions/douyin` | 提交 code，返回内部 accountId、会话令牌、过期时间。应用标识由服务端确定 | 身份与存档 |
| `DELETE /v1/session` | 撤销当前会话，客户端回到访客空间 | 身份与存档 |
| `GET /v1/me/saves/{mode}` | 返回该入口的存档及 revision。无档返回空档状态，避免误判需要覆盖 | 身份与存档 |
| `PUT /v1/me/saves/{mode}` | 写个人备份，以 baseRevision 做条件更新，旧档认领额外携带 migrationId。返回新 revision 与存档摘要。不得写可信余额和胜局 | 身份与存档 |
| `POST /v1/rounds` | 输入入口、关卡下标，返回 roundId、关卡版本和有效时间规则 | 对局 |
| `POST /v1/rounds/{roundId}/evidence` | 提交操作证据，返回待核验、拒绝或已核验回执。证据格式与验证器定稿前保持关闭 | 对局 |
| `POST /v1/rounds/{roundId}/ad-grants` | 用途为 scan 或 revive，探测附 depletionSeq。服务端校验局状态，返回 grantId、到期时间和允许的验证方式 | 广告 |
| `GET /v1/ad-grants/{grantId}` | 只查本人的申请状态与本局权益。平台回调入口等确认支持的凭证与验签协议后再定义 | 广告 |

第二关个人备份示例。下标从 0 起，第二关已解锁，第一关三星。请求 `PUT /v1/me/saves/classic`，首次保存使用 baseRevision 为 0。

```json
{"operationId":"save-17","baseRevision":0,"version":1,"current":1,"unlocked":1,"best":[3,0,0,0,0,0,0,0,0,0]}
```

成功响应示例。丢包后重复提交返回同一回执。

```json
{"operationId":"save-17","mode":"classic","revision":1,"current":1,"unlocked":1,"source":"personal"}
```

以第二关续命为例，玩家登录并进入可信对局后，客户端向 `POST /v1/rounds/r-17/ad-grants` 提交以下请求。服务端从局号读取账号、入口和已用续命次数，首次申请返回待核验状态。申请成功不能直接触发续命。

```json
{"operationId":"revive-17","purpose":"revive"}
```

```json
{"grantId":"g-17","status":"pending","verification":"platform","expiresAt":"2026-12-24T10:01:00Z"}
```

`GET /v1/ad-grants/g-17` 仅查询结果。服务端核验通过后原子记录该局已获得续命及新的时限，返回 `applied` 和该局总时限 360000 毫秒。客户端按 grantId 仅应用一次，重复拉取不重置剩余时间。

会话过期返回 401，客户端重新登录后只重试同账号请求。无权访问的局号或权益按不存在处理，参数非法返回 400，限流返回 429。网络超时或 5xx 保留待同步状态，有限次退避重试，不阻塞游戏。

### 抖音广告与结算

| 玩家操作 | 候选广告位 | 行为 |
|---|---|---|
| 探测耗尽，主动点视频补充 | 激励视频 scan | 完整观看后本局探测恢复到 1，同一次耗尽不能重复领 |
| 超时后主动选择续命 | 激励视频 revive | 同一局保留已命中目标，增加 60 秒，探测、情报、凝时恢复，暂停等玩家继续。每局一次 |
| 胜利后点下一关 | 插屏 | 可用且满足频控才展示，关闭、无填充或失败均继续换关，永不发奖 |

激励视频先告知奖励，再由玩家触发。暂停计时、车流和上弹，保留原状态。取消、失败、超时、重复点击、切号、换局或页面销毁都不得误发。展示后若未收到关闭事件，在宿主恢复前台时重查或退出等待，恢复操作并忽略已失效的回调。未开通时隐藏或禁用广告入口，正常重试与选关仍可用。

展示前确定唯一发放方式。访客和无可信凭证的场景只走本局临时模式，展示成功且完整观看才可应用，不能事后凭同一观看记录再领云端权益。选择可信模式后只按服务端回执应用，超时不得切换到本地补发。

若平台具备可信凭证，先登记申请，再独立验证来源、事件唯一性、玩家、广告位、局号、用途和有效期。状态按待验证、已确认、已应用流转，也可终止为取消、拒绝或过期。状态变更与权益写入在同一事务完成。重复通知返回已有结果，乱序或迟到事件不能转到新局。断网恢复查询原 grantId，不重复播放或补发。客户端自行上报的 `isEnded`、金币、星级、胜负都不能直接变成可信资产。缺少可信凭证时只允许本局临时效果，相关成绩按个人备份处理。

**续命边界**　当前 [Go 结算](../backend/service.go) 拒绝用时达到 300 秒的普通胜局。[客户端](../frontend/game/progress.js) 将续命前的时间计入评级。可信续命须关联同一局已应用的续命记录，才允许总有效时间从 300 秒起、严格小于 360 秒。暂停、后台和看广告等待不计入有效时间。无记录时上限仍为 300 秒，不能只靠客户端传入 revived 放行。现有七字段目录不足以验证移动、遮挡与命中，胜局验证接通前，保留内部可信结算入口，公开服务不发可信金币。

### 决策、交接与回退

| 设计决策（提案） | 取舍 |
|---|---|
| ADR-01 复用 Go 单体，按身份、存档、对局、广告划分代码 | 保留现有计分逻辑，跨表事务容易核对。拆分服务会增加部署和对账工作，等确有独立扩容需求再考虑 |
| ADR-02 优先评估 PostgreSQL | 需要持久化、唯一约束和事务。内存重启丢数据，SQLite 可做单机验证。共享数据库需安排迁移、备份、恢复演练和运维，尚未选定实例 |
| ADR-03 个人备份与可信奖励隔离 | 先支持换设备续玩，降低接入依赖。代价是旧档资产与云端奖励要区分显示，且需要单独验证对局 |

只收集平台身份映射与游戏必要数据，不要求手机号、头像、位置或通讯录。限制接口频率与请求大小，日志排除 code、令牌、会话密钥和原始平台标识。按操作号排查失败，监控换码失败、同步冲突、校验拒绝、重复发奖和回调延迟。发布前落实账号数据删除、保留期限、访问控制和恢复演练。

1. **先交身份与存档。** 后端先交迁移与回退、接口样例、错误码、隔离测试和可联调地址，前端并行准备访客与账号分区、离线状态。总控复核后前端再接对应接口。
2. **再接广告与对局。** 前端并行验证抖音宿主能力与广告位，后端准备权益去重和续命规则。真实广告测试单独使用测试身份、专用广告位和真机。只有可信完成和对局验证都成立，才计入持久奖励。
3. **按能力回退。** 广告和云同步分别配置开关。异常时停止新申请或同步，保留处理中记录、已确认回执、待同步进度和旧存档，回到离线玩法。恢复后按原账号、入口和操作号对账，过期局内权益作废。先验证新旧存档可读，再考虑移除旧字段。验收清单见[产品规格](specs/S02-douyin-progress.md)。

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
