import type { EventDef } from '../story';

export const EVENTS: EventDef[] = [];
export const EVENT_BY_ID: Record<string, EventDef> = {};
export function registerEvents(list: EventDef[]): void {
  for (const e of list) { if (!EVENT_BY_ID[e.id]) { EVENTS.push(e); EVENT_BY_ID[e.id] = e; } }
}
registerEvents([
  {
    id: 'notice', title: '告示', category: 'chain', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['……'], choices: [{ id: 'ok', label: '知道了', effects: [], result: '你把这件事记在了账本上。' }],
  },
]);
