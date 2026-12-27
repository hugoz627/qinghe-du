import { RESIDENT_BY_ID, RESIDENTS } from './data/residents';
import { BUILDING_BY_ID } from './data/buildings';
import { buildingLevel, buildingLevelSum, clamp, presentResidents } from './state';
import type { GameState, Skill } from './types';

export const MAX_RESIDENT_LEVEL = 10;

/** 居民在某项专长上的有效值：基础 + 专长加成 + 等级 */
export function skillOf(st: GameState, id: string, skill: Skill): number {
  const def = RESIDENT_BY_ID[id];
  const rs = st.residents[id];
  if (!def || !rs) return 0;
  const base = def.skill === skill ? 2 : 0.5;
  return base + (def.skillBonus[skill] ?? 0) * 0.5 + (rs.level - 1) * 0.35;
}
/** 速度系数：1 + 专长×0.12 */
export function workFactor(st: GameState, id: string, skill: Skill): number {
  return 1 + skillOf(st, id, skill) * 0.12;
}
export function residentAt(st: GameState, post: string): string | null {
  for (const id of presentResidents(st)) if (st.residents[id].post === post) return id;
  return null;
}
export function farmers(st: GameState): string[] {
  return presentResidents(st).filter((id) => st.residents[id].post === 'farm');
}
export function levelUpCost(st: GameState, id: string): number {
  const lv = st.residents[id].level;
  const discount = 1 - 0.05 * buildingLevel(st, 'school');
  return Math.round(25 * lv * lv * discount);
}
export function trainResident(st: GameState, id: string): boolean {
  const rs = st.residents[id];
  if (!rs || !rs.present || rs.level >= MAX_RESIDENT_LEVEL) return false;
  const cost = levelUpCost(st, id);
  if (st.coin < cost) return false;
  st.coin -= cost;
  rs.level++;
  return true;
}
export function canAssign(st: GameState, id: string, post: string): boolean {
  const rs = st.residents[id];
  if (!rs || !rs.present) return false;
  if (post === 'farm') return true;
  const def = BUILDING_BY_ID[post];
  if (!def || !def.post) return false;
  return buildingLevelSum(st, post) > 0;
}
export function assign(st: GameState, id: string, post: string | null): boolean {
  const rs = st.residents[id];
  if (!rs || !rs.present) return false;
  if (post === null) { rs.post = null; return true; }
  if (!canAssign(st, id, post)) return false;
  if (post !== 'farm') {
    for (const other of presentResidents(st)) if (other !== id && st.residents[other].post === post) st.residents[other].post = null;
  } else if (farmers(st).length >= 4 && rs.post !== 'farm') return false;
  rs.post = post;
  return true;
}
export function postName(post: string | null): string {
  if (!post) return '闲居';
  if (post === 'farm') return '下田';
  return '坐镇' + (BUILDING_BY_ID[post]?.name ?? post);
}
export function residentIds(): string[] { return RESIDENTS.map((r) => r.id); }
export function gainTrust(st: GameState, id: string, v: number): void {
  const rs = st.residents[id];
  if (rs) rs.trust = clamp(rs.trust + v, 0, 100);
}
