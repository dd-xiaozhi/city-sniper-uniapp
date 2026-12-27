## Why

当前 uni-app 产物是小程序，不能作为独立小游戏包交付。玩家需要在微信、抖音与 H5 体验同一套十关游戏，开发者需要能够复现和比较旧行为。

## What Changes

- 新增独立 Cocos Creator 3.8.8 工程，使用 TypeScript 接入场景、触控、声音、存储和生命周期。保留十关及两种视图。
- 旧版 frontend 保持可运行，继续作为回归基线。Go 目录和计分契约保持兼容。
- 新增三端构建、分包检查和回归记录，使用 OpenSpec 区分现行能力、迁移进度和 S02 草案。

## Capabilities

### New Capabilities

- `cocos-game`：单工程双模式、跨端运行和回归验收。

### Modified Capabilities

无。沿用已交付的 S01 行为与后端 demo 协议。

## Impact

基线为 928ad0d。新增 creator/、测试、文档和构建配置。旧版及其存档不覆盖。正式登录、广告开通、数据迁移和平台发布不在本次变更内。
