# 本机后端验证

以下 PowerShell 命令均从仓库根目录执行。需本机安装 Node.js 和 Go 1.23 或更高版本。后端仅使用 Go 标准库。[go-local.ps1](go-local.ps1) 在子进程中切换到 backend，禁用自动下载，将缓存和临时文件放在根目录的 output 下。

```powershell
node --test backend/tests/backend.test.mjs
powershell -File backend/go-local.ps1 test -count=1 ./...
powershell -File backend/go-local.ps1 vet ./...
powershell -File backend/go-local.ps1 test -race -count=1 ./...
```

Go 和 Node 测试共用 [契约样本](tests/contract.mjs)，HTTP 检查使用临时回环端口。R2 本机验证时 cgo 未启用，无法运行依赖 cgo 的 `-race` 检查。

Node 测试会逐字段核对 [关卡数据](levels.json)。仅在修改 [前端关卡配置](../frontend/game/levels.js) 后执行 `node backend/scripts/export-levels.mjs`，再测试并重新构建或启动 Go。Go 在编译时内嵌数据，运行时无需 Node。

## 启动只读服务

确认 8091 空闲后在前台运行，按 Ctrl+C 停止。前端静态预览和本地存档独立运行。详见[架构与契约](../docs/architecture.md)。

```powershell
powershell -File backend/go-local.ps1 run .
```

| GET 接口 | 用途 |
| --- | --- |
| http://127.0.0.1:8091/health | 进程存活 |
| http://127.0.0.1:8091/levels | 关卡序号（从 0 开始）、名称、秒数和目标总数 |
| http://127.0.0.1:8091/progress | 固定演示玩家 demo 的进度，启动时为空 |

HTTP 只读，无登录、写入、对局验证或广告奖励接口。测试在进程内调用 `settleVerifiedWin`，仅用于验证可信对局结束后的处理。它检查解锁状态和基础统计，按游戏规则计算金币与星级，输入没有奖励字段。同一玩家同一局号的重复请求返回原回执，统计不同则拒绝。进程退出后进度与回执消失。不能将此函数直接暴露给客户端。

## 本地回退

按 Ctrl+C 停止前台 Go 服务，确认 8091 空闲后，从仓库根目录启动 [Node 对照版](tests/node-api.mjs)。它提供相同的只读接口，进度与 Go 进程互不共享。

```powershell
node --input-type=module -e "import {createApi} from './backend/tests/node-api.mjs';createApi().listen(8091,'127.0.0.1')"
```

访问 <http://127.0.0.1:8091/health> 应返回 `{"ok":true}`。按 Ctrl+C 停止 Node 后，重新执行上面的 Go 启动命令即可切回。

## 生产设计，尚未实现

- 多实例共用外部数据库，API 层无状态。用玩家与局号联合唯一约束去重，在同一事务中锁定玩家进度、更新余额和最佳星级、记录回执。重试读取原回执。内存 Map 不提供跨进程一致性。
- 服务端鉴别玩家、签发局号并绑定关卡版本，验证操作和计时后才进入结算。客户端不得指定身份、胜负或奖励。部署前另需传输加密、限流、审计和备份恢复验证。
- 若以后接入广告奖励，需核验广告平台的可信完成凭证及玩家绑定，按平台事件号去重。缺少配置、凭证无效或未完整播放时不发奖励。当前后端不发任何广告奖励。
