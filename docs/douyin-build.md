# 抖音小程序本地编译与验收

[返回仓库首页](../README.md) · [前端说明](../frontend/README.md) · [动物版验收与截图](animal-frontend.md)

用 HBuilderX 打开 `frontend/`。这是 uni-app Vue 3 工程，入口和 manifest.json 在该目录下。用抖音开发者工具打开编译后的产物目录。所有命令均从仓库根目录运行。

## 最少需要的官方工具

| 必备项 | 官方来源 | 作用 |
|---|---|---|
| Windows 版 HBuilderX 正式版 | [DCloud 下载页](https://www.dcloud.io/hbuilderx.html) · [版本说明](https://ask.dcloud.net.cn/article/35765) | 打开此源码工程，管理匹配的编译器插件，发起本地运行或 build |
| uni-app（Vue3）编译器，插件目录名 uniapp-cli-vite | HBuilderX 工具菜单的插件安装或编译提示。[DCloud 编译器说明](https://uniapp.dcloud.net.cn/tutorial/compiler) · [Vue 3 插件辨识](https://ask.dcloud.net.cn/question/202910) | 将 .vue、条件编译分支和配置转换为小程序 JS、JSON、TTML、TTSS。已随 IDE 提供时不用重复安装 |
| Windows 版抖音开发者工具正式版 | [抖音开放平台下载页](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/dev-tools/developer-instrument/download/developer-instrument-update-and-download) · [导入及模拟器指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/tutorial/beginner/douyin-ide-tutorial) | 载入上一步生成的小程序工程，使用基础库和模拟器编译调试，查看控制台 |

## 编译前

本项目已使用 Node.js 24.9.0、HBuilderX 5.39、内置 Node 22.22.2 和 uniapp-cli-vite 5.39 编译。脚本调用插件内部入口，换版本时需复核路径。先做源码检查。

```powershell
node frontend/scripts/check-douyin.mjs
node --test frontend/tests/*.test.mjs
```

- 源码检查只覆盖当前项目用到的条件标记、入口、Vue 脚本语法、目标画布和手势声明，无法验证 Vue 模板编译、样式转译或抖音运行时。
- [manifest.json](../frontend/manifest.json) 使用 mp-toutiao.projectname 和 setting.es6。顶层 appid 归 DCloud，mp-toutiao.appid 才是抖音小程序身份，两者均留空。没有真实 ID 不要填示例值。若 IDE 要求身份，只能使用已有且获授权的真实 AppID，或 IDE 已提供且获授权的测试身份。若无可用身份，记录阻塞步骤，不自动创建测试号、沙盒或凭据。[DCloud 配置说明](https://uniapp.dcloud.net.cn/collocation/manifest.html) · [抖音开发准备](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/introduction/develop-process/prepare)
- 抖音的自定义导航栏涉及额外权限。本项目在 pages.json 以 mp-toutiao 页面配置指定默认导航，首页保留原有其他平台样式。试验页使用默认导航。检查生成页面 JSON 的实际结果，避免误用 custom。pageOrientation 在抖音端不作为锁竖屏保证。[DCloud 页面配置](https://uniapp.dcloud.net.cn/collocation/pages.html) · [抖音页面与项目配置](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/framework/general-configuration)
- 保持 platform/config.js 广告开关关闭，广告位空白。游戏离线可玩，IDE 验收无需启动 Node 预览或 Go 服务，也无需关闭域名、TLS 或证书校验。

## 可复现的本地编译

在 PowerShell 中将 `HBUILDERX_HOME` 设为实际包含 plugins 的目录。编译会更新 `frontend/unpackage/dist/` 下的对应产物，手工修改请保存在源码中。

```powershell
$env:HBUILDERX_HOME = 'D:\HBuilderX'
node frontend/scripts/compile-uni.mjs mp-toutiao build
node frontend/scripts/check-douyin.mjs build
node frontend/scripts/compile-uni.mjs h5 build
node frontend/scripts/compile-uni.mjs mp-weixin build
node frontend/scripts/compile-uni.mjs mp-toutiao dev
```

最后一行保持监听。看到 `Build complete. Watching for changes` 后，在另一个项目终端执行 `node frontend/scripts/check-douyin.mjs dev`，不再调试时按 Ctrl+C 停止监听。dev 和 build 分别输出到 `frontend/unpackage/dist/dev/mp-toutiao`、`frontend/unpackage/dist/build/mp-toutiao`。检查脚本会验证默认导航、两条路由、TTML 中的 2D、WebGL 画布和触摸绑定，再用 Node 加载对应产物的宿主和广告模块，使用模拟事件测试。没有执行抖音基础库或广告服务。

本次源码中的 AppID 均为空，DCloud 在抖音产物的 project.config.json 写入默认游客占位值 `touristappid`。抖音 IDE 4.5.7 将它标为「错误格式或无权限」。在独立副本的「详情 → 基本信息 → APPID」选择 IDE 已有的「测试号」，确认 IDE 自动写入 `testAppId`。不要复制测试身份到源码或正式构建。已关闭 uni 统计。manifest 的 mp-toutiao.setting.urlCheck 显式设为 true，复核工程配置中「不校验合法域名…」未勾选。

## 模拟器复测

2026-12-21 在抖音 IDE 4.5.7、调试基础库 4.33.0.1 上使用 iPhone 15 Pro 和 iPhone SE 2 模拟器验收，见[操作与结算截图](animal-frontend.md#本轮验收结果)。微信只验证构建。以下步骤供重新编译后复测。

1. 启动抖音开发者工具，使用已有授权账号。若导入时需选择测试身份，先把对应产物复制到独立测试目录，保留域名、TLS 和证书校验。
2. 生成后运行 `node frontend/scripts/check-douyin.mjs dev`。在抖音 IDE 选择「小程序 → 导入」，选择 `frontend/unpackage/dist/dev/mp-toutiao`。核对 app.json、app.js、project.config.json 及两个页面的 .js、.json、.ttml。源项目的 manifest 会参与生成 project.config.json，持久修改应在源码中完成。
3. 在抖音 IDE 点击编译，按下方清单检查。选择 WebView 基础库，Canvas v2 需要 1.78.0 起，Android 同层渲染需注意 1.87.0 起的支持情况。建议首次使用工具随附的稳定基础库并记录版本。[抖音 Canvas 说明](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/component/canvas/canvas)
4. 对 `frontend/unpackage/dist/build/mp-toutiao` 执行 `node frontend/scripts/check-douyin.mjs build`，导入该目录并重复验收。不要将 dev 复制成 build，也不要上传、提审或发布。[DCloud 本地构建目录](https://uniapp.dcloud.net.cn/quickstart-hx)

两种产物检查都以对应目录的文件为输入。未生成时会提示找不到 app.json 并以非零码退出。结构检查和模拟回归通过后，仍需核对本次构建时间、控制台和运行表现。

## 模拟器核对表

| 操作 | 通过标准 |
|---|---|
| 默认冷启动 pages/index/index | 原版可见，导航栏、胶囊和按钮无重叠。竖屏窄屏、长屏都能拖动，无整页滚动 |
| 暂停、后台、重试 | 暂停时间冻结，恢复后视角保留，重试恢复本关计时、次数和目标 |
| 开镜、射击、道具 | 伪装保持，命中才显色；可重复检验遮挡、空枪和每个目标只计一次。探测耗尽后无广告奖励 |
| 首关胜利、重启、切换分页 | 第二关解锁，最佳星与金币保留，未解锁关不可进入 |
| 自定义编译启动页 pages/lab/index | 见到城市和透明 HUD 两层，触摸只触发一次，转动后透视变化。无 WebGL 时可返回原版，试验进度独立 |
| 模拟器与真机分开记录 | 记录机型、基础库、窗口尺寸、日志和帧耗时。真实广告仅限另行授权的真机环境，本轮不验收 |

抖音小程序与小游戏使用不同入口。当前产物只针对小程序，未生成小游戏的 game.js 或 game.json。需要另行确认该玩法与计划使用的服务类目是否一致，技术编译通过不会证明符合上线要求。[抖音小游戏开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game) · [小程序运营规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/operation/management/specification/standard)
