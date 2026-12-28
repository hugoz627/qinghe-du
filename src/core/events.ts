import { EVENTS, EVENT_BY_ID } from './data/events';
import { canChoose, evalAll, resolveChoice } from './effects';
import { chance, weightedPick } from './rng';
import { addLog } from './state';
import type { EventDef, StoryDef } from './story';
import type { GameState, PendingEvent } from './types';

export const EVENT_CHANCE = 0.28;
export const MAX_PENDING = 3;
export const AUTO_RESOLVE_DAYS = 4;

export function eventDef(id: string): EventDef | undefined { return EVENT_BY_ID[id]; }

export function eligibleEvents(st: GameState): EventDef[] {
  return EVENTS.filter((e) =>
    !e.chainOnly &&
    (st.events.cooldown[e.id] ?? -1) <= st.day &&
    !(e.once && st.events.seen[e.id]) &&
    !st.events.pending.some((p) => p.id === e.id) &&
    evalAll(st, e.cond));
}

export function pushPending(st: GameState, id: string, step = 0, data?: PendingEvent['data']): PendingEvent {
  const def = EVENT_BY_ID[id];
  const pe: PendingEvent = { uid: st.events.uid++, id, step, since: st.day, data };
  st.events.pending.push(pe);
  if (def) st.events.cooldown[id] = st.day + def.cooldown;
  st.events.seen[id] = (st.events.seen[id] ?? 0) + 1;
  return pe;
}

/** 立即触发某个事件（体验模式的活动面板、测试都用它） */
export function triggerEvent(st: GameState, id: string, data?: PendingEvent['data']): PendingEvent | null {
  if (!EVENT_BY_ID[id]) return null;
  return pushPending(st, id, 0, data);
}

/** 每日：先处理到期的连锁后续，再按概率抽一个随机事件 */
export function dailyEvents(st: GameState): void {
  const due = st.events.chain.filter((c) => c.due <= st.day);
  if (due.length) {
    st.events.chain = st.events.chain.filter((c) => c.due > st.day);
    for (const c of due) if (EVENT_BY_ID[c.id]) pushPending(st, c.id, c.step, c.data);
  }
  if (st.events.pending.length >= MAX_PENDING) return;
  if (st.day < 5) return;
  if (!chance(st, EVENT_CHANCE)) return;
  const pool = eligibleEvents(st);
  const e = weightedPick(st, pool, (x) => x.weight);
  if (e) pushPending(st, e.id);
}

export function storyOf(st: GameState, pe: PendingEvent): StoryDef {
  const def = EVENT_BY_ID[pe.id];
  if (!def) throw new Error(`未知事件 ${pe.id}`);
  if (pe.data && typeof pe.data.text === 'string') {
    return { ...def, title: typeof pe.data.title === 'string' ? pe.data.title : def.title, pages: String(pe.data.text).split('\n') };
  }
  return def;
}

export function resolveEvent(st: GameState, uid: number, choiceId: string): string {
  const i = st.events.pending.findIndex((p) => p.uid === uid);
  if (i < 0) throw new Error('这个事件已经处理过了');
  const pe = st.events.pending[i];
  const story = storyOf(st, pe);
  const result = resolveChoice(st, story, choiceId);
  st.events.pending.splice(i, 1);
  st.stats.eventsSeen++;
  addLog(st, `${story.title}：${result.split('\n')[0].slice(0, 40)}`);
  return result;
}

/** 搁置太久的事件按最后一个可选项（约定为"不理会/最保守"）处理 */
export function autoResolveStale(st: GameState): void {
  for (const pe of [...st.events.pending]) {
    if (st.day - pe.since < AUTO_RESOLVE_DAYS) continue;
    const story = storyOf(st, pe);
    const pick = [...story.choices].reverse().find((c) => canChoose(st, c) && !c.need);
    if (pick) resolveEvent(st, pe.uid, pick.id);
    else st.events.pending = st.events.pending.filter((p) => p.uid !== pe.uid);
  }
}
