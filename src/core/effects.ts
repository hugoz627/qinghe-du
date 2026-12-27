import { dateOf } from './calendar';
import { COLLECT_NAMES, GOOD_BY_ID, goodName } from './data/goods';
import { chance, randInt } from './rng';
import type { Choice, ChainNext, Cond, Effect, StoryDef } from './story';
import { addItem, addLog, buildingLevel, clamp, itemCount, takeItem } from './state';
import type { GameState } from './types';

export function evalCond(st: GameState, c: Cond): boolean {
  switch (c.k) {
    case 'season': return c.in.includes(dateOf(st.day).season);
    case 'weather': return c.in.includes(st.weather);
    case 'chapterGte': return st.chapter >= c.v;
    case 'chapterLte': return st.chapter <= c.v;
    case 'popGte': return st.pop >= c.v;
    case 'moraleLte': return st.morale <= c.v;
    case 'moraleGte': return st.morale >= c.v;
    case 'coinGte': return st.coin >= c.v;
    case 'building': return buildingLevel(st, c.id) >= c.lv;
    case 'flag': return (!!st.flags[c.id]) === (c.has ?? true);
    case 'resident': return st.residents[c.id]?.present === (c.present ?? true);
    case 'trustGte': return (st.residents[c.id]?.trust ?? 0) >= c.v;
    case 'hasCrop': return st.plots.some((p) => p.crop);
    case 'hasItem': return itemCount(st, c.id) >= c.n;
    case 'yearGte': return dateOf(st.day).year >= c.v;
  }
}
export const evalAll = (st: GameState, cs: Cond[] | undefined) => !cs || cs.every((c) => evalCond(st, c));

/** 收藏品只发一次；返回是否是首次获得 */
export function grantCollect(st: GameState, id: string): boolean {
  if (st.festival.collection[id] !== undefined) return false;
  st.festival.collection[id] = st.day;
  addLog(st, `得到收藏：${COLLECT_NAMES[id] ?? id}`);
  return true;
}

export function applyEffect(st: GameState, e: Effect): string | null {
  switch (e.k) {
    case 'coin': st.coin = Math.max(0, st.coin + e.v); return null;
    case 'item':
      if (e.v >= 0) addItem(st, e.id, e.v);
      else takeItem(st, e.id, Math.min(-e.v, itemCount(st, e.id)));
      return null;
    case 'morale': st.morale = clamp(st.morale + e.v, 0, 100); return null;
    case 'fame': st.fame = Math.max(0, st.fame + e.v); return null;
    case 'trust': { const r = st.residents[e.who]; if (r) r.trust = clamp(r.trust + e.v, 0, 100); return null; }
    case 'flag': st.flags[e.id] = e.v ?? true; return null;
    case 'fert': for (const p of st.plots) if (p.cleared) p.fert = clamp(p.fert + e.v, 0, 100); return null;
    case 'damage': {
      let n = 0;
      for (const p of st.plots) if (p.cleared && p.crop && chance(st, e.pct)) { p.crop = null; p.growth = 0; n++; }
      if (n) addLog(st, `${n} 块田的作物受了损失`);
      return null;
    }
    case 'pop': st.pop = Math.max(0, st.pop + e.v); return null;
    case 'learning': st.learning += e.v; return null;
    case 'price': st.priceMods.push({ target: e.target, mult: e.mult, until: st.day + e.days, reason: e.reason }); return null;
    case 'order':
      st.orders.push({ id: st.orderSeq++, who: e.who, item: e.item, n: e.n, deadline: st.day + e.days, reward: e.reward, fame: 2 });
      return null;
    case 'collect': return grantCollect(st, e.id) ? e.id : null;
  }
}
export function applyEffects(st: GameState, es: Effect[]): void { for (const e of es) applyEffect(st, e); }

export function canChoose(st: GameState, c: Choice): boolean {
  if (!evalAll(st, c.cond)) return false;
  if (c.need?.coin && st.coin < c.need.coin) return false;
  if (c.need?.items) for (const [k, v] of Object.entries(c.need.items)) if (itemCount(st, k) < v) return false;
  return true;
}
export function needText(c: Choice): string {
  const parts: string[] = [];
  if (c.need?.coin) parts.push(`${c.need.coin} 文`);
  if (c.need?.items) for (const [k, v] of Object.entries(c.need.items)) parts.push(`${goodName(k)}×${v}`);
  return parts.length ? '需要：' + parts.join('、') : '';
}

/** 执行选项：扣费、应用后果、登记连锁。返回结果文本。 */
export function resolveChoice(st: GameState, story: StoryDef, choiceId: string): string {
  const c = story.choices.find((x) => x.id === choiceId);
  if (!c) throw new Error(`没有这个选项：${story.id}/${choiceId}`);
  if (!canChoose(st, c)) throw new Error('条件不满足');
  if (c.need?.coin) st.coin -= c.need.coin;
  if (c.need?.items) for (const [k, v] of Object.entries(c.need.items)) takeItem(st, k, v);
  applyEffects(st, c.effects);
  st.choices[story.id] = c.id;
  if (c.next) {
    const list: ChainNext[] = Array.isArray(c.next) ? c.next : [c.next];
    for (const n of list) {
      if (n.p !== undefined && !chance(st, n.p)) continue;
      st.events.chain.push({ id: n.id, due: st.day + Math.max(0, n.delay) + (n.delay > 0 ? randInt(st, 0, 1) : 0), step: n.step ?? 1 });
    }
  }
  return c.result;
}
void GOOD_BY_ID;
