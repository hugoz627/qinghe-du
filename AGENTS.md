# AGENTS.md —— 给在这个仓库里干活的智能体

《青禾渡》：原创古风种田经营小城游戏。TypeScript，Canvas 2D，网页 + 微信小游戏双端。设计见 `docs/design.md`。

## 硬规矩

1. **原创**：不复刻任何已有游戏，不使用其名称、图片、文案、数值。美术用代码绘制，音乐音效程序合成。
2. **公开仓库**：提交作者用仓库已配置的 noreply 邮箱，不改 git 配置，不加带真实邮箱的 `Co-authored-by`。不提交密钥、真实 appid、本机路径、用户名、个人信息。微信 appid 只写 `touristappid`。推送前扫描全部提交（`npm run scan` 之类的检查在 CI 里也跑）。
3. **体验模式隔离**：所有体验功能只在 `src/core/trial.ts`，且首行 `assertTrial(state)`。不要在别处绕过。两个存档槽不共用。
4. **核心逻辑纯净**：`src/core`、`src/audio` 不得引用 `window`、`document`、`wx`、`Intl` 的农历能力。随机一律用存档内的种子状态（`src/core/rng.ts`），不要 `Math.random()`。
5. **本机资源有限**（2 核 8 GB）：不要并行开多个测试/构建进程；Playwright 只开 1 个 worker。

## 常用命令

```
npm run dev          # 开发服务器
npm run typecheck    # 两套 tsconfig：core(无 DOM) 与整体
npm test             # vitest
npm run build        # web + 单文件离线版 + 微信小游戏
npm run test:e2e     # Playwright（本机用 msedge，CI 用 chromium）
```

## 约定

- 文案是中文，古风但不拽文；人物有来历，任务有前因后果。不写"点一下领奖"。
- 数据改动放 `src/core/data/`，逻辑放别处；加事件/节庆优先改数据。
- 新增游戏状态字段要同步 `save.ts` 的迁移与测试。
- UI 是即时模式 Canvas：每帧重绘，按钮在绘制时检测点击。需要被测试点到的按钮请给稳定的文字标签。
- 微信端：主包 ≤ 4 MB（官方限制），不使用 DOM；音频走 WAV 文件 + InnerAudioContext。
