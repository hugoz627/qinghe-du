import type { EventDef } from '../story';
import { EVENTS_A } from './events_a';
import { EVENTS_B } from './events_b';
import { EVENTS_C } from './events_c';

const NOTICE: EventDef = {
  id: 'notice', title: '告示', category: 'chain', weight: 0, cooldown: 0, chainOnly: true, cond: [],
  pages: ['……'], choices: [{ id: 'ok', label: '知道了', effects: [], result: '' }],
};

export const EVENTS: EventDef[] = [NOTICE, ...EVENTS_A, ...EVENTS_B, ...EVENTS_C];
export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
/** 其他模块（节庆）追加的事件 */
export function registerEvents(list: EventDef[]): void {
  for (const e of list) if (!EVENT_BY_ID[e.id]) { EVENTS.push(e); EVENT_BY_ID[e.id] = e; }
}
