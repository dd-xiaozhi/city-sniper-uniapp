# R04 无工具通关与十关本地回归

**[R01 首页](../../openspec/changes/refresh-game-and-services/specs/game-refresh/spec.md) 与 [M01 模式约束](../../openspec/changes/use-3d-only-in-minigames/specs/minigame-3d/spec.md)**　下文双向切换和两份存档的操作针对 H5。微信、抖音小游戏从首页点击开始后进入三维，重进、选关、重试和前后台恢复仍为三维。两端分别验证[宿主行为](../qa/mini-host.test.mjs)与[新包画面](../../docs/cocos-migration.md#分平台验收与回退)。模拟 WebGL 初始化失败时应有含“三维”的可见提示，不回退到二维。小游戏仅使用 `creator.webgl.city-sniper.v1`，检查存储调用，确认原 2D 档未被读取、写入、删除或合并。

从仓库根目录运行。使用 Node 24、Python 3.13、Playwright、Pillow 和本机 Chrome。下列回放输出在 `output/r04/checks/`，保留 R01、R02 证据与 `output/s03/qa/` 旧版基线。无需账号、编辑器或平台服务，不上传。

## 规则与旧版回退

```powershell
node creator/tests/reference.mjs creator/assets/scripts
node --test creator/tests/scene.test.mjs
python -B -X utf8 creator/tests/h5.py --legacy
```

- 优先读取冻结的 `output/s03/qa/reference.json`。缺少时先运行 `node creator/tests/reference.mjs`，校验旧版和 backend/levels.json 与 928ad0d 一致后生成本轮目录内的旧版参考。候选命令生成 `candidate.json`，允许更新物种、坐标和命中提示，仍逐项核对关卡目录、目标 ID 顺序、剩余数、胜局、星币、解锁、读档和末关重玩。两模式分别验证头身和逐枪命中，通关后五项工具额度应保持初始值。
- [场景测试](scene.test.mjs) 对 0、1、2 三个变体分别检查十关 102 个目标、巡逻、曲面和间距，另查重开藏点、鸟、猫、松鼠及 T2-1 迁出灯箱。三维通过 `targetPoint` 和实际部件中心瞄准，按最短偏航差拖动。候选对照通过与场景测试通过分别记录。
- 第二关固定变体 0。车流种子 20261223，每 25 ms 采样 60 秒。核对车辆轨迹、6300 ms 视线、7250 ms 挡枪、1199 ms 闭锁及 1200 ms 后原位命中 T2-1。遮挡窗口按当前模型实测，命中提示读取候选的 `flow.clearNotice`。
- [pause.test.mjs](pause.test.mjs) 使用迁移版控制器和模拟画布。H5 传入 `switchMode` 时，验证选关与双向切换各自的点击分区。小游戏调用 `mount` 不传 `switchMode` 时，应隐藏切换按钮，底行整行用于选关，点击原切换区也进入选关。继续和重试应可用。此项不验证引擎画面。
- `h5.py --legacy` 仍直接进入旧版两个入口，保留旧坐标和免费工具预期，生成 R03 的 `replay/` 截图和报告。脚本使用独立临时浏览器和回环端口，退出即关闭。

## 真实 H5 构建

构建方完成 web-mobile 后，用对应源码生成候选数据再回放。不要使用 import-check、编辑器预览或旧版产物代替。

```powershell
python -B -X utf8 creator/tests/h5.py --build creator/build/web-mobile
```

400×800 视口。h5.py 验证荣誉、武器库均提示“暂未开放”。H5 默认原版，每次进入和重载时从首页选择原版 (154,602) 或三维 (246,602)，再点开始 (200,680)。暂停点 (40,27)，选关点 (138,566)，模式切换点 (278,566)。通过触控事件操作引擎，检查 creator.canvas.city-sniper.v1 和 creator.webgl.city-sniper.v1 两份本地档及隔离上下文中的旧档哨兵。

[R03 工具规则](../../openspec/changes/deepen-hunts-and-gate-tools/specs/hunt-progression/spec.md) 在第二关有巡逻目标时验证。两模式都检查情报、探测和凝时。三维另检查热成像和打开诱饵菜单后选择肉块。各项必须单独提示“未配置激励广告，无法补充”，提示消失后额度保持不变。报告中的 `deniedTools` 记录各次检查。超时拒绝续命后仍能免费重试。

开始、换模式、下一关、重试和选关时，在 `touchend` 捕获阶段按候选局的 `variant` 重置随机序列。首次抽样选择变体，后续恢复同种子车流。工具检查后重试第二关，再按原时间验证挡枪。第十关首次为 0，地图重玩为 1。更改布局后先重新生成候选。原 boot.py 仍固定写 R01 目录，本轮不调用。

离屏文字用于同步与判断交互反馈。最终合成截图保存在 `web-mobile/`，检查开局画面是否空白。有同名旧图时输出 diff 图片和 RGB 均差，场景改版允许差异。人工复核首页、十关地标、着色、透明层、七只动物与 UI 对齐。受控 Date.now、固定车流、模拟 visibilitychange 不能代替真机或真人体验。以本次退出码、report.json 中两模式 passed 和截图共同判断，旧输出不能证明新包通过。
