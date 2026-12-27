# 人物插画（原创）

这里放《青禾渡》七位居民和主角管事的插画。**没有图也能运行**：缺图时界面退回代码绘制的人物。

- 目录：`art/people/<id>/…png`，`<id>` 是居民 id：`tianbo ashi hantie lugui liu qin shen`，主角是 `guanshi`。
- 清单：`art/people/manifest.json`，写明每个人有哪些图（路径相对本目录）。格式见 `docs/art-people.md`。
- 一律透明底 PNG。构建时会校验清单、列出每张图的体积；单文件版内嵌，微信版带本地文件（超出主包预算则自动放进分包）。
- 没有 `manifest.json` 就是"全部缺图"，构建照常通过。
