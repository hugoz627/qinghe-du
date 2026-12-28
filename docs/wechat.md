# 微信小游戏版

## 导入微信开发者工具

1. 生成工程：`npm run build:wechat`，得到 `dist/wechat/`（`game.js`、`game.json`、`project.config.json`）。也可以从 CI 的构建产物 `qinghe-du-build` 里下载这个目录。
2. 打开微信开发者工具 → 选"小游戏" → "导入项目"。
3. 目录选 `dist/wechat`。AppID 选"测试号"，或直接用游客模式（工程里写的是占位值 `touristappid`）。
4. 如果要用自己的 AppID：在导入后的 `project.private.config.json`（已被 `.gitignore` 排除）里填，**不要提交真实 appid**。

## 与网页版的差别

| 项目 | 网页 | 微信 |
|---|---|---|
| 渲染 | Canvas 2D | Canvas 2D（`wx.createCanvas`） |
| 输入 | Pointer 事件 / 滚轮 | `wx.onTouch*` |
| 存储 | `localStorage` | `wx.setStorageSync` |
| 音频 | WebAudio（程序合成） | 合成后写成 WAV 文件，`InnerAudioContext` 播放 |
| 前后台 | `visibilitychange` | `wx.onShow / onHide`（回到前台折算离线收益，有上限） |
| 屏幕/安全区 | CSS `env(safe-area-inset-*)` | `getWindowInfo().safeArea`；顶栏让开右上角胶囊按钮 |
| 存档导出/导入 | 下载文件 / 复制 / 粘贴 | 复制到剪贴板 / 从剪贴板读取 |

两端存档格式完全一致（同一份 `src/core/save.ts`），可在网页导出、小游戏导入，反过来也行。

## 包体

官方限制（[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)、[分包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)）：整包 ≤ 30 MB，主包 ≤ 4 MB，单个普通分包不限大小。

- 代码与音频都是程序生成，没有素材文件，`game.js` 约 340 KB。
- 人物插画（`art/people`，见 [art-people.md](art-people.md)）和场景插画（`art/scenery`，见 [art-scenery.md](art-scenery.md)）压缩后一并带上。代码 + 插画 ≤ 3.2 MB 放主包；超过就自动放进 `art` 分包，运行时先 `wx.loadSubpackage`。`scripts/build-wechat.mjs` 会打印主包与全包体积，主包超过 90% 或插画超过 24 MB 报错。

## 验证情况（如实说明）

- 已做：Node 里用模拟的 `wx` 与假 Canvas 运行**真正打包出的 `game.js`**（`tests/wechat.smoke.test.ts`）：启动、触摸点击、遍历各界面、存档、导出到剪贴板、前后台切换、音频文件写出、体验模式存档槽隔离，以及"打包产物中没有 DOM 依赖"。
- **没有做**：微信开发者工具里的实际运行、真机预览、真实的音频播放、安全区与胶囊按钮的真机排版、`getClipboardData` 在真机上的系统提示。这些需要在开发者工具或手机上确认。
