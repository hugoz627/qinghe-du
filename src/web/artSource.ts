/// <reference types="vite/client" />
// 网页端的插画来源：Vite 构建时由 import.meta.glob 收集 art/people 下的图；单文件版由构建脚本把图以 data URI 内嵌（__QH_ART__）。
// 没有图时返回 null，游戏退回代码画法。
import type { ArtSource } from '../ui/gfx/portraits';

declare const __QH_ART__: { manifest: unknown; files: Record<string, string> } | undefined;

export function webArtSource(): ArtSource | null {
  if (typeof __QH_ART__ !== 'undefined' && __QH_ART__) {
    const d = __QH_ART__;
    return { manifest: d.manifest, url: (p) => d.files[p] ?? '' };
  }
  try {
    const urls = import.meta.glob('/art/people/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
    const mfs = import.meta.glob('/art/people/manifest.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    const manifest = mfs['/art/people/manifest.json'];
    if (!manifest || !Object.keys(urls).length) return null;
    return { manifest, url: (p) => urls['/art/people/' + p] ?? '' };
  } catch { return null; }
}
