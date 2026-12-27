# 城市狙击 · 城市动物搜寻

[R04 任务表](openspec/changes/vary-cover-and-remix-dance/tasks.md) · [R03 任务表](openspec/changes/deepen-hunts-and-gate-tools/tasks.md) · [R02 任务表](openspec/changes/diversify-urban-habitats/tasks.md) · [M01 任务表](openspec/changes/use-3d-only-in-minigames/tasks.md) · [S03 迁移记录](openspec/changes/migrate-cocos/tasks.md) · [迁移提案](openspec/changes/migrate-cocos/proposal.md) · [技术设计](openspec/changes/migrate-cocos/design.md) · [运行与验收](docs/cocos-migration.md) · [Orca 协作](AGENTS.md)

在十个场景寻找狮子、豹子、野狗、飞鸟、猫和松鼠。每关限时五分钟，拖动观察，开镜后射击。H5 的 Canvas 2D 和 WebGL 1 共用关卡与计分规则，各自保留本地进度。

**[R02 入口](openspec/changes/diversify-urban-habitats/tasks.md)**　三端先展示视频首页。“荣誉”和“武器库”暂未开放。微信和抖音点击“开始游戏”直接进入 3D，暂停菜单底行整行用于选关，无模式切换。三维不可用时显示提示，原 2D 进度保持不动。H5 首页默认选中原版，可以选择三维。

**[R03 搜寻与表演](openspec/changes/deepen-hunts-and-gate-tools/specs/hunt-progression/spec.md)**　三维模式保留三套布局。从第三关货港起，沿水面、高台和空中分层搜索，兼顾远近和遮挡。开镜可以观察动物的表情与手势。目标以不透明的环境色隐藏，击倒后才显出豹斑、羽毛和服装配色。路人不计入目标。

本轮在码头、看台、公园、校园和车站等地增加前景遮挡与空置设施。三维角色根据身后材质取色，不再绘制动物脚影。首页群舞加入反拍、回弹和倒放。局内每关有一首独立的原创循环配乐，暂停、切后台或观看广告时音乐停止。

**开镜、射击和重试免费。** 新局没有已解锁的工具，数字表示本局剩余可解锁上限。情报、探测各 2 次，热成像、凝时、诱饵各 1 次，三种诱饵共享这 1 次。每次须成功展示并完整看完一次激励视频，关闭后仅所选工具生效一次。续命不赠工具。H5 或未配置广告位时不发放、不扣次数，仍可不用工具通关。

三维模式下，热成像解锁后持续 4.5 秒。肉块吸引狮子、豹子、野狗和猫，坚果谷物吸引飞鸟、松鼠，玩具球吸引猫和狗。没有匹配目标时保留次数。凝时仅在还有巡逻目标时可选。

## 快速试玩 Cocos H5

已有 `creator/build/web-mobile/index.html` 时，在仓库根目录运行一条命令。缺少产物时先按[三端构建指南](docs/cocos-migration.md#三端构建与发布边界)生成。

```powershell
python -m http.server 8090 --bind 127.0.0.1 --directory creator/build/web-mobile
```

浏览器打开 `http://127.0.0.1:8090/`，在首页选“三维”再点“开始游戏”，拖动观察，开镜微调后射击。H5 试玩无需激励视频，点左上角暂停可选关或切换模式。查看新藏点需使用本轮 H5 产物，解锁第三关后在选关页进入“港湾巡猎”。无需启动 Go 或旧版服务，试玩结束按 Ctrl+C 停止本次预览。

## S03 全量迁移

已批准从 `928ad0d` 迁移现有十关和两种视图。用 Cocos Creator **3.8.8** 打开 [creator/](creator/)，以 [Main.scene](creator/assets/Main.scene) 为入口。目标为 H5、微信小游戏和抖音小游戏。工程接入、双模式运行和三端交付以[变更验收场景](openspec/changes/migrate-cocos/specs/cocos-game/spec.md)及任务表中的实际证据为准。仅做无账号本地验证，禁止自动发版。

| 要查的内容 | 入口 |
|---|---|
| 旧版回归基线 | [玩法与关卡表](openspec/specs/gameplay/spec.md) · [本地进度](openspec/specs/local-progress/spec.md) · [激励与插屏](openspec/specs/incentives/spec.md) · [Go 演示契约](openspec/specs/go-demo/spec.md) |
| 新旧工程、数据流、未实现项 | [架构](docs/architecture.md) · [迁移和回退指南](docs/cocos-migration.md) |
| 历史决策和证据 | [S01 / S02 历史索引](docs/status.md) · [动物版说明、音源与许可](docs/animal-frontend.md) |

R02 保留前两关街区、动态车流与掌心藏点。三维第 3 至 10 关依次为货港、体育场、公园、游乐园、校园、古城、车站、不夜城。沿用原关卡编号、名称和计分。游戏内动物使用不透明保护色，三维动物按曲面判定命中。街道大屏和灯箱为原创场景装饰。[双端广告适配](creator/assets/scripts/ads.js)的广告位默认留空，未配置时不展示或发奖。

## 旧版本机回归

在仓库根目录使用 Node.js 24 运行以下命令，无需安装 npm 依赖或启动后端。

```powershell
node frontend/server.mjs
```

根据终端给出的回环地址打开根路径（原版）或 `/3d.html`（WebGL 试验场）。默认端口 8080。按 Ctrl+C 只停止自己启动的服务。此服务仅供旧版使用。

## 项目结构

- [creator/](creator/) 是独立的 Creator 工程。新宿主不嵌入旧网页，游戏不依赖 Go 或旧预览服务。
- [frontend/](frontend/README.md) 整套 uni-app 工程保持原样，供对照和回退。[旧构建指南](docs/douyin-build.md) 只适用于旧 H5 和小程序，不能作为小游戏交付证明。
- [backend/](backend/README.md) 使用 Go 1.23、Gin、GORM 和 SQLite。首次运行前按后端说明下载依赖。本机备份接口与离线存档分离，游戏不自动同步。详见[接口契约](docs/backend-contract.md)和[存储选型](docs/storage-options.md)。

## 回归测试

在 Orca 当前工作区的仓库根目录运行。Go 契约测试也需要 Node.js。下面的检查覆盖规格、旧版和后端。[Creator 验证步骤](docs/cocos-migration.md)和[测试说明](creator/tests/README.md)另列 [H5 启动](creator/tests/boot.py)、[音频解码](creator/tests/audio.py)与双模式回归。

```powershell
openspec validate --all --strict
node --test creator/tests/*.test.mjs creator/qa/*.test.mjs
node --test frontend/tests/*.test.mjs backend/tests/*.test.mjs
node frontend/scripts/check-douyin.mjs
powershell -File backend/go-local.ps1 test -count=1 ./...
powershell -File backend/go-local.ps1 vet ./...
```
