## Why

双端 3D 改动进行中，新增需求覆盖主页、十关场景、隐蔽目标、广告与存档。既有试玩缺少统一入口，后期街区重复，后端进程退出即丢失数据。

## What Changes

- 三端增加视频主页。微信、抖音仅进入 3D，H5 可选模式。荣誉和武器库暂未开放。
- 改善伪装、空间分布、平滑模型和十种场景，保留关卡 ID、计分和进度。
- 使用轻量 Go 框架与本机 SQLite，调研云端免费方案。接入两端广告接口，保留离线体验。

## Capabilities

### New Capabilities

- `game-refresh` 三端主页、三维玩法与平台服务。

## Impact

基于 [M01](../use-3d-only-in-minigames/tasks.md) 和现有 [Go 契约](../../../docs/backend-contract.md)。只改 Cocos 与后端及对应说明和测试。无需注册、发布或付费。
