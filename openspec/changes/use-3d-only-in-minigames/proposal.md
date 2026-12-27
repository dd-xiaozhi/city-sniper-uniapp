## Why

当前微信与抖音端每次启动先进入原版，切到三维后仍可切回。用户要求两端始终使用 3D，取消 2D 切换。

## What Changes

- 两个小游戏仅启动 WebGL 三维玩法，移除切换按钮和操作路径。无法创建三维场景时提示用户。
- 保留 H5 双模式、关卡、声音、计分及独立存档。保留旧数据。

## Capabilities

### New Capabilities

- `minigame-3d` 规定微信和抖音小游戏的启动、暂停菜单与存档行为。

## Impact

以 `928ad0d` 和 [S03](../migrate-cocos/tasks.md) 交付工程为输入，覆盖当时的小游戏双模式要求。[P01](../enable-platform-preview/tasks.md) 的试玩副本只作历史对照。影响 Cocos 入口、界面、测试、说明及双端构建。
