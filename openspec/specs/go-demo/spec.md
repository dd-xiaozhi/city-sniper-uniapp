# Go 只读演示与内部结算

## Purpose

描述 `928ad0d` 的[回环 HTTP 服务](../../../backend/main.go)与[内存结算](../../../backend/service.go)。游戏离线运行，不依赖该进程。可复跑样本见[共享契约](../../../backend/tests/contract.mjs)。

## Requirements

### Requirement: 目录来源和公开字段

Go SHALL 在编译时内嵌 [levels.json](../../../backend/levels.json)。[导出脚本](../../../backend/scripts/export-levels.mjs)从旧版关卡按序导出 index、name、seconds、count、par、accuracy、reward 七个字段。核对[十关基线](../gameplay/spec.md)时以原始数值为准。

#### Scenario: 查询十关
- **WHEN** 请求 `GET /levels`
- **THEN** 返回 200 和十项数组。每项只含 index、name、seconds、count，第二项为 `{"index":1,"name":"灯下踪影","seconds":300,"count":7}`。不公开评分阈值、基础金币、目标位置或车流。

### Requirement: 仅允许三个精确的 GET 请求

服务 SHALL 只监听 `127.0.0.1:8091`，按原始请求 URI 精确匹配。响应使用 `application/json; charset=utf-8` 和 `Cache-Control: no-store`。

#### Scenario: 健康与演示进度
- **WHEN** 新进程收到 `GET /health` 或 `GET /progress`
- **THEN** 前者返回 200 与 `{"ok":true}`，后者返回 200 和固定 demo 的 version 1、unlocked 0、coins 0、best 十项全 0。没有账号参数或客户端写入口。浏览器通关不改变 demo。

#### Scenario: 非精确路径与写入
- **WHEN** GET 访问 `/missing`、`/levels/`、`/health?x=1`、`/progress?q=1` 或 `/%68ealth`
- **THEN** 返回 404 与 `{"error":"not found"}`。任何非 GET 方法优先返回 405，带 `Allow: GET` 和 `{"error":"read only"}`，HEAD 不返回正文。覆盖 POST 进度、结算、广告发奖以及 PUT 关卡请求。

### Requirement: 内部可信普通胜局

进程内的 settleVerifiedWin SHALL 仅接受可信调用方提供的 player、roundId、index、elapsedMs、shots。它检查统计边界，不能验证玩家是否真的命中。不得直接暴露为 HTTP 写接口。

#### Scenario: 非法或未解锁输入
- **WHEN** 玩家或局号去掉首尾空白后为空，关卡不存在，用时为负或达到 300000 毫秒，枪数少于目标数或超过 2^53−1
- **THEN** 拒绝无效输入。合法统计但关卡未解锁时拒绝越级。拒绝均不变更进度。客户端额外 60 秒续命不改变此上限。

#### Scenario: 结算、隔离与重试
- **WHEN** 同一玩家同一局号提交已解锁关卡的合法胜局
- **THEN** 按目标数除以 shots 和 elapsedMs 对照[星币规则](../local-progress/spec.md)，同一临界区更新最高解锁、最佳星级和金币并保存含原统计、stars、coins 的回执。相同参数并发重试返回原回执，合法但不同的统计发生冲突，不重复加币。
- **AND** 不同玩家可复用局号。修改返回的 best 不影响内部状态。进程重启后进度和回执均丢失。
