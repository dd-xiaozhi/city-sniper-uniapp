# 城市狙击 · 城市动物搜寻

uni-app Vue 3 竖屏游戏。默认入口保留 Canvas 2D 伪 3D 版，另设独立的 WebGL 1 三维试验场。共用十关、游戏流程、道具、计分和广告接口，存档相互隔离。

[动物版需求、音源与验收](../docs/animal-frontend.md) · [抖音编译与模拟器验收](../docs/douyin-build.md) · [项目架构](../docs/architecture.md)

下列命令均从仓库根目录执行，需能直接调用 Node.js。前端源码位于 `frontend/`，下文提到的源码路径均相对此目录。

## 试玩已编译的 uni-app H5

编译脚本使用 Windows 版 HBuilderX 内置的 Node 和 Vue 3 编译器。请将环境变量 `HBUILDERX_HOME` 指向包含 `plugins` 的安装目录。已有 H5 产物时只需运行第二行。

```powershell
node frontend/scripts/compile-uni.mjs h5 build
node frontend/server.mjs --h5
```

打开 [原版](http://127.0.0.1:8081/#/pages/index/index) 或 [WebGL 1 试验场](http://127.0.0.1:8081/#/pages/lab/index)。服务只在本机提供 unpackage/dist/build/h5 下的入口、JS、CSS 和 static/sfx 下的目标音效，按 Ctrl+C 停止。可用 `node frontend/server.mjs --h5 8098` 换端口。8081 和下面的 8080 有各自的存档。

## 直接用 Node 预览源码

源码预览只需 Node.js，无需编译或安装项目依赖。

```powershell
node frontend/server.mjs
```

看到启动地址后保持该窗口运行，打开 [http://127.0.0.1:8080/](http://127.0.0.1:8080/) 或 [原来的预览地址](http://127.0.0.1:8080/preview.html)。按 Ctrl+C 停止。已有服务时先尝试直接打开。若端口被其他程序占用，运行 `node frontend/server.mjs 8099` 后打开 [备用地址](http://127.0.0.1:8099/)。

默认模式只监听本机回环地址，仅提供预览页和 game、game3d、platform 目录的 JS 模块，以及 static/sfx 下的目标音效。浏览器不能通过双击文件加载这些模块。前端目录的 index.html 留给 uni-app 构建。

## [打开 WebGL 1 三维试验场](http://127.0.0.1:8080/3d.html)

浏览器使用 /3d.html，uni-app 的 H5 和抖音试验路由为 pages/lab/index。该路由没有替换首页。试验版使用 webgl.city-sniper.v1 存储进度。浏览器如无法创建 WebGL，会提供返回原版的链接。

| 开发文档关注点 | 原版 | 3D 试验场 |
|---|---|---|
| 城市与视角 | 画布透视、平移和视差 | 有真实 XYZ 坐标的建筑、街道、车辆、树木、码头和动物几何体，固定高位相机水平旋转、俯仰 |
| 瞄准 | 2D 缩放 | 透视矩阵水平视场角约 55°，2.6 倍时约 22.6°，同步降低转动灵敏度 |
| 命中 | 头身椭圆与花箱矩形 | 中心射线求最近正交点，按头、躯干和遮挡物分流，忽略装饰及已倒下目标 |
| 伪装 | 低对比度图形叠在街景上 | 先绘制实景，再只对可见动物表面下的背景做轻微明暗变化，头尾与身体遵循相同规则，倍率不切换伪装 |

改编文档中的观察、轮廓识别和遮挡为玩法目标。三维构图与视场角取参考章节的方向，具体参数要在真机调整。game3d/ 下使用原生 WebGL 1 着色器、深度缓冲、长方体网格和射线判定，无额外三维引擎依赖。模型仍是几何灰盒，未制作精细蒙皮、骨骼动画、动态阴影或完整物理碰撞。抖音采用 WebGL 场景与透明 2D 界面双画布，模拟器已验证双层画面和触控转发，真机性能尚未验证。[抖音画布上下文](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/canvas/v2/Canvas/Canvas.getContext) · [uni-app 画布](https://uniapp.dcloud.net.cn/component/canvas.html)

## 玩法与十关数据

1. 鼠标左键或单指拖动勘察，观察商店街、道路及河畔。狮子、豹子和野狗的头部、尾巴、四肢和花纹全部在当前背景上以低对比度绘制。两种倍率使用相同伪装。顶部彩色图标用于辨认种类，场景内命中后才显色。观察站立、伏卧、蹲坐和移动的轮廓，也要留意黄色灯箱。
2. 拖到准星附近，点「开镜」微调，点「射击」。每次开火后自动拉栓上弹 1.2 秒，期间可以继续瞄准。等进度条结束、按钮恢复「射击」后再点。空枪和击中遮挡物也要上弹。命中后目标显色、倒下，只计数一次。灯箱框和空白区域不算命中。
3. 情报提供 6.5 秒位置和外形提示，探测提供 6 秒追踪圈或箭头，各有一次免费机会。有巡逻目标时，每局还能发动一次「凝时」，4 秒内巡逻速度降至 20%，倒计时继续，伪装保留。可在 game/model.js 的 focusRule 调整持续时间和速度。
4. 左上角暂停，可继续、重试或分页选关。切后台自动暂停。倒计时归零优先判负。目标清零时绽放烟花并自动结算，通关得一星，达到用时、命中率要求各加一星。每星增加 25 金币。每局只结算一次，重玩获胜可以再次获奖，金币目前仅累计展示。
5. game/progress.js 使用 city-sniper.v1 保存最高解锁关、每关最佳星数和总金币。刷新从当前未过关卡重新开始，选关重玩也会记住。胜利后默认接续下一关，末关通关后默认停在第十关。旧四关全部通关会开放第五关。更换浏览器、域名或端口会使用不同存档，清除本地数据会丢失进度。损坏数据回退初始状态，写入失败时结算提示未保存。

|顺序|关卡|目标数|时限（秒）|加星用时 / 命中率|
|---|---|---:|---:|---|
|01|晴湾街区|3|300|90 秒 / 65%|
|02|灯下踪影|7|300|107 秒 / 67%|
|03|港湾巡猎|8|300|119 秒 / 69%|
|04|暮色追踪|9|300|131 秒 / 71%|
|05|犬群穿行|10|300|143 秒 / 73%|
|06|港口迷踪|11|300|155 秒 / 75%|
|07|午夜巡逻|12|300|167 秒 / 77%|
|08|斑影街巷|13|300|179 秒 / 79%|
|09|码头警报|14|300|191 秒 / 81%|
|10|终夜守望|15|300|203 秒 / 83%|

行为与数值为可调整方案，未做玩家难度标定。十关复用四套街区主题。首屏播放循环音乐，自动播放受限时首次触摸重试。开火有枪响、拉栓与弹壳声。三类动物命中后播放相应实录，落地声独立播放。暂停页可切换静音、查看音源。使用情报时播放待机声，暂停和切后台时停止播放。音频不可用时仍可操作和结算。武器系统未实现。

### 后续增加关卡

在 [game/levels.js](game/levels.js) 的 districts 增加街区，并补足 spots 点位，保持原有顺序以兼容按索引存储的进度。scene 取已有主题 0–3，avenue 控制道路位置，seconds、par、accuracy、reward 为时限、加星时间、命中率和基础金币。目标格式为 [唯一 ID, 类型, x, y, 朝向 ±1, 可选配置]，初始准星为原点，向右向下为正。radius 与 period 配置水平巡逻半径和周期秒数，lamp 表示融入灯箱，blend 表示环境色融合强度。野兽默认 0.96。game/art.js 根据深度绘制，game/model.js 用相同深度换算判定。分页和存档按关卡数扩展。增加或修改关卡后执行 `node backend/scripts/export-levels.mjs`，重新编译 Go 并同步更新十关验收预期。

## 宿主和广告扩展

- pages/index/index.vue 仅分发平台入口。platform/mini.js 适配小程序的画布节点、像素比、安全区、触控和同步存储。platform/web.js 适配浏览器指针事件、窗口变化和 localStorage。抖音走 MP-TOUTIAO 与 tt，微信保留 MP-WEIXIN 与 wx 路径。抖音官方参考 [Canvas](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/component/canvas/canvas)、[触摸事件](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/framework/view/ttml-event)、[存储](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/data-caching/tt-set-storage-sync)。
- 新宿主提供可用的 Canvas 2D 或兼容封装，调用 game/controller.js 的 mount(canvas,width,height,dpr,insets,ads,store)。尺寸与上下安全距离用逻辑像素。将输入换算为画布局部坐标后转发 down/move/up/cancel，生命周期转发 hide/show/resize/destroy。存储提供同步 read(key)、write(key,value)，使用字符串。平台 API 不进入关卡、渲染和命中逻辑。
- [platform/config.js](platform/config.js) 存放广告开关和两个广告位。当前所有开关关闭，AppID、激励和插屏 ID 均为空。无账号不启用。后续由有权限的项目方配置 manifest.json 的 mp-toutiao.appid、真实广告位，再打开 douyin.enabled。预览页始终不使用抖音 SDK。
- platform/services.js 注册广告提供方。新增实现应返回异步 rewarded()、interstitial() 和同步 dispose()，不得要求玩法识别 SDK 原生事件。未支持的能力返回 disabled。激励仅在 rewarded 时补充一次探测，或在超时后续命 60 秒并恢复道具，每局最多续命一次，插屏 closed 仅继续切关。取消、错误、限频、销毁均不得奖励。新增平台先确认宿主、发行渠道和广告权限，TikTok、YouTube 均未接入，不假定支持 uni-app 小程序。
- platform/ads.js 使用抖音 [激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/open-interface/ads/rewarded-video) 和 [插屏接入说明](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/tutorial/open-capabilities/monetization/ad)。探测用完后主动点击补充，加载展示成功且关闭回调明确 isEnded === true 才补充一次。重复回调忽略。胜利切关尝试插屏，适配器启动后 30 秒内及广告展示结束后 60 秒内跳过插屏。激励请求每分钟最多五次。没有真实广告的模拟测试仅验证适配器分支。

## 服务边界

server.mjs 仅为独立静态预览。另有 [本机后端验证与扩容设计](../backend/README.md)，从根目录运行 `powershell -File backend/go-local.ps1 run .` 启动 Go 标准库服务，已启动时可直接查看 127.0.0.1:8091 的 /health、/levels 和 /progress。游戏仍使用本地进度，后端演示只读 HTTP 与进程内幂等结算。无生产鉴权、云同步、持久数据库、跨实例去重或压力测试。未来无状态 API 实例必须共用事务数据库及回执唯一约束。

## 测试与限制

使用 Node.js 24 检查抖音源码并运行前端单元测试。

```powershell
node frontend/scripts/check-douyin.mjs
node --test "frontend/tests/*.test.mjs"
```

测试包含十关可达性、三维头身命中与遮挡、巡逻路径采样、逐关解锁、旧存档迁移、暂停/超时、临界超时反馈、凝时、模拟抖音画布/触摸/存储、广告事件成功与异常。测试替身不连接平台，不向实际玩家发放奖励。

浏览器回归需要 Python、Playwright 和 Chrome。保持 8080 源码预览服务运行。最后三条命令还需另开终端启动 8081 服务。`--h5` 在编译后的 H5 页面上模拟鼠标和触控，8080 提供参考关卡坐标和源码渲染器的像素对照。

```powershell
python -B frontend/tests/browser.py
python -B frontend/tests/camouflage.py
python -B frontend/tests/webgl.py
python -B frontend/tests/acceptance.py
python -B frontend/tests/browser.py --h5
python -B frontend/tests/webgl.py --h5
python -B frontend/tests/acceptance.py --h5
```

从子目录运行时相应调整脚本路径，例如在 `frontend/` 下执行 `python -B tests/browser.py`。截图统一写入仓库根目录的 `output/playwright/`，编译版放在其 `h5/` 下，`acceptance.py` 在对应目录内另建 `acceptance/`。

### 回归覆盖范围

- Chrome 400×800 鼠标逐关通关、分页、锁关、刷新存档、末关重玩、道具、广告禁用及加速超时检查。第二至十关使用受控时钟和配置坐标。320×568 模拟触屏拖动射击，1440×900 改为 390×844 后能正常操作。
- 在各关初始位置对同一街景有无动物做像素差分，102 只动物 × 2 档倍率共 204 组，分头、身体、尾部检查。只用于检查没有消失或突然高亮，不能替代人眼盲测。
- WebGL 1 独立页面使用 Chrome 鼠标十关、暂停、探测、重载、独立存档和 320×568 模拟触屏命中检查。用 readPixels 对 102 只动物两档倍率做 204 组差分检查。模拟上下文创建失败可回原版。脚本按配置落点和受控时钟瞄准，不代表真实玩家的发现时间。
- 编译后的 H5 检查两条路线各十关和模拟触控，并检查试验场两层画布是否完整覆盖 400×800 视口。
- 抖音 dev、build 产物分别用 `node frontend/scripts/check-douyin.mjs dev` 和 `node frontend/scripts/check-douyin.mjs build` 检查结构、模块和音频。微信 3D 页面只提供返回原版，微信模拟器未验证。两个平台的真机和真实广告均未验证。
