# R04 · 微信与抖音小游戏广告

[R04 验收规格](../openspec/changes/vary-cover-and-remix-dance/specs/search-cover/spec.md) · [R03 工具规则](../openspec/changes/deepen-hunts-and-gate-tools/specs/hunt-progression/spec.md) · [副本脚本](../creator/qa/ad-preview.mjs) · [广告适配器](../creator/assets/scripts/ads.js) · [游戏控制器](../creator/assets/scripts/game/controller.js)

**默认不配置即可试玩。** H5、对应广告位为空或宿主缺少该广告能力时，适配器返回 `disabled`。点击可用工具或请求续命时，控制器提示“未配置激励广告，无法补充”，不发放、不扣额度。开镜、射击、重试免费，无广告也能通关。插屏仅在胜利后主动换关时尝试，未配置、失败或关闭均继续换关，插屏不发奖。

## 真实联调前需要什么

微信、抖音分别确认小游戏 AppID、该应用的广告变现权限、可用的激励视频广告位 ID 和获准联调的开发者身份及真机环境。若要测插屏，再提供同应用的插屏位 ID。每个平台的工具和续命共用本平台的激励视频位，不能跨平台借用，也不能用插屏位替代。

**AppID 标识应用，广告位 ID 标识具体广告位。** 预览脚本只接收广告位，不设置应用身份。AppID 与联调授权由对应平台负责人在获准的本地环境单独处理。无需提供 AppSecret、令牌或私钥。真实值不得写入仓库、共享文档、截图或日志。

## 仅生成本地副本

取得授权后，仅在当前终端会话为目标平台设置下表变量。原包不会直接读取终端变量。

| 平台参数 | 激励视频位（生成副本必填） | 插屏位（可选） |
|---|---|---|
| 微信 `wechatgame` | `WX_REWARDED_AD_UNIT_ID` | `WX_INTERSTITIAL_AD_UNIT_ID` |
| 抖音 `bytedance-mini-game` | `TT_REWARDED_AD_UNIT_ID` | `TT_INTERSTITIAL_AD_UNIT_ID` |

从仓库根目录按需选一条执行。前提是已有对应的无身份构建包。没有激励位时跳过此步骤，直接验证禁用路径。

```powershell
node creator/qa/ad-preview.mjs wechatgame
node creator/qa/ad-preview.mjs bytedance-mini-game
```

1. 脚本读取 `creator/build/<平台参数>/`。本平台激励位缺失、仅含空白、误填常见 AppID 格式或任一非空广告位格式无效时，脚本拒绝生成副本。只有另一平台的配置也不生效。原包须无符号链接并通过[包检查](../creator/qa/mini-package.mjs)。
2. R04 沿用 `output/r03/ad-preview/`。每次新建独立目录，只在副本的 `game.js` 开头写入 `globalThis.__citySniperAdUnits` 下对应的 `WECHAT_GAME` 或 `BYTEDANCE_MINI_GAME` 配置。插屏位留空只禁用插屏。原包、已有副本和项目身份配置不变。
3. 仅在脚本成功退出后，使用终端打印的相对目录作为对应平台的本地预览项目根目录，核对其中的 `game.js`、`game.json` 和 `project.config.json`。不要选原包、输出父目录或另一平台的副本。更换广告位或更新构建后重新生成，旧副本仍含原值。测试后清除临时变量，禁止提交或分发副本。

## 每局额度与发放条件

新局零授权，按钮数字表示本局剩余可解锁次数。每次由玩家主动选择，展示成功且关闭回调明确 `isEnded === true` 后，只有本次所选项生效一次。抖音回调若提供 `count`，须为正整数，不能按其数值多发。

微信创建激励视频时已传入 `disableFallbackSharePage: true` 禁用分享兜底。没有广告时不靠分享解锁，分享回调不能当作完整观看。即使完整关闭事件先到，也必须等展示成功才能发放。控制器只消费 `rewarded`，重复关闭不重复发奖。

| 项目 | 每局上限 | 完整观看一次后的效果 |
|---|---:|---|
| 情报 | 2 次 | 提示 6.5 秒 |
| 探测 | 2 次 | 追踪 6 秒 |
| 热成像 | 1 次 | 三维模式显示 4.5 秒 |
| 凝时 | 1 次 | 有巡逻目标时，巡逻速度降至 20%，持续 4 秒 |
| 诱饵 | 共 1 次 | 三维模式下肉块、坚果谷物、玩具球三选一，无匹配目标不请求广告 |
| 续命 | 1 次 | 超时后增加 60 秒，暂停等待继续，不赠送或重置工具 |

等待时冻结计时和操作。取消、失败、超时、限频、重复回调或会话销毁不能误发或多扣。适配器对抖音另设滚动 60 秒最多 5 次激励尝试，失败尝试也可能计入频控，游戏内剩余额度不因此减少。

## 验证边界

在仓库根目录运行 `node --test creator/tests/ads.test.mjs creator/tests/tools.test.mjs`，用模拟宿主检查禁用、完整观看、取消、失败、重复通知和额度。模拟通过及本地副本生成都不能证明真实投放。

按 [R04 手测](cocos-migration.md#r04-手测)分别记录微信和抖音的环境与结果。没有可用广告位或身份授权时只做本地拒绝路径和离线模拟。具备条件后才在各自获准的真机环境验证填充、展示、提前关闭、完整关闭、前后台恢复与扣次。未开通或无填充时不承诺展示。副本脚本不登录、不开通、不上传、不发布。
