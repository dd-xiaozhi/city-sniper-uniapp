# R02 本机备份、内部结算与旧版只读契约

基线 `928ad0d` · [执行回归和启动服务](../backend/README.md) · [旧版预览](../frontend/README.md) · [架构及 S02 草案](architecture.md)

旧版两个入口从本机加载关卡和存档，可以在 Go 进程关闭时游玩。Go 演示用于核对关卡元数据和普通胜局计分。Cocos 迁移须保持离线可玩、两模式独立存档，保留旧版回退路径。S02 提出的登录、跨设备备份、可信对局验证和广告权益均未启用。

## R01 兼容与分层

[Gin 路由](../backend/http.go) 处理请求、权限和错误响应，关闭尾斜杠重定向、代理信任与调试日志。[服务层](../backend/service.go) 校验备份、生成本机身份并计算普通胜局奖励。[GORM 存储层](../backend/store.go) 使用 modernc.org/sqlite，关闭 SQL 日志，事务失败返回通用错误，不把 SQL、令牌或堆栈写入响应。

使用 [Go 启动脚本](../backend/go-local.ps1) 时，R02 继续打开 `output/r01/backend/data/city-sniper.sqlite`。仅补建不存在的表，沿用 R01 的四张表、联合主键、令牌摘要和 JSON 二进制列，无需重新创建玩家。升级或回退前停服备份 data 目录。测试使用临时库，不覆盖实际存档。

## 关卡来源与比较

[旧版关卡](../frontend/game/levels.js) 按数组顺序生成十关。执行[导出脚本](../backend/scripts/export-levels.mjs) 时，以数组下标为 `index`、`targets.length` 为 `count`，连同 `name`、`seconds`、`par`、`accuracy`、`reward` 写入 [levels.json](../backend/levels.json)。[Go 加载器](../backend/levels.go) 编译时内嵌该文件，启动时解析。更改 JSON 后须重新编译才会生效。

每关 300 秒，共 102 个目标。时间加星阈值 `par` 以秒计，`reward` 是基础金币。表中命中率按百分比显示，比较时直接使用 JSON 数值，不先取整。最后一列是全目标命中后仍能获得命中率星的最多射击数。

| index | name | count | par | accuracy | reward | 最多发数 |
|---:|---|---:|---:|---:|---:|---:|
| 0 | 晴湾街区 | 3 | 90 | 65% | 50 | 4 |
| 1 | 灯下踪影 | 7 | 107 | 67% | 80 | 10 |
| 2 | 港湾巡猎 | 8 | 119 | 69% | 100 | 11 |
| 3 | 暮色追踪 | 9 | 131 | 71% | 125 | 12 |
| 4 | 犬群穿行 | 10 | 143 | 73% | 150 | 13 |
| 5 | 港口迷踪 | 11 | 155 | 75% | 170 | 14 |
| 6 | 午夜巡逻 | 12 | 167 | 77% | 190 | 15 |
| 7 | 斑影街巷 | 13 | 179 | 79% | 210 | 16 |
| 8 | 码头警报 | 14 | 191 | 81% | 230 | 17 |
| 9 | 终夜守望 | 15 | 203 | 83% | 260 | 18 |

[后端回归](../backend/tests/backend.test.mjs) 分别检查固定基线、旧版源数据与导出结果。迁移时按下标核对七字段。目标 ID、物种、位置、姿态、遮挡、巡逻和车流未导出，仍需用旧版关卡及双入口游戏测试核对。仅比较公开 HTTP 响应无法验证计分参数或场景。

## HTTP 行为

[Go 入口](../backend/main.go) 仅监听 `127.0.0.1:8091`，按原始请求 URI 精确匹配。下表覆盖[共享契约](../backend/tests/contract.mjs) 的 13 项请求。每项均检查 `Content-Type: application/json; charset=utf-8` 和 `Cache-Control: no-store`，仅 405 带 `Allow: GET`。

| 请求 | 状态 | 响应 |
|---|---:|---|
| `GET /health` | 200 | `{"ok":true}` |
| `GET /levels` | 200 | 十项数组，依次仅公开 index、name、seconds、count。第二项为 `{"index":1,"name":"灯下踪影","seconds":300,"count":7}` |
| `GET /progress` | 200 | 固定读取 demo，初值见下方 |
| GET 访问 `/missing`、`/levels/`、`/health?x=1`、`/progress?q=1`、`/%68ealth` | 404 | `{"error":"not found"}` |
| POST 访问 `/progress`、`/ads/reward`、`/settle`，或 `PUT /levels` | 405 | `{"error":"read only"}` |
| `HEAD /health` | 405 | 无响应体 |

```json
{"version":1,"unlocked":0,"coins":0,"best":[0,0,0,0,0,0,0,0,0,0]}
```

旧路径保持只读，非 GET 请求优先返回 405。新增的本机备份独立存储，不能改变 demo 进度、提交胜局或领取奖励。

## 本机备份

仅对回环来源、Host 为 `127.0.0.1`（可带端口）、无 Origin 的本机请求提供下列路径。使用[PowerShell 示例](../backend/README.md#手动备份与读取)。不配置公网转发。无需平台注册，客户端仍以自己的离线存档为准。

| 方法与路径 | 输入 | 成功结果 |
|---|---|---|
| `POST /local/players` | 空请求体 | 201，返回随机 playerId 和 token，各为 32、64 位十六进制字符串 |
| `PUT /local/backups/{mode}` | Bearer 令牌，完整 v1 JSON | 204，无正文，原子覆盖同一玩家同一模式的快照 |
| `GET /local/backups/{mode}` | Bearer 令牌 | 200，返回对应快照。尚未保存时返回 404 |

两种模式为 `classic` 和 `webgl`。M01 小游戏只使用三维，H5 保留两个模式。备份路由从 `Authorization: Bearer <token>` 确定玩家，不接受客户端指定玩家。令牌仅在创建时返回，库中只存令牌的 SHA-256 摘要。持有令牌即可读写该玩家备份，丢失后没有找回接口。

PUT 要求 `application/json`，最多 4096 字节。必填整数 version 固定为 1，unlocked 为 0–9，coins 为 0 至 2^53−1。best 必须有十个 0–3 的整数，锁定关为 0。可选整数 current 在 0 至 unlocked 之间。不接受重复键、未知字段、null 或尾随 JSON。格式或模式错误返回 400，令牌无效 401，来源受限 403，媒体类型错误 415，存储错误 500。备份中的金币、星级和解锁值均未经核验，不能用于结算。

## 普通胜局与重试

[Go 内部结算](../backend/service.go) 的 `settleVerifiedWin(player, win)` 假定调用方已确认胜局。它只校验身份字符串、解锁范围和统计边界，不重放射击，不验证实际命中。以下是进程内样例，不能向 HTTP 提交。

- `player` 与 `roundId` 去除首尾空白后须非空。整数 `index` 必须存在且已解锁。整数 `elapsedMs` 满足 `0 <= elapsedMs < seconds * 1000`，整数 `shots` 满足 `count <= shots <= 2^53 - 1`。
- 胜局得一星，`elapsedMs <= par * 1000`、`count / shots >= accuracy` 各加一星。单局金币为 `reward + 25 * stars`。爆头无额外分。回执包含 roundId、index、elapsedMs、shots、stars、coins，最后一项为本局所得。
- 同一玩家同一局号，合法且相同的统计返回原回执，合法但统计不同则冲突。不同玩家可独立使用同一局号。新局重玩可再得金币，最佳星只升不降，最高解锁取原值与下一关的较大值，上限为 9。
- [SQLite 存储](../backend/store.go) 在立即写事务中读取进度、检查局号、更新 progress 并插入 receipts。玩家和局号组成回执主键，任一写入失败整笔回滚。关闭后重开同一数据库可恢复进度和原回执。local_players 和 backups 单独保存本机身份与个人快照，不参与计分。[Node 对照版](../backend/tests/node-service.mjs) 仅在内存中运行。

| 首关普通胜局 | 发数 | 结果 |
|---|---:|---|
| 90000 毫秒 | 4 | 3 星，125 币 |
| 90000 毫秒 | 5 | 2 星，100 币 |
| 90001 毫秒 | 5 | 1 星，75 币 |
| 300000 毫秒 | 5 | 超时，拒绝结算 |

[共享胜局样本](../backend/tests/contract.mjs) 每关覆盖时间和发数阈值两侧的四种组合，另加 299999 毫秒的胜局。50 局按顺序各结算一次后，共 10075 币、十关最佳均三星。[Go 测试](../backend/service_test.go) 还检查重复提交、参数冲突、100 次并发重试与玩家隔离。[HTTP 测试](../backend/main_test.go) 用临时回环服务执行同一套 Node 请求。

## 旧版存档与回退

[浏览器宿主](../frontend/platform/web.js) 用 localStorage，[小程序宿主](../frontend/platform/mini.js) 用宿主同步存储。原版键为 `city-sniper.v1`，WebGL 键为 `webgl.city-sniper.v1`。浏览器换端口即换源，源码预览与编译预览不会自动共享存档。旧键没有账号维度。

- [读写规则](../frontend/game/progress.js) 使用 `version: 1`、最高解锁下标 `unlocked`、累计金币 `coins`、各关最佳星数组 `best` 和可选的续玩下标 `current`。重玩旧关可保存低于最高解锁的当前位置。等于最高解锁时省略 current，非法 current 被丢弃。[控制器](../frontend/game/controller.js) 按 `current ?? unlocked` 从关卡开局恢复。
- 合法短档保留原值并以零补齐最佳星。旧关全部有星时再开放下一关。损坏、格式不兼容或读取异常回到初始状态。写失败仍可玩，选关提示未保存，胜局标记 `unsaved`。
- 通关时每局只结算一次，记住下一关，末关通关默认记住第十关。主动点击末关的下一关会回到首关，最高解锁不变。存档不含剩余时间、目标状态或道具。
- [旧版局内规则](../frontend/game/model.js) 开镜且不在 1200 毫秒上弹期时才实际开火，空枪也计入发数。暂停和后台冻结倒计时。模拟激励续命每局至多一次，保留命中并给 60 秒，评级按 360 秒减剩余时间计算。Go 普通胜局始终拒绝达到 300 秒的输入，没有续命字段。[真实广告配置](../frontend/platform/config.js) 关闭。

Cocos 两个模式应各用独立于上述旧键的存储空间。回退时在原宿主、原地址启动旧版，使用原档，不回写新档。S03 不做账号迁移或云同步。

## 隔离复核导出

从仓库根目录执行以下 PowerShell 命令。只在新建副本内运行会覆盖 JSON 的导出脚本。基线文件使用 UTF-8、两空格缩进和末尾 LF，SHA-256 为 `77697EC0B50EBC3E7D28C4123A1F6EC2023C9523A7FAEE59BBB569FD58AF3C60`。

```powershell
$dir = New-Item -ItemType Directory -Path "output/s03/backend/export-$(Get-Date -Format yyyyMMdd-HHmmss-fff)" -ErrorAction Stop
git archive --format=tar --output="$dir/source.tar" 928ad0d backend frontend/game
if ($LASTEXITCODE) { throw 'git archive' }
Push-Location -LiteralPath $dir.FullName
try {
  tar -xf source.tar
  if ($LASTEXITCODE) { throw 'tar' }
  $before = (Get-FileHash backend/levels.json -ErrorAction Stop).Hash
  node backend/scripts/export-levels.mjs
  if ($LASTEXITCODE) { throw 'export' }
  $after = (Get-FileHash backend/levels.json -ErrorAction Stop).Hash
  $before, $after
  if ($before -ne $after) { throw 'levels.json changed' }
} finally { Pop-Location }
```

出现差异时保留副本，对照基线检查字段、顺序和换行。不要用重新导出的值覆盖测试期望。
