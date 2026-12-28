/// <reference types="vite/client" />
// 网页端的插画来源：Vite 构建时由 import.meta.glob 收集 art/people、art/scenery 下的图；
// 单文件版由构建脚本把图以 data URI 内嵌（__QH_ART__）。没有图时返回 null，游戏退回代码画法。
import type { ArtSource } from '../ui/gfx/portraits';

declare const __QH_ART__: { people: { manifest: unknown; files: Record<string, string> } | null; scenery: { manifest: unknown; files: Record<string, string> } | null } | undefined;

export function webArtSources(): { people: ArtSource | null; scenery: ArtSource | null } {
  if (typeof __QH_ART__ !== 'undefined' && __QH_ART__) {
    const mk = (d: { manifest: unknown; files: Record<string, string> } | null): ArtSource | null => (d ? { manifest: d.manifest, url: (p) => d.files[p] ?? '' } : null);
    return { people: mk(__QH_ART__.people), scenery: mk(__QH_ART__.scenery) };
  }
  try {
    const peopleUrls = import.meta.glob('/art/people/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
    const peopleMf = import.meta.glob('/art/people/manifest.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    const sceneUrls = import.meta.glob('/art/scenery/**/*.{png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
    const sceneMf = import.meta.glob('/art/scenery/manifest.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    const mk = (root: string, urls: Record<string, string>, mf: unknown): ArtSource | null => (mf && Object.keys(urls).length ? { manifest: mf, url: (p) => urls[root + p] ?? '' } : null);
    return { people: mk('/art/people/', peopleUrls, peopleMf['/art/people/manifest.json']), scenery: mk('/art/scenery/', sceneUrls, sceneMf['/art/scenery/manifest.json']) };
  } catch { return { people: null, scenery: null }; }
}
