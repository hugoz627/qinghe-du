# 青禾渡

原创古风种田经营小城游戏，网页和微信小游戏双端可玩。

渡口边的小镇荒了十年。你是新到任的渡口管事，开荒、修渠、通商，把它重新养活。

- 正式 / 体验两种模式，存档完全隔离；体验模式资源无限、建造即成、可倍速、跳季节、一键满级
- 五章主线，七位有来历的居民各有三段个人故事
- 39 个随机事件（含 5 条多步连锁）、三种限时小活动
- 按真实日期开启的节庆：春节（腊月廿三到正月十五，分日推进、四个小玩法、十四件收藏）、清明、端午、中秋
- 人物、剧情、美术、音乐音效均为原创：画面由代码绘制，音乐音效由程序合成，没有外部素材
- 没有充值、没有广告、没有抽卡

## 试玩

**网页（最省事）**

```bash
npm ci
npm run build:web
npx vite preview          # 打开提示的地址；手机竖屏优先，电脑也能玩
```

开发时用 `npm run dev`。

**单文件离线版**：`npm run build:single`，得到 `dist/qinghe-du-offline.html`，双击用浏览器打开即可（存档放在浏览器本地存储里）。每次 CI 也会把它作为构建产物上传。

**微信小游戏**：`npm run build:wechat`，得到 `dist/wechat/`，用微信开发者工具导入。步骤见 [docs/wechat.md](docs/wechat.md)。

## 开发

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | 核心（无 DOM）与整体两套类型检查 |
| `npm test` | 单元、数值模拟、存档、体验隔离、农历、事件、节庆、微信冒烟（模拟 wx） |
| `npm run build` | 网页 + 单文件离线版 + 微信小游戏 |
| `npm run test:e2e` | Playwright 网页端到端（手机竖屏视口） |
| `npm run scan` | 扫描密钥、真实 appid、本机路径、提交身份 |

设计见 [docs/design.md](docs/design.md)，给智能体的约定见 [AGENTS.md](AGENTS.md)。

## 说明

- 游戏名集中在 `src/core/brand.ts`，改一处即可。
- 农历换算不依赖 `Intl`：`scripts/gen-lunar-table.mjs` 用天文算法生成 1990–2100 年的速查表，测试对照已公布的春节日期（2020–2036）。
- 微信端在 Node 里用模拟的 `wx` 做了冒烟测试，**没有**在真实的微信开发者工具或真机上验证，详见 [docs/wechat.md](docs/wechat.md)。

## 截图（手机竖屏 390×844，网页版；`node scripts/docs-shots.mjs` 从真实游戏里生成）

| 标题 | 农田 | 小镇 | 春节雪夜 |
|---|---|---|---|
| ![](docs/screenshots/01-title.png) | ![](docs/screenshots/03-farm.png) | ![](docs/screenshots/04b-town.png) | ![](docs/screenshots/09-town-spring.png) |

| 居民 | 集市 | 春联小测 | 端午 |
|---|---|---|---|
| ![](docs/screenshots/05-people.png) | ![](docs/screenshots/11-market.png) | ![](docs/screenshots/08-couplet-quiz.png) | ![](docs/screenshots/15-fest-duanwu.png) |

电脑宽屏（1280×800）：

![](docs/screenshots/10-desktop.png)

画风规范见 [docs/art.md](docs/art.md)。
更多见 [docs/screenshots](docs/screenshots)。
