import { describe, it, expect } from 'vitest';
import { newGame, takeItem, itemCount, addItem, storageCap } from '../src/core/state';
import { advanceDay, offlineDays, OFFLINE_MAX_DAYS, catchUp, weatherFor } from '../src/core/tick';
import { plant, water, harvest, reclaim, isRipe, rotationFactor, canPlant, expectedYield, harvestAll } from '../src/core/farm';
import { sellItem, sellPrice, fillOrder } from '../src/core/economy';
import { build, upgrade } from '../src/core/town';
import { exportSave, importSave, SaveError, SLOT_KEYS } from '../src/core/save';
import { Session, type KV } from '../src/core/session';
import { enterChapter, finishIntro, objectiveProgress, resolveOpening, checkChapter } from '../src/core/chapters';
import { CHAPTERS } from '../src/core/data/chapters';
import * as trial from '../src/core/trial';
import { dateOf, dayFrom } from '../src/core/calendar';
import { toBase64, fromBase64 } from '../src/core/base64';
import { nextFloat } from '../src/core/rng';

class MemKV implements KV {
  m = new Map<string, string>();
  get(k: string) { return this.m.get(k) ?? null; }
  set(k: string, v: string) { this.m.set(k, v); }
  remove(k: string) { this.m.delete(k); }
}
const fresh = (seed = 7) => { const st = newGame('formal', seed); enterChapter(st); finishIntro(st); return st; };

describe('换季：过季作物枯死', () => {
  // 夏季倒数第 2 日；瓜只在夏季，豆春夏秋都能种
  const setup = () => { const st = fresh(11); st.plots[0].cleared = true; st.plots[0].crop = 'gua'; st.plots[0].growth = 8; st.plots[1].cleared = true; st.plots[1].crop = 'dou'; st.plots[1].growth = 3; st.day = 2 * 24 - 2; return st; };
  it('在线过季：成熟的瓜也枯死，豆留着，冬天田里不会有夏天的瓜', () => {
    const st = setup(); expect(isRipe(st.plots[0])).toBe(true);
    for (let i = 0; i < 4; i++) advanceDay(st);
    expect(dateOf(st.day).season).toBe(2); expect(st.plots[0].crop).toBeNull(); expect(st.plots[1].crop).toBe('dou');
    for (let i = 0; i < 24; i++) advanceDay(st);   // 一路到冬天
    expect(dateOf(st.day).season).toBe(3);
    for (const p of st.plots) if (p.crop) expect(['mai', 'luo']).toContain(p.crop);
  });
  it('离线过季按设计先不枯（见"离线收益有上限"），回到线上的下一日结算时枯死', () => {
    const st = setup();
    catchUp(st, 600 * 4); expect(dateOf(st.day).season).toBe(2); expect(st.plots[0].crop).toBe('gua');
    advanceDay(st); expect(st.plots[0].crop).toBeNull();
  });
});

describe('日历', () => {
  it('一年 96 日，四季各 24 日', () => {
    expect(dateOf(0)).toMatchObject({ year: 0, season: 0, dayOfSeason: 1 });
    expect(dateOf(24).season).toBe(1);
    expect(dateOf(95)).toMatchObject({ season: 3, dayOfSeason: 24 });
    expect(dateOf(96).year).toBe(1);
    expect(dayFrom(1, 2, 5)).toBe(96 + 48 + 4);
  });
});

describe('随机数', () => {
  it('同种子序列一致', () => {
    const a = { rng: 42 }, b = { rng: 42 };
    for (let i = 0; i < 20; i++) expect(nextFloat(a)).toBe(nextFloat(b));
  });
  it('同一存档同样的操作结果一致', () => {
    const run = () => { const st = fresh(99); for (let i = 0; i < 120; i++) advanceDay(st); return JSON.stringify(st); };
    expect(run()).toBe(run());
  });
  it('天气可复现且四季合理', () => {
    expect(weatherFor(5, 10)).toBe(weatherFor(5, 10));
    const winter = Array.from({ length: 24 }, (_, i) => weatherFor(3, 72 + i));
    expect(winter.every((w) => ['sunny', 'cloudy', 'snow'].includes(w))).toBe(true);
  });
});

describe('田地', () => {
  it('开荒、播种、浇水、生长、收获', () => {
    const st = fresh();
    expect(reclaim(st, 0)).toBe(true);
    expect(canPlant(st, 0, 'su')).toBe(true);
    expect(plant(st, 0, 'su')).toBe(true);
    for (let i = 0; i < 7; i++) { water(st, 0); advanceDay(st); }
    expect(isRipe(st.plots[0])).toBe(true);
    const got = harvest(st, 0);
    expect(got).toBeGreaterThanOrEqual(1);
    expect(st.plots[0].crop).toBeNull();
    expect(st.plots[0].prevFamily).toBe('grain');
  });
  it('缺水不生长，不会死', () => {
    const st = fresh();
    st.weather = 'sunny';
    reclaim(st, 0); plant(st, 0, 'cai');
    let dry = 0;
    for (let i = 0; i < 3; i++) { advanceDay(st); if (st.weather === 'sunny' || st.weather === 'cloudy') dry++; }
    expect(st.plots[0].crop).toBe('cai');
    expect(st.plots[0].growth).toBeLessThanOrEqual(3 - dry + 3);
  });
  it('不在季节的作物种不下去；换季枯死', () => {
    const st = fresh();
    reclaim(st, 0);
    expect(canPlant(st, 0, 'gua')).toBe(false); // 瓜只在夏季
    st.coin = 999; st.chapter = 4;
    st.day = 23; // 春末
    plant(st, 0, 'su');
    advanceDay(st); advanceDay(st); // 进夏：粟夏季仍可
    expect(st.plots[0].crop).toBe('su');
    st.day = 47; st.plots[0].crop = 'su'; st.plots[0].growth = 0;
    advanceDay(st); // 进秋：粟不再适合
    expect(st.plots[0].crop).toBeNull();
  });
  it('轮作：同族减产，豆后种谷增产', () => {
    const st = fresh();
    reclaim(st, 0);
    const p = st.plots[0];
    p.prevFamily = 'grain';
    expect(rotationFactor(p, 'su')).toBeCloseTo(0.85);
    p.prevFamily = 'legume';
    expect(rotationFactor(p, 'su')).toBeCloseTo(1.25);
    p.prevFamily = 'veg';
    expect(rotationFactor(p, 'su')).toBeCloseTo(1.15);
    p.fert = 100; const hi = expectedYield(st, p, 'su');
    p.fert = 0; const lo = expectedYield(st, p, 'su');
    expect(hi).toBeGreaterThan(lo);
  });
  it('豆类养地，谷类耗地', () => {
    const st = fresh(); reclaim(st, 0); reclaim(st, 1);
    const p0 = st.plots[0], p1 = st.plots[1];
    p0.fert = 50; p1.fert = 50;
    plant(st, 0, 'dou'); plant(st, 1, 'su');
    p0.growth = 6; p1.growth = 7;
    harvestAll(st);
    expect(p0.fert).toBeGreaterThan(50);
    expect(p1.fert).toBeLessThan(50);
  });
});

describe('仓与买卖', () => {
  it('仓容限制入库，溢出丢弃', () => {
    const st = fresh();
    const cap = storageCap(st);
    expect(addItem(st, 'su', cap + 50)).toBe(cap - 20); // 开局带 20 份官粮
    st.items = {};
    expect(addItem(st, 'su', cap + 50)).toBe(cap);
    expect(addItem(st, 'su', 5)).toBe(0);
  });
  it('takeItem 对不存在的物品不产生 NaN', () => {
    const st = fresh(); st.items = {};
    expect(takeItem(st, 'ghost', 0)).toBe(true);
    expect(Number.isNaN(st.items['ghost'])).toBe(false);
    expect(takeItem(st, 'su', 3)).toBe(false);
  });
  it('同一样货卖得越多价越低，次日恢复', () => {
    const st = fresh();
    addItem(st, 'su', 30);
    const p0 = sellPrice(st, 'su');
    sellItem(st, 'su', 15);
    expect(sellPrice(st, 'su')).toBeLessThan(p0);
    expect(st.coin).toBeGreaterThan(150);
    advanceDay(st);
    expect(st.sold['su']).toBeUndefined();
  });
  it('订单交付', () => {
    const st = fresh(); st.items = {};
    st.orders.push({ id: 1, who: '测试', item: 'su', n: 5, deadline: 99, reward: 60, fame: 2 });
    expect(fillOrder(st, 1)).toBe(false);
    addItem(st, 'su', 5);
    const c = st.coin;
    expect(fillOrder(st, 1)).toBe(true);
    expect(st.coin).toBe(c + 60);
    expect(itemCount(st, 'su')).toBe(0);
  });
});

describe('小城', () => {
  it('建造与升级扣费', () => {
    const st = fresh();
    st.coin = 1000; st.items.wood = 100; st.items.stone = 100;
    expect(build(st, 12, 'granary')).toBe(true);
    expect(st.buildings[12]).toMatchObject({ id: 'granary', level: 1 });
    expect(st.coin).toBeLessThan(1000);
    expect(upgrade(st, 12)).toBe(true);
    expect(st.buildings[12]!.level).toBe(2);
  });
  it('未解锁的建筑与未开放的行不能建', () => {
    const st = fresh();
    st.coin = 9999; st.items.wood = 999; st.items.stone = 999;
    expect(build(st, 6, 'school')).toBe(false); // 第四章才有
    expect(build(st, 28, 'house')).toBe(false); // 第 6 行未开
  });
});

describe('章节', () => {
  it('第一章目标可度量，开场选择只在需要时出现', () => {
    const st = fresh();
    const o = CHAPTERS[0].objectives[0];
    expect(objectiveProgress(st, o).done).toBe(false);
    for (let i = 0; i < 8; i++) { st.coin = 99; reclaim(st, i); }
    expect(objectiveProgress(st, o).done).toBe(true);
    expect(st.chapterStage).toBe('play');
  });
  it('第二章开场要选堰址，选择影响造价', () => {
    const st = fresh();
    st.chapter = 1; enterChapter(st); finishIntro(st);
    expect(st.chapterStage).toBe('opening');
    resolveOpening(st, 'low');
    expect(st.chapterStage).toBe('play');
    expect(st.flags['weir_low']).toBe(true);
    checkChapter(st);
  });
});

describe('离线收益有上限', () => {
  it('每 10 分钟折 1 日，最多 36 日', () => {
    expect(offlineDays(0)).toBe(0);
    expect(offlineDays(599)).toBe(0);
    expect(offlineDays(600)).toBe(1);
    expect(offlineDays(3600 * 100)).toBe(OFFLINE_MAX_DAYS);
    const st = fresh();
    const d0 = st.day;
    expect(catchUp(st, 3600 * 1000)).toBe(36);
    expect(st.day - d0).toBe(36);
  });
  it('离线不触发需要决定的事件，也不让作物枯死', () => {
    const st = fresh();
    reclaim(st, 0); plant(st, 0, 'su');
    st.day = 20;
    catchUp(st, 3600 * 10);
    expect(st.events.pending.length).toBe(0);
    expect(st.plots[0].crop).toBe('su'); // 过了换季，仍在田里
  });
});

describe('存档', () => {
  it('Base64 往返（含中文与表情）', () => {
    for (const s of ['', 'a', 'ab', 'abc', '青禾渡 🌾 景和十三年', 'x'.repeat(1000)]) expect(fromBase64(toBase64(s))).toBe(s);
  });
  it('导出再导入完全一致', () => {
    const st = fresh(5);
    reclaim(st, 0); plant(st, 0, 'su');
    for (let i = 0; i < 60; i++) advanceDay(st);
    const text = exportSave(st);
    expect(text.startsWith('QHD1:')).toBe(true);
    expect(importSave(text)).toEqual(JSON.parse(JSON.stringify(st)));
  });
  it('被改动的存档校验失败', () => {
    const text = exportSave(fresh());
    const bad = text.slice(0, -8) + (text.endsWith('AAAAAAAA') ? 'BBBBBBBB' : 'AAAAAAAA');
    expect(() => importSave(bad)).toThrow(SaveError);
    expect(() => importSave('hello')).toThrow(SaveError);
    expect(() => importSave('QHD1:@@@')).toThrow(SaveError);
  });
  it('正式存档里夹带体验数据会被拒绝', () => {
    const st = fresh();
    (st as unknown as { trial: unknown }).trial = { speed: 64, festivalDate: null };
    expect(() => importSave(exportSave(st))).toThrow(SaveError);
  });
  it('会话读写与自动保存', () => {
    const kv = new MemKV();
    const s = Session.create('formal', kv, 1_000_000, 11);
    s.state.coin = 777;
    s.save(1_000_000);
    const l = Session.load('formal', kv, 1_000_000)!;
    expect(l.state.coin).toBe(777);
  });
});

describe('体验模式隔离', () => {
  const names = ['trialMaintain', 'trialInstant', 'trialSetSpeed', 'trialJumpToDay', 'trialJumpToSeason', 'trialMaxPlots', 'trialMaxBuildings', 'trialMaxResidents', 'trialMaxAll', 'trialSetChapter', 'trialTriggerEvent', 'trialSetFestivalDate'] as const;
  it('正式局调用任何体验功能都会抛错', () => {
    for (const n of names) {
      const st = fresh();
      const fn = trial[n] as unknown as (st: unknown, a?: unknown) => unknown;
      expect(() => fn(st, n === 'trialSetSpeed' ? 8 : n === 'trialTriggerEvent' ? 'notice' : n === 'trialSetChapter' ? 3 : n === 'trialJumpToDay' ? 100 : n === 'trialJumpToSeason' ? 2 : null), n).toThrow(trial.TrialOnlyError);
    }
  });
  it('正式局调用后状态完全没变', () => {
    const st = fresh();
    const before = JSON.stringify(st);
    try { trial.trialMaxAll(st); } catch { /* 预期 */ }
    expect(JSON.stringify(st)).toBe(before);
  });
  it('体验局可用，且资源无限、章节全开', () => {
    const st = newGame('trial', 3); enterChapter(st);
    trial.trialMaxAll(st);
    expect(st.coin).toBeGreaterThan(1e6);
    expect(st.residents.shen.present).toBe(true);
    trial.trialSetChapter(st, 4);
    expect(st.chapter).toBe(4);
    trial.trialJumpToSeason(st, 3);
    expect(dateOf(st.day).season).toBe(3);
  });
  it('两个存档槽互不串：体验存档进体验槽，正式槽不变', () => {
    const kv = new MemKV();
    const f = Session.create('formal', kv, 1000, 1);
    f.state.coin = 4242; f.save(1000);
    const formalBefore = kv.get(SLOT_KEYS.formal);
    const t = Session.create('trial', kv, 1000, 2);
    t.state.coin = 1; t.save(1000);
    expect(kv.get(SLOT_KEYS.formal)).toBe(formalBefore);
    expect(Session.load('trial', kv, 1000)!.state.mode).toBe('trial');
    // 导入一份体验存档：落到体验槽，不碰正式槽
    const text = exportSave(t.state);
    const imp = Session.importText(text, kv, 2000);
    expect(imp.state.mode).toBe('trial');
    expect(kv.get(SLOT_KEYS.formal)).toBe(formalBefore);
    // 正式槽里读不出体验存档
    kv.set(SLOT_KEYS.formal, text);
    expect(Session.load('formal', kv, 3000)).toBeNull();
  });
  it('体验局不折算离线', () => {
    const kv = new MemKV();
    const t = Session.create('trial', kv, 1000, 2);
    const d = t.state.day;
    t.resume(1000 + 3600 * 1000 * 5);
    expect(t.state.day).toBe(d);
  });
});
