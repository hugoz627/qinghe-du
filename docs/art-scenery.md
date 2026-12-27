# 场景插画接入

房子、树、剧情背景、标题页、地面纹理是原创的手绘水彩，和人物（见 [art-people.md](art-people.md)）统一。游戏按清单取图；**缺图时退回代码画法**，所以少几张甚至一张没有，都能构建和运行。

## 目录与清单

```
art/scenery/
  manifest.json
  building/<id>-<1|2|3>.png     建筑三档（破旧、普通、兴旺 = 1–2、3–4、5 级），透明底
  prop/<套>-<种类>.png          树木小品：套 = base（春夏）/ autumn / winter；种类 = camphor willow pine plum bamboo haystack well
  bg/<地点或 title>.jpg         竖屏背景（720×1280）
  ground/{grass,road,water,stone}.jpg   无缝平铺的地面纹理
  crop/<作物 id>-<0..3>.png     十种作物各四个阶段（出苗、幼苗、长成、成熟），透明底
  soil/{dry,wet,fert,wild}.jpg  田块：干、湿、肥、荒，一张正好盖一格田
  fest/<名>.png                 节日小件：lantern string couplet cracker window mugwort kite mooncake
```

`manifest.json` 的结构见 `src/ui/gfx/sceneryManifest.ts`（有校验与默认值，坏项会被忽略）：

```jsonc
{ "buildings": { "house": { "tiers": [
    { "file": "building/house-1.png", "w": 105, "h": 77, "foot": [0.5, 0.9],   // 设计宽高、落脚点
      "door": [0.27, 0.87, 0.38], "couplets": true } ] } },                    // 门位置，核对过才贴春联
  "props": { "base": { "camphor": { "file": "prop/base-camphor.png", "w": 60, "h": 66, "foot": [0.5, 0.86] } } },
  "bg": { "title": "bg/title.jpg", "brewery": "bg/brewery.jpg" },
  "ground": { "grass": "ground/grass.jpg" },
  "crops": { "su": [ {"file": "…"}, … 4 个阶段 ] }, "soil": { "dry": "…", "wet": "…", "fert": "…", "wild": "…" }, "fest": { "lantern": {"file": "…"} } }
```

## 入库

`node scripts/cutout-scenery.mjs <源目录> [前缀]`，只读源目录。文件名约定：

| 源文件 | 处理 |
|---|---|
| `b-<id>.jpg`（一排三档） | 抠成透明底，按列切成三档；最宽的一档定为设计宽 120（学堂、水渠、堤堰略小，免得压住邻居） |
| `p-trees.jpg` / `-autumn` / `-winter` | 七件：樟、柳、松、梅、竹、草垛、井 |
| `bg-<地点>.jpg` | 缩到 ≤ 720×1280，JPEG |
| `crop-<id>.jpg`（四个阶段）| 抠成透明底切四份；各阶段同一缩放，整株放进一格田（设计 56）里看得清。文件名 `qingcai`→`cai`、`radish`→`luo` |
| `farm-soil.jpg`（干、湿、肥、荒）| 各取中间 88%，缩成 128 的正方形 |
| `fest-props.jpg`（八件）| 抠成透明底，按用途定设计高和锚点 |
| `t-ground.jpg`（四格：草、路、水、石） | 各取中间 84%，缩到 256，与错开半格的自己交叉淡入做成**无缝**平铺，对比压到 60% |

抠图（`scripts/cutout-scenery-lib.mjs`）：
- **建筑**：从图边洪水填充纸底；白灰墙面本来就近乎纸色，所以不能整图按颜色抠。紧贴外轮廓的 4px 一圈按"离纸底多远"做柔边，去掉茅草、篱笆边上的纸色毛边。
- **树、竹、草垛、井**：整图按颜色柔性抠（叶缝、竹叶缝里的纸色一并去掉），再丢掉孤立碎点和细长碎线。
- 都按纸底色反推去白边、灰边。

## 运行时（`src/ui/gfx/scenery.ts`）

- 建筑精灵：`drawBuildingStatic` 先问插画，有就用图。**季节不另出图**：春夏近原色；秋叠暖黄；冬叠冷调 + 屋顶雪盖 + 脚下积雪；春节 = 冬的雪 + 屋角灯笼 + 核对过门位置的建筑门边贴春联、门楣横批（夜色、窗里暖光、灯笼串由小镇的节庆层叠上）。
- 树木按季节选套（有秋套/冬套用它，没有就用春夏套叠色）；秋套里的柳树仍偏绿，另补一层暖黄。
- 背景（标题、剧情）用到才加载；图没到先铺同色底，不闪回退画面；这个地点没有手绘背景才用代码画的场景。
- 依赖图的缓存（小镇底图、建筑精灵、空地小品、农田）都把 `sceneryVersion()` 放进键：一批图加载完成就整体重画一次。
- 作物：一格一整丛，根部落在格子下沿内侧并放大 1.18 倍，被格子裁住不伸到邻格；**熟了的脚下加一圈金光并闪星**，茶的成熟图和前一阶段差别小，靠它也能看出可收。田块图圆角裁一格、细线描边，湿的肥田叠一层水光，冬天叠霜。
- 节日小件：春节建筑贴手绘春联（拉伸进门两侧）、门边挂鞭炮，屋角挂手绘灯笼；顶部横幅用窗花；清明的风筝、端午的艾草菖蒲束、中秋的月饼也用手绘图（`drawFest`）。

## 构建与体量

和人物同一套：压缩后进网页、单文件（data URI）、微信（`art/scenery/`）。微信用分包：代码 + 全部插画超过 3.2 MB 就整体放进 `art` 分包（官方：整包 ≤ 30 MB，主包 ≤ 4 MB，普通分包不限），运行时先 `wx.loadSubpackage` 再加载图。
