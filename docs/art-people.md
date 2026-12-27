# 人物插画接入

人物是原创的水墨线条 + 水彩淡染插画。游戏按居民 id 取图；**缺图时界面退回代码绘制的人物**，所以没有图、少几张图都能构建和运行。

## 目录与清单

```
art/people/
  manifest.json
  <id>/full.png      全身立绘（透明底）
  <id>/bust.png      胸像（头、帽、发髻完整，齐肩）
  <id>/…             地图小人帧（可选，见下）
```

`<id>`：`tianbo ashi hantie lugui liu qin shen`，主角是 `guanshi`（源文件名 `steward`）。

```jsonc
{ "version": 1, "people": { "tianbo": {
  "full": "tianbo/full.png",                 // 也可以是 {"calm": "...", "smile": "..."}
  "bust": "tianbo/bust.png",
  "faces": "right",                          // 图中人物默认朝向
  "foot": [0.5, 0.985],                      // 脚底在图内的位置（比例）
  "map": {                                   // 地图小人（可选；没有时用 full 缩小凑数）
    "idle": ["tianbo/map-idle.png"],
    "walk": ["tianbo/map-walk-1.png", "…"],  // 多帧按步频循环；只有 1 帧则用起伏/摆动表现
    "work": ["tianbo/map-work.png"],
    "rest": ["tianbo/map-rest.png"]
  } } } }
```

## 从扫描图到透明底

`node scripts/cutout-people.mjs <源目录>`：读 `<id>.jpg`（浅灰纸底），抠成透明底的 `full.png`，按头肩裁出 `bust.png`，并更新 `manifest.json`。只读源目录。

- 从图边洪水填充"纸底色"；被墨线围住、颜色略不同的地方（白胡子）保留；发丝间、锄柄与手臂间只在整块几乎等于纸底时才算背景。
- 脚下的淡影去掉（游戏里画自己的影子）；贴边的纸色毛边剥两圈，边缘按纸底色反推去灰边。
- 胸像以头肩为准：头顶 = 自上而下第一行连续不透明段 ≥ 画面宽 5%（竹篙、锤柄、发髻尖都比这细）。

## 地图小人的动作图

`node scripts/cutout-poses.mjs <poses 目录>`：读 `<id>-sheetN.jpg`（动作表，全部朝右）和 `<id>-pass.jpg`（单独一张的"双脚交错"）。
sheet4 = 站、跨步、干活、坐；sheet5 = 站、跨步、交错、干活、坐；sheet6 = 站、跨步×3、干活、坐（三张跨步只取第一张）。
抠成透明底后按列切开（取 N-1 个最宽的整列空隙），交错步单张按"头到脚"高度对齐缩放，所有帧放进同一个画布（脚在底、躯干重心在中线），
写出 `map-idle / map-walk-1（跨步）/ map-walk-2（交错）/ map-work / map-rest.png`，并在清单里写 `mapScale`（画布高 ÷ 站立头到脚的高）。

走路按**路程**换帧：每走 0.2 倍身高换一个半步（跨步 ↔ 交错），身体在交错时最高，所以脚不滑（`walkPhase`，有单测）。
没有动作图时，地图小人用全身图缩小凑数。

## 构建

`scripts/art-lib.mjs` 三个构建共用：校验清单，把图缩到各用途的最大尺寸（全身 900×1200、胸像 480、地图帧 220×260），压成调色板 PNG（保留透明），缓存在 `node_modules/.cache/qinghe-art`，并打印压缩前后的总量。

| 构建 | 怎么带图 |
|---|---|
| 网页 | Vite 的 `import.meta.glob` 收集 `art/people/**/*.png`，进 `dist/web/assets` |
| 单文件离线版 | 压缩后以 data URI 内嵌进 html（`__QH_ART__`） |
| 微信小游戏 | 复制到 `dist/wechat/art/people/`；代码 + 图 > 3.2 MB 时自动改放进名为 `art` 的分包，运行时先 `wx.loadSubpackage` 再加载 |

微信官方限制：整包 ≤ 30 MB，主包 ≤ 4 MB，单个普通分包不限大小（[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)、[分包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)）。预算：主包留 20% 余量（3.2 MB），插画超过 24 MB 构建报错。

## 运行时

`src/ui/gfx/portraits.ts`：按 id 懒加载、缓存；加载未完成或缺图都返回 null，调用方退回代码画法。缩小用逐级对半，缩好的图进精灵缓存。`people.ts` 里：

- `drawFigure`：h ≥ 110 用全身立绘（轻微呼吸）；更小用地图帧（走路起伏、干活摆动、转身压扁），没有地图帧就用全身图缩小；
- `drawPortraitCard`：胸像放进圆角卡，帽和发髻可以探出上沿。

小镇里的人由 `scenes/folk.ts` 模拟：沿主街走、转身、随机停一停、做工人站在自家门前、歇着的围井边、两人对向走来会停下互相面对说几句（气泡）。
