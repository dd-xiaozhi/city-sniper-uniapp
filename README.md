# 城市狙击 · 城市动物搜寻

[迭代状态](docs/status.md) · [S01 需求规格](docs/specs/S01-city-hunt.md) · [开发方案](docs/plans/2026-12-22-city-hunt.md) · [协作规则](AGENTS.md)

在十个街区寻找隐蔽的狮子、豹子和野狗。每关限时五分钟，拖动观察，开镜后射击。Canvas 2D 和 WebGL 1 共用关卡与计分规则，各自保留本地进度。

## 本机试玩

在仓库根目录使用 Node.js 24 运行以下命令，无需安装 npm 依赖或启动后端。

```powershell
node frontend/server.mjs
```

打开 [原版](http://127.0.0.1:8080/) 或 [WebGL 试验场](http://127.0.0.1:8080/3d.html)。按 Ctrl+C 停止服务。

## 项目结构

- [frontend](frontend/README.md) 是 uni-app Vue 3 工程。使用 HBuilderX 打开这个子目录，[编译 H5、抖音或微信小程序](docs/douyin-build.md)。
- [backend](backend/README.md) 是 Go 1.23 标准库演示服务。运行 `powershell -File backend/go-local.ps1 run .` 后可访问 [健康检查](http://127.0.0.1:8091/health)。[HTTP 接口](docs/architecture.md)只读，进程内结算记录不持久化。
- [动物版说明](docs/animal-frontend.md) 包含玩法验收、截图、音效作者和许可。真实广告默认关闭。

## 回归测试

从仓库根目录运行，Go 契约测试也需要 Node.js。

```powershell
node --test frontend/tests/*.test.mjs backend/tests/*.test.mjs
node frontend/scripts/check-douyin.mjs
powershell -File backend/go-local.ps1 test -count=1 ./...
powershell -File backend/go-local.ps1 vet ./...
```
