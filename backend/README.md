# Go 本机服务与 SQLite 备份

R02 使用 Gin 和 GORM，保留 `928ad0d` 的三个只读接口和 R01 的本机备份。游戏仍可离线运行，不会自动同步。[后端契约](../docs/backend-contract.md) 列出十关参数、计分和备份边界。

## 准备与验证

从仓库根目录运行 PowerShell。使用 Go 1.23，GORM 的 SQLite 方言显式选择纯 Go 驱动 modernc.org/sqlite，无需 cgo。首次使用先执行第一条命令，通过 Go 官方代理和校验服务下载依赖。[go-local.ps1](go-local.ps1) 将工作目录切到 backend，缓存和临时文件放在 `output/r02/backend/`。其他命令关闭模块代理。

```powershell
powershell -File backend/go-local.ps1 mod download
node --test backend/tests/*.test.mjs
powershell -File backend/go-local.ps1 test -count=1 ./...
powershell -File backend/go-local.ps1 vet ./...
```

本轮使用 Node.js 24.9.0 和 Go 1.23.3。Go 测试也会启动 Node 读取[契约样本](tests/contract.mjs)，使用临时回环端口和临时数据库。具备 cgo 和 C 编译器时可另跑 `powershell -File backend/go-local.ps1 test -race -count=1 ./...`。

常规回归只读[关卡数据](levels.json)。[导出脚本](scripts/export-levels.mjs) 会覆盖该文件，复核导出请用[隔离副本](../docs/backend-contract.md#隔离复核导出)。Go 在编译时内嵌数据，运行时无需 Node。

## 启动本机服务

确认 8091 空闲后在前台运行，按 Ctrl+C 停止自己启动的进程。服务只监听 `127.0.0.1:8091`。**数据库仍为 `output/r01/backend/data/city-sniper.sqlite`**。升级前先停服并另存整个 data 目录，重启时沿用旧库及原令牌。不要把该目录当成编译缓存清理。

```powershell
powershell -File backend/go-local.ps1 run .
```

| GET 接口 | 用途 |
| --- | --- |
| `/health` | 进程存活 |
| `/levels` | 关卡序号（从 0 开始）、名称、秒数和目标总数 |
| `/progress` | 固定演示玩家 demo 的初始进度 |

服务运行后，在仓库根目录另开终端，可对实际进程执行 13 项检查。成功时退出码为 0。

```powershell
node --input-type=module -e "import {checkHTTP} from './backend/tests/contract.mjs'; await checkHTTP('http://127.0.0.1:8091')"
```

## 手动备份与读取

在另一个 PowerShell 窗口执行。首次创建时妥善保管返回的 token，后续使用原 token，重复创建会得到另一名玩家。不要把令牌写入仓库、URL 或日志。示例写入该新玩家的三维存档。

```powershell
$base = 'http://127.0.0.1:8091/local'
$player = Invoke-RestMethod -Method Post -Uri "$base/players"
$headers = @{ Authorization = "Bearer $($player.token)" }
$save = '{"version":1,"unlocked":1,"current":0,"coins":125,"best":[3,0,0,0,0,0,0,0,0,0]}'
Invoke-RestMethod -Method Put -Uri "$base/backups/webgl" -Headers $headers -ContentType 'application/json' -Body $save
Invoke-RestMethod -Method Get -Uri "$base/backups/webgl" -Headers $headers
```

PUT 覆盖该玩家该模式的上一次备份。读取只返回 JSON，不改写游戏设备的存档。备份不能发奖或解锁服务端关卡。详见[本机备份契约](../docs/backend-contract.md#本机备份)。

## 本地回退

按 Ctrl+C 停止前台 Go 服务，确认 8091 空闲后，从仓库根目录启动 [Node 对照版](tests/node-api.mjs)。它提供相同的只读接口，进度与 Go 进程互不共享。

```powershell
node --input-type=module -e "import {createApi} from './backend/tests/node-api.mjs';createApi().listen(8091,'127.0.0.1')"
```

复用上面的 13 项检查。Node 对照版只支持旧接口，进程结束即清空内存，不访问 SQLite。按 Ctrl+C 停止 Node，按原命令重启 Go 即可读取原数据库。

[S02 架构](../docs/architecture.md) 和[产品规格](../docs/specs/S02-douyin-progress.md) 仍为草案。当前没有登录、云存档、公开结算或广告发奖接口。
