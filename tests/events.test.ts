import { describe, it, expect } from 'vitest';
import { EVENTS, EVENT_BY_ID } from '../src/core/data/events';
import { eligibleEvents, dailyEvents, resolveEvent, storyOf, triggerEvent, autoResolveStale } from '../src/core/events';
import { canChoose, evalAll } from '../src/core/effects';
import { newGame } from '../src/core/state';
import { enterChapter, finishIntro } from '../src/core/chapters';
import { advanceDay } from '../src/core/tick';
import { GOOD_BY_ID } from '../src/core/data/goods';
import { RESIDENT_BY_ID } from '../src/core/data/residents';
import { BEATS } from '../src/core/data/stories';
import type { ChainNext } from '../src/core/story';

const realEvents = EVENTS.filter((e) => e.id !== 'notice');

describe('事件数据', () => {
  it('至少 20 个事件，覆盖天气、来客、商机、纠纷、丰歉、治安', () => {
    expect(realEvents.length).toBeGreaterThanOrEqual(20);
    const cats = new Set(realEvents.map((e) => e.category));
    for (const c of ['weather', 'visitor', 'trade', 'dispute', 'harvest', 'security']) expect(cats.has(c as never), c).toBe(true);
  });
  it('id 唯一；每个事件有至少两个选项，且最后一个选项无需付费（保守选项）', () => {
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of realEvents) {
      expect(e.choices.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.choices[e.choices.length - 1].need, e.id).toBeUndefined();
    }
  });
  it('选项有取舍：没有"纯收益、零代价"的选项泛滥（每个事件至少一个选项有代价）', () => {
    for (const e of realEvents) {
      const costly = e.choices.some((c) => c.need || c.effects.some((f) => (f.k === 'coin' && f.v < 0) || (f.k === 'morale' && f.v < 0) || (f.k === 'damage') || (f.k === 'item' && f.v < 0) || (f.k === 'trust' && f.v < 0) || (f.k === 'fame' && f.v < 0)));
      const unaffected = e.choices.some((c) => c.effects.length === 0);
      expect(costly || unaffected, e.id).toBe(true);
    }
  });
  it('引用的物品、居民都存在', () => {
    for (const e of EVENTS) for (const c of e.choices) {
      for (const f of c.effects) {
        if (f.k === 'item') expect(GOOD_BY_ID[f.id], `${e.id}/${c.id}`).toBeTruthy();
        if (f.k === 'trust') expect(RESIDENT_BY_ID[f.who], `${e.id}/${c.id}`).toBeTruthy();
      }
      for (const k of Object.keys(c.need?.items ?? {})) expect(GOOD_BY_ID[k], `${e.id}/${c.id}`).toBeTruthy();
    }
    for (const b of BEATS) for (const c of b.choices) for (const f of c.effects) {
      if (f.k === 'item') expect(GOOD_BY_ID[f.id], b.id).toBeTruthy();
      if (f.k === 'trust') expect(RESIDENT_BY_ID[f.who], b.id).toBeTruthy();
    }
  });
  it('至少 4 条多步连锁（每条 ≥3 步），后续事件都存在、只能被连锁触发', () => {
    const chains = new Map<string, string[]>();
    for (const e of realEvents) if (e.chain) chains.set(e.chain, [...(chains.get(e.chain) ?? []), e.id]);
    let long = 0;
    for (const [name, ids] of chains) {
      for (const id of ids) {
        const e = EVENT_BY_ID[id];
        for (const c of e.choices) for (const n of ([] as ChainNext[]).concat(c.next ?? [])) {
          expect(EVENT_BY_ID[n.id], `${name}:${id}->${n.id}`).toBeTruthy();
          expect(EVENT_BY_ID[n.id].chainOnly, n.id).toBe(true);
        }
      }
      if (ids.length >= 3) long++;
    }
    expect(long).toBeGreaterThanOrEqual(4);
    expect(chains.size).toBeGreaterThanOrEqual(5);
  });
  it('每个事件的每个选项都能执行且不产生 NaN', () => {
    for (const e of EVENTS) for (const c of e.choices) {
      const st = newGame('formal', 1); enterChapter(st); finishIntro(st);
      st.coin = 999; st.items = { wood: 99, stone: 99, su: 99, ai: 20, dao: 20, fert: 5 };
      for (const k of ['ashi', 'tianbo', 'hantie', 'lugui', 'liu', 'qin', 'shen']) st.residents[k].present = true;
      const pe = triggerEvent(st, e.id)!;
      expect(canChoose(st, c) || !!c.cond, `${e.id}/${c.id}`).toBe(true);
      if (!canChoose(st, c)) continue;
      resolveEvent(st, pe.uid, c.id);
      for (const v of Object.values(st.items)) expect(Number.isNaN(v)).toBe(false);
      expect(Number.isNaN(st.coin) || Number.isNaN(st.morale) || Number.isNaN(st.fame)).toBe(false);
    }
  });
});

describe('事件引擎', () => {
  const play = (seed: number, days: number) => {
    const st = newGame('formal', seed); enterChapter(st); finishIntro(st);
    st.chapter = 2; st.chapterStage = 'play'; st.coin = 500; st.pop = 25; st.residents.ashi.present = true; st.residents.hantie.present = true;
    st.buildings[7] = { id: 'dock', level: 1, recipe: 0, progress: 0 };
    const seen: string[] = [];
    for (let i = 0; i < days; i++) {
      advanceDay(st);
      for (const pe of [...st.events.pending]) { seen.push(pe.id); resolveEvent(st, pe.uid, (storyOf(st, pe).choices.find((c) => canChoose(st, c)) ?? storyOf(st, pe).choices[storyOf(st, pe).choices.length - 1]).id); }
    }
    return { st, seen };
  };
  it('同一种子可复现：事件序列完全一致', () => {
    expect(play(123, 300).seen).toEqual(play(123, 300).seen);
  });
  it('不同种子序列不同，且 300 天内会触发多种事件', () => {
    const a = play(1, 300).seen, b = play(2, 300).seen;
    expect(a).not.toEqual(b);
    expect(new Set(a).size).toBeGreaterThanOrEqual(8);
  });
  it('冷却生效：同一事件在冷却期内不会重复抽到', () => {
    const st = newGame('formal', 5); enterChapter(st); finishIntro(st);
    st.day = 50; st.events.cooldown['v_pedlar'] = 999;
    expect(eligibleEvents(st).some((e) => e.id === 'v_pedlar')).toBe(false);
  });
  it('条件生效：季节条件不满足时不入池', () => {
    const st = newGame('formal', 5); enterChapter(st);
    st.day = 24 * 1 + 3; // 夏
    expect(eligibleEvents(st).some((e) => e.id === 'w_late_frost')).toBe(false);
    const frost = EVENT_BY_ID['w_late_frost'];
    st.day = 5; st.plots[0].cleared = true; st.plots[0].crop = 'su';
    expect(evalAll(st, frost.cond)).toBe(true);
  });
  it('连锁：选择决定后续，延后若干日触发', () => {
    const st = newGame('formal', 5); enterChapter(st); finishIntro(st);
    st.coin = 200; st.items.su = 20;
    const pe = triggerEvent(st, 'c_caravan_1')!;
    resolveEvent(st, pe.uid, 'host');
    expect(st.events.chain.some((c) => c.id === 'c_caravan_2')).toBe(true);
    for (let i = 0; i < 12; i++) { advanceDay(st); if (st.events.pending.some((p) => p.id === 'c_caravan_2')) break; }
    expect(st.events.pending.some((p) => p.id === 'c_caravan_2')).toBe(true);
  });
  it('搁置太久的事件按保守选项处理，最多同时挂 3 件', () => {
    const st = newGame('formal', 5); enterChapter(st); finishIntro(st);
    triggerEvent(st, 'v_pedlar');
    st.day += 5;
    autoResolveStale(st);
    expect(st.events.pending.length).toBe(0);
    for (let i = 0; i < 400; i++) { advanceDay(st); }
    expect(st.events.pending.length).toBeLessThanOrEqual(3);
    void dailyEvents;
  });
});
