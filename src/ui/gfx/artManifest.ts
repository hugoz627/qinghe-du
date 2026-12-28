// 人物插画清单：纯数据与校验，不碰 DOM。图片从哪来（网页 URL / 内嵌 / 微信本地文件）由各端注入。
export const ART_POSES = ['idle', 'walk', 'work', 'rest'] as const;
export type ArtPose = (typeof ART_POSES)[number];
export type ExprMap = Record<string, string>;
export interface PersonArt {
  /** 全身立绘：路径，或"表情→路径"（至少有 calm 或任一项） */
  full?: ExprMap;
  /** 胸像 */
  bust?: ExprMap;
  /** 地图小人各姿势的帧序列 */
  map: Partial<Record<ArtPose, string[]>>;
  /** 图中人物默认朝向 */
  faces: 'left' | 'right';
  /** 脚底（立绘/小人）在图内的位置，比例 [x, y]，默认 [0.5, 0.97] */
  foot: [number, number];
  /** 地图帧画布高 ÷ 站立时头到脚的高：画地图小人时 h 乘上它，才是"人高 h" */
  mapScale: number;
}
export type ArtManifest = Record<string, PersonArt>;

const asExprMap = (v: unknown): ExprMap | undefined => {
  if (typeof v === 'string' && v) return { calm: v };
  if (v && typeof v === 'object') {
    const out: ExprMap = {};
    for (const [k, p] of Object.entries(v as Record<string, unknown>)) if (typeof p === 'string' && p) out[k] = p;
    return Object.keys(out).length ? out : undefined;
  }
  return undefined;
};
const asFrames = (v: unknown): string[] | undefined => {
  const list = typeof v === 'string' ? [v] : Array.isArray(v) ? v : [];
  const out = list.filter((x): x is string => typeof x === 'string' && !!x);
  return out.length ? out : undefined;
};

/** 把清单原文规整成内部格式；任何不合格的项都忽略（不抛错，缺图就退回代码画法）。 */
export function normalizeManifest(raw: unknown): ArtManifest {
  const out: ArtManifest = {};
  const people = (raw && typeof raw === 'object' ? (raw as { people?: unknown }).people : null) as Record<string, unknown> | null;
  if (!people || typeof people !== 'object') return out;
  for (const [id, v] of Object.entries(people)) {
    if (!v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    const map: PersonArt['map'] = {};
    const m = (o.map && typeof o.map === 'object' ? o.map : {}) as Record<string, unknown>;
    for (const pose of ART_POSES) { const f = asFrames(m[pose]); if (f) map[pose] = f; }
    const full = asExprMap(o.full), bust = asExprMap(o.bust);
    if (!full && !bust && !Object.keys(map).length) continue;
    const foot = Array.isArray(o.foot) && o.foot.length === 2 && o.foot.every((n) => typeof n === 'number') ? ([o.foot[0], o.foot[1]] as [number, number]) : ([0.5, 0.97] as [number, number]);
    const mapScale = typeof o.mapScale === 'number' && o.mapScale > 0.2 && o.mapScale < 5 ? o.mapScale : 1;
    out[id] = { full, bust, map, faces: o.faces === 'left' ? 'left' : 'right', foot, mapScale };
  }
  return out;
}
/** 清单里引用的全部文件路径（去重） */
export function manifestFiles(m: ArtManifest): string[] {
  const s = new Set<string>();
  for (const a of Object.values(m)) {
    for (const e of [a.full, a.bust]) if (e) Object.values(e).forEach((p) => s.add(p));
    for (const fr of Object.values(a.map)) fr?.forEach((p) => s.add(p));
  }
  return [...s];
}
/** 按表情取图：先取指定表情，再 calm，再任意一张 */
export function pickExpr(e: ExprMap | undefined, expr: string): string | undefined {
  if (!e) return undefined;
  return e[expr] ?? e.calm ?? Object.values(e)[0];
}
/** 某姿势的帧序列；缺这个姿势就退到 idle，再退到任意姿势 */
export function framesFor(a: PersonArt, pose: ArtPose): string[] | undefined {
  return a.map[pose] ?? a.map.idle ?? Object.values(a.map)[0];
}

/** 步频与路程挂钩：每走 0.2 倍身高换一个半步（跨步↔交错），脚不滑。frac 是这半步里走了多少（0~1）。 */
export function walkPhase(step: number, h: number, n: number): { idx: number; frac: number } {
  const sp = Math.max(0, step) / (0.2 * h), f = Math.floor(sp);
  return { idx: n > 1 ? f % n : 0, frac: sp - f };
}

/** 路径 → 用途 */
export function manifestRoles(m: ArtManifest): Map<string, 'full' | 'bust' | 'map'> {
  const r = new Map<string, 'full' | 'bust' | 'map'>();
  for (const a of Object.values(m)) {
    for (const [role, e] of [['full', a.full], ['bust', a.bust]] as const) if (e) for (const p of Object.values(e)) r.set(p, role);
    for (const fr of Object.values(a.map)) for (const p of fr ?? []) r.set(p, 'map');
  }
  return r;
}
