// 场景插画清单：建筑（三档）、树木与小品（按季节套）、背景、地面纹理。纯数据与校验，不碰 DOM。
// 缺哪样就退回代码画法，所以清单可以只有一部分。
export interface TierArt {
  file: string;
  /** 设计宽高（设计单位：和代码画的建筑同一坐标系，最宽的一档约 120） */
  w: number; h: number;
  /** 落脚点（图内比例）；建筑底边中点在这里 */
  foot: [number, number];
  /** 门：[门中心 x 比例, 门底 y 比例, 门高比例]，工人站这儿、春联贴这儿 */
  door: [number, number, number];
  /** 门的位置是核对过的：春节才在门两侧贴春联（不确定位置的只挂灯笼） */
  couplets: boolean;
}
export interface BuildingArt { tiers: TierArt[] }
export interface PropArt { file: string; w: number; h: number; foot: [number, number] }
export const SOIL_KINDS = ['dry', 'wet', 'fert', 'wild'] as const;
export type SoilKind = (typeof SOIL_KINDS)[number];
export const CROP_STAGES = 4;
export const TREE_KINDS = ['camphor', 'willow', 'pine', 'plum', 'bamboo', 'haystack', 'well'] as const;
export type TreeKind = (typeof TREE_KINDS)[number];
export const SEASON_SETS = ['base', 'autumn', 'winter'] as const;
export type SeasonSet = (typeof SEASON_SETS)[number];
export const GROUND_KINDS = ['grass', 'road', 'water', 'stone'] as const;
export type GroundKind = (typeof GROUND_KINDS)[number];
export interface SceneryManifest {
  buildings: Record<string, BuildingArt>;
  props: Partial<Record<SeasonSet, Partial<Record<TreeKind, PropArt>>>>;
  bg: Record<string, string>;
  ground: Partial<Record<GroundKind, string>>;
  /** 作物：每种 4 个阶段的图（出苗、幼苗、长成、成熟） */
  crops: Record<string, PropArt[]>;
  /** 田块：干、湿、肥、荒，每张正好盖住一格田（正方形） */
  soil: Partial<Record<SoilKind, string>>;
  /** 节日装饰小件（灯笼、春联、窗花、烟花……），按名字取 */
  fest: Record<string, PropArt>;
}
export type SceneryRole = 'bld' | 'prop' | 'bg' | 'tex' | 'crop' | 'soil' | 'fest';

const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : d);
const pair = (v: unknown, d: [number, number]): [number, number] => (Array.isArray(v) && v.length >= 2 && v.every((n) => typeof n === 'number') ? [v[0], v[1]] : d);

export function normalizeScenery(raw: unknown): SceneryManifest {
  const out: SceneryManifest = { buildings: {}, props: {}, bg: {}, ground: {}, crops: {}, soil: {}, fest: {} };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  for (const [id, v] of Object.entries((r.buildings ?? {}) as Record<string, unknown>)) {
    const tiers = ((v as { tiers?: unknown[] })?.tiers ?? []).flatMap((t): TierArt[] => {
      const o = t as Record<string, unknown>;
      if (!o || typeof o.file !== 'string' || !o.file) return [];
      const d = Array.isArray(o.door) && o.door.length >= 3 && o.door.every((n) => typeof n === 'number') ? ([o.door[0], o.door[1], o.door[2]] as [number, number, number]) : ([0.3, 0.88, 0.36] as [number, number, number]);
      return [{ file: o.file, w: num(o.w, 100), h: num(o.h, 80), foot: pair(o.foot, [0.5, 0.92]), door: d, couplets: o.couplets === true }];
    });
    if (tiers.length) out.buildings[id] = { tiers };
  }
  for (const set of SEASON_SETS) {
    const src = ((r.props ?? {}) as Record<string, unknown>)[set] as Record<string, unknown> | undefined;
    if (!src) continue;
    const m: Partial<Record<TreeKind, PropArt>> = {};
    for (const k of TREE_KINDS) { const o = src[k] as Record<string, unknown> | undefined; if (o && typeof o.file === 'string' && o.file) m[k] = { file: o.file, w: num(o.w, 60), h: num(o.h, 64), foot: pair(o.foot, [0.5, 0.88]) }; }
    if (Object.keys(m).length) out.props[set] = m;
  }
  for (const [k, v] of Object.entries((r.bg ?? {}) as Record<string, unknown>)) if (typeof v === 'string' && v) out.bg[k] = v;
  for (const k of GROUND_KINDS) { const v = ((r.ground ?? {}) as Record<string, unknown>)[k]; if (typeof v === 'string' && v) out.ground[k] = v; }
  const propOf = (v: unknown, dh: number): PropArt | null => { const o = v as Record<string, unknown> | undefined; return o && typeof o.file === 'string' && o.file ? { file: o.file, w: num(o.w, dh), h: num(o.h, dh), foot: pair(o.foot, [0.5, 0.9]) } : null; };
  for (const [id, v] of Object.entries((r.crops ?? {}) as Record<string, unknown>)) {
    const list = Array.isArray(v) ? v.map((x) => propOf(x, 40)) : [];
    if (list.length >= CROP_STAGES && list.every((x) => x)) out.crops[id] = list.slice(0, CROP_STAGES) as PropArt[];
  }
  for (const k of SOIL_KINDS) { const v = ((r.soil ?? {}) as Record<string, unknown>)[k]; if (typeof v === 'string' && v) out.soil[k] = v; }
  for (const [k, v] of Object.entries((r.fest ?? {}) as Record<string, unknown>)) { const p = propOf(v, 24); if (p) out.fest[k] = p; }
  return out;
}
/** 路径 → 用途（决定压缩时的最大尺寸与格式） */
export function sceneryRoles(m: SceneryManifest): Map<string, SceneryRole> {
  const s = new Map<string, SceneryRole>();
  for (const b of Object.values(m.buildings)) for (const t of b.tiers) s.set(t.file, 'bld');
  for (const set of Object.values(m.props)) for (const p of Object.values(set ?? {})) if (p) s.set(p.file, 'prop');
  for (const p of Object.values(m.bg)) s.set(p, 'bg');
  for (const p of Object.values(m.ground)) if (p) s.set(p, 'tex');
  for (const list of Object.values(m.crops)) for (const c of list) s.set(c.file, 'crop');
  for (const p of Object.values(m.soil)) if (p) s.set(p, 'soil');
  for (const f of Object.values(m.fest)) s.set(f.file, 'fest');
  return s;
}
/** 树木取哪一套：春夏用 base；秋用 autumn，冬与春节用 winter；没有对应套就退回 base（由调用方叠色） */
export function seasonSetFor(m: SceneryManifest, season: number, festive: boolean): { set: SeasonSet; native: boolean } {
  const want: SeasonSet = festive || season === 3 ? 'winter' : season === 2 ? 'autumn' : 'base';
  if (m.props[want]) return { set: want, native: true };
  return { set: 'base', native: want === 'base' };
}
/** 建筑等级 → 档（1/3/5 级对应三档） */
export const tierIndex = (L: number): 0 | 1 | 2 => (L >= 5 ? 2 : L >= 3 ? 1 : 0);
