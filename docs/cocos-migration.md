# S03 · Cocos 迁移、验收与回退

[S03 任务表](../openspec/changes/migrate-cocos/tasks.md) · [提案](../openspec/changes/migrate-cocos/proposal.md) · [设计](../openspec/changes/migrate-cocos/design.md) · [验收场景](../openspec/changes/migrate-cocos/specs/cocos-game/spec.md) · [协作规则](../AGENTS.md)

本指南提供复现步骤。基线是 `928ad0d`，S03 原目标是一个 Cocos Creator 3.8.8 工程的十关双模式。**目前仅做无账号本机验证，禁止自动发版。** 未提供对应证据的构建、宿主、音频和性能结论均为待验。

[M01 v1 变更规格](../openspec/changes/use-3d-only-in-minigames/specs/minigame-3d/spec.md)覆盖 S03 中微信、抖音小游戏的双模式要求。H5 保持双模式。两端分别用本轮新包的独立副本验收，P01 旧试玩副本只作历史对照。[M01 任务表](../openspec/changes/use-3d-only-in-minigames/tasks.md)保留模式迁移记录，沿用 [R03 工具规则](../openspec/changes/deepen-hunts-and-gate-tools/specs/hunt-progression/spec.md)，本轮按 [R04 任务表](../openspec/changes/vary-cover-and-remix-dance/tasks.md)验收。

## 从哪里开始

1. 在 Orca 主工作区核对 `git status --short --branch`。下文命令从仓库根目录执行。保留 [frontend/](../frontend/README.md) 全部旧文件、资源、测试和旧档，不向其中生成新工程或迁移脚本。
2. 构建负责人用 3.8.8 打开 [creator/](../creator/)，核对 [package.json](../creator/package.json)、[Main.scene](../creator/assets/Main.scene) 和 [CityGame.ts](../creator/assets/scripts/CityGame.ts) 的组件挂载、资源引用和启动场景。使用项目资源及对应元数据，保留[声音署名](animal-frontend.md)。其他会话不要同时导入或构建该工程。
3. 按 [R01](../openspec/changes/refresh-game-and-services/tasks.md) 检查首页 Logo、背景运动和两个“暂未开放”入口。H5 在首页选择原版或三维，进关后仍可双向切换。微信、抖音点击开始后按 M01 仅进入三维。检查高分屏的计时、准星和暂停选关。运行新产物时停用对旧预览和 Go 的依赖。H5 可用独立静态服务器托管自己的构建目录，不得嵌入旧网页或运行时从旧目录加载关卡和素材。

## 复现与比对

先确认 Node.js 24、Go 1.23 或更高版本及 OpenSpec CLI 在当前环境可用。浏览器检查需要 Python、Playwright、Pillow 和本机 Chrome。涉及编译、临时文件和截图的命令由对应负责人在授权路径内执行。

```powershell
openspec status --change migrate-cocos
openspec validate --all --strict
git diff --exit-code 928ad0d -- frontend backend/levels.json
git status --short --untracked-files=all -- frontend
node --test frontend/tests/*.test.mjs backend/tests/*.test.mjs
node frontend/scripts/check-douyin.mjs
powershell -File backend/go-local.ps1 test -count=1 ./...
powershell -File backend/go-local.ps1 vet ./...
```

严格校验只检查规格。Git 差异命令与未跟踪文件清单一起核对。抖音静态脚本只覆盖旧小程序。Go 检查按[后端说明](../backend/README.md)执行，另核对[13 项请求、50 个胜局与重试](backend-contract.md)。缺少 cgo 时明确标注竞态检测待验。不要在共享区覆盖关卡目录来消除差异。

QA 先按[测试说明](../creator/tests/README.md)生成旧版对照数据。以下命令使用 [参考采集](../creator/tests/reference.mjs)、[旧版回归](../creator/tests/legacy.py)和 [H5 重放](../creator/tests/h5.py)，输出只留本机 `output/s03/qa/`。

```powershell
node creator/tests/reference.mjs
python -B creator/tests/legacy.py
python -B -X utf8 creator/tests/h5.py --legacy
```

参考数据生成后，按以下顺序分别验证逻辑、实际 H5 产物、离线宿主与真实包结构。构建路径不同时替换为实际导出目录。宿主测试按 [engine.mjs](../creator/qa/engine.mjs) 定位本机已导入的引擎，必要时在本机设置 `COCOS_ENGINE`。

```powershell
node creator/tests/reference.mjs creator/assets/scripts
node --test creator/tests/pause.test.mjs
python -B -X utf8 creator/tests/boot.py creator/build/web-mobile
python -B -X utf8 creator/tests/audio.py creator/build/web-mobile
python -B -X utf8 creator/tests/h5.py --build creator/build/web-mobile
node --test creator/qa/mini-host.test.mjs creator/qa/mini-package.test.mjs
node creator/qa/mini-package.mjs creator/build/wechatgame creator/build/bytedance-mini-game
```

H5 需要真实 web-mobile 导出目录，不能使用 import-check 代替。新旧页面、端口和输出分开。用例不能依赖注入旧版模块才能操作新页面。离线宿主测试及包检查器自身的测试通过后，仍需用最后一条命令检查两份实际产物。

- [boot.py](../creator/tests/boot.py) 直接接收产物目录，保留真实时钟和绘制接口。依次对照首页 `home.png`、点击开始后的 `boot.png` 和暂停后的 `boot-tap.png`，人工确认首屏非空、进入关卡及完整暂停面板可见。
- [audio.py](../creator/tests/audio.py) 直接接收同一目录，比对新旧音频内容并在浏览器独立解码，结果见 `audio-decode.json`。解码成功不证明游戏实际播放、静音切换或真机听感通过。
- [h5.py](../creator/tests/h5.py) 用 `--build` 指定目录。先准备 `reference.json` 和 `replay/`，再结合本次退出码、两种模式的报告和最终合成截图判定。仅有离屏文字或局部截图不足以确认界面无遮挡。

## 三端构建与发布边界

单一构建负责人从同一输入按表中顺序串行构建。分别记录实际版本、目标、配置、产物根、入口清单、包体字节和日志。不得用上次导出目录、源码截图或旧小程序产物作证。

复现时由构建负责人确认 Creator 空闲，在仓库根目录运行 [build.ps1](../creator/build.ps1)。在提示中输入自己安装的 **Cocos Creator 3.8.8** 可执行文件路径，指向 `CocosCreator.exe`，不填安装目录或启动器。显式传入 `-Editor` 和 `-Platform all`。

```powershell
$editor = Read-Host '请输入本机 Cocos Creator 3.8.8 可执行文件路径'
powershell -NoProfile -File creator/build.ps1 -Editor "$editor" -Platform all
```

产物按目标写到 `creator/build/` 下的同名目录，配置、日志与退出记录留在 `output/s03/front/`。遇到占用或失败先核对本次日志，不终止其他会话的进程。已有 H5 产物时可直接[本机试玩](../README.md#快速试玩-cocos-h5)。

| 顺序与目标 | 本机验收 | 发布界限 |
|---|---|---|
| 1 · H5 `web-mobile` | 在独立静态目录检查启动、资源、双模式交互、控制台错误与刷新读档 | 不部署公网 |
| 2 · 微信小游戏 `wechatgame` | 检查微信专属配置、game.js、game.json、首包与分包，单独验证微信宿主输入、声音及切后台 | 不复用微信小程序身份，不登录、不上传、不提审 |
| 3 · 抖音小游戏 `bytedance-mini-game` | 检查抖音专属配置、game.js、game.json、首包与分包，单独验证抖音宿主输入、声音及切后台 | 不复用抖音小程序身份，不登录、不上传、不提审 |

两端尚未注册独立小游戏。可用本地宿主模拟和无需账号的开发工具分别验收，不能把脚本模拟记成 IDE 或真机通过。工具要求登录时停在该步骤，标记待验。后续注册、真机验证、授权和人工发布由用户分别安排，不在脚本中自动执行。

### 包体与分包

分别检查 `creator/profiles/v2/packages/project.json` 中 `minigameSubpackages` 下的 `wechatgame.groups` 和 `bytedance-mini-game.groups`。缺字段表示缺模板，空数组表示已有模板但没有分组。非空时检查各组名称、指向 assets 内的根路径、构建时是否实际启用分包，以及产物声明、文件归属和加载顺序。只在明确要求分包的构建中要求非空组。不要编辑生成的 game.json 或构建模板来伪造通过。

分别记录主包、每个子包和总大小，对照各自目标的有效限制。平台额度、下载和弱网表现没有实际证据时列为待验。本机 profiles、library、temp、build、验证日志、账号、密钥和私有工程配置均不作为共享交付资料。

## 分平台验收与回退

### R04 手测

按[追加规格](../openspec/changes/vary-cover-and-remix-dance/specs/search-cover/spec.md)核查本轮产物，以下均为待验步骤。旧图和旧回放只作对照。分别记录 H5 浏览器、微信本地预览、抖音模拟器的输入版本、关卡、布局、操作与实际结果。保留脱敏画面，单列真机表现和主观难度。

1. **首页群舞**　连续看两轮，观察六种角色的重心交换、四肢延迟、错拍追赶与回弹，检查首尾衔接和长屏裁切。确认角色不挡按钮，依次点“荣誉”“武器库”和“开始游戏”。H5 分别选择两种模式，小游戏从首页开始后仅进入三维。
2. **普通视野与开镜**　逐关覆盖三套三维布局，不开热成像，先拍远景再同位置开镜。确认活体不透明、无专属脚影、无醒目描边，明暗贴合实际受光，静止时没有持续动作暴露位置。比较同类空置物件和藏点，排查对称框景、重复近景台面和整只露天站立。应有不规则前景打断轮廓，同时留出头身线索。
3. **遮挡与可达性**　[开局逻辑](../creator/assets/scripts/game/model.js)随机选取布局，重试三次不保证覆盖三套。按地标和藏点确认变体，重复的不计入覆盖，未遇到的标待验。同一变体下先射击遮挡物，确认射线被挡、剩余数不变，再分次复测外露的头和躯干，确认能命中、击倒复色且只计一次。记录无射击窗口的点位。逐套核对十关共 102 只、非平地目标数量逐关增加，复测不使用工具通关、计分、配乐和旧档保护。
4. **激励隔离**　按[双端配置与预览副本](platform-ads.md)区分空位、模拟和真实联调。H5 与未配置端点击有额度的工具，核对提示、剩余次数和恢复操作，微信不以分享兜底。离线模拟两端各自的成功、提前关闭、错误与重复回调，逐次对比所选工具和其他工具的额度。仅完整观看且展示成功时生效一次。取得授权和有效广告位后才单列真机实投结果，缺条件标待验。

### R03 工具、搜寻与视听回归

按[变更规格](../openspec/changes/deepen-hunts-and-gate-tools/specs/hunt-progression/spec.md)复测以下场景。旧版免费次数、固定地面坐标与旧回放仅供对照。

- **工具额度**　新局零授权。按钮应明示需看视频和剩余可解锁上限。情报、探测各 2 次，热成像、凝时、诱饵各 1 次，三种诱饵共享 1 次。选定有适用目标的诱饵才请求激励。模拟成功展示、完整观看并关闭后，仅所选工具生效一次并扣 1 次。再次使用须重新观看，续命不附赠工具或重置额度。
- **拒绝与恢复**　等待期间暂停计时和输入。取消、失败、无配置、次数耗尽、无匹配目标、重复请求或回调、旧会话销毁均不得误发或误扣。用 H5 和未配置广告位的小游戏验证不发放、不扣次数，开镜、射击、重试免费且可无工具通关。模拟成功不证明真实广告已可用。
- **分层与近景**　按三套三维布局分别对照第二关与第三关首屏。第三关货港至少 6 只目标分布在水域、空中或高于地面的藏点。后续逐关增加目标，跨方向、远近和高度检查支撑、局部遮挡与可达性，排除悬空、堆叠和永久遮挡。普通视野与开镜图对照动物五官、毛羽、人物面部和衣着，保持无斑点的实体伪装，路人不能命中。核对探测与射线指向实际位置，H5 二维沿用独立坐标。
- **线稿与动作**　检查首页六秒群舞首尾和长屏裁切。关卡中手臂、鞋尖不扩大射击判定，暂停时表情也应停止。击倒瞬间检查各物种原色与花纹。
- **十关配乐**　按顺序试听《口哨过马路》《灯街跷跷板》《汽笛打嗝》《抢跑裁判》《鸭子借道》《倒转摩天轮》《下课铃走调》《石狮扭秧歌》《行李箱逃跑》《夜班机器人》。用 `python -B creator/tests/audio.py creator/build/web-mobile` 核对 21 个音频文件的解码和源文件一致性，再对照 H5 回放记录中的实际播放事件，验证切关后换曲。

### 微信与抖音小游戏

微信和抖音分别执行以下 M01 检查，区分[离线宿主用例](../creator/qa/mini-host.test.mjs)与最终画面。未覆盖的设备、窗口和事件序列标为待验。

- **三维入口与失败提示**　冷启动或重进后先在首页点击“开始游戏”。进入关卡、重新挑战、选关和局内前后台恢复均应保持三维场景与射线命中。模拟 WebGL 初始化失败时，画面须显示含“三维”的可见提示，不能只写控制台或启动二维玩法。
- **暂停与选关**　`mount` 未传 `switchMode` 时，暂停菜单不显示模式切换按钮，也不注册切换操作。“选择关卡”占满底行。分别点击原选关区、底行中部和原切换区，都应进入选关。返回暂停后分别验证继续和重试，均不能切到二维。
- **菜单避让**　用完整游戏画面核对原生菜单与首行控件。将菜单底边、安全区和倒计时背景矩形换算到同一坐标系，检查整个面板上沿、图标和数字都在菜单下方，不能只看文字中心。改变窗口大小或菜单位置后重测，点击移位后的暂停按钮，确认触点随画面移动且完整暂停面板可操作。
- **存储写后回读**　用隔离测试档预置不同的二维、三维进度，并记录游戏的存储调用。小游戏仅使用 `creator.webgl.city-sniper.v1`，选关和通关后立即用该键读回，逐字比较预期内容。启动、重进和初始化失败均不得读取、写入、删除或合并 `creator.canvas.city-sniper.v1`。模拟静默丢弃写入、返回旧值及读写抛错。保存失败须出现未保存提示，仍可瞄准、射击或重玩。重载只恢复实际落盘的三维进度。
- **后台加载**　在音频资源加载结束前切后台，保持后台直至回调完成。允许加载结束，禁止请求播放音乐或音效、处理触控或推进倒计时、车流和上弹。返回前台应保持暂停，主动继续后才恢复。销毁后迟到的回调不得重新挂载游戏。独立解码和正常前台首启均不能覆盖此场景。

### H5 双模式复核与回退

- 对照[十关基线](../openspec/specs/gameplay/spec.md)检查 102 个目标、时限和计分，按本轮布局逐关通关、重玩，分别记录头身命中、空枪、上弹与遮挡。第二关两入口两倍率检查 28 组实体伪装，复测车流和掌心藏点。脚本坐标重放不代表真人难度。
- 在窄屏和长屏核对触控、开镜、暂停、前后台、音频降级和性能。验证[分档](../openspec/specs/local-progress/spec.md)与上述 R03 工具拒绝路径。在隔离浏览器上下文中预置两份不同的旧测试档。核对新键 `creator.canvas.city-sniper.v1` 与 `creator.webgl.city-sniper.v1` 分别写入，换模式、重启、写入异常和回退后比对旧档未变。
- 发现偏差时记录输入版本、目标、设备或模拟环境、操作、预期、实际、截图或日志和未验项。保留失败产物，停止使用有问题的新入口。重新运行 `node frontend/server.mjs`，访问其根路径和 `/3d.html`，重放原用例，确认两份旧档仍能读取。无需重置工作区、回写新档或清除玩家数据。
- 仅总控依据各端独立证据更新[本轮变更任务](../openspec/changes/vary-cover-and-remix-dance/tasks.md)，保留 S03 历史结论。本机报告使用相对路径和脱敏摘要。正式平台音频、性能、广告和发布均不能由文档校验替代。
