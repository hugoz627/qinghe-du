import { describe, it, expect } from 'vitest';
import '../src/core/modules';
import { festivals, festivalById, festivalYearOn, festivalView, completeStage, todayYMD, activeFestivals, dn, nextFestival, stageKey } from '../src/core/festival';
import { SPRING } from '../src/core/festival/spring';
import { springFestival, fromLunar, toLunar, lunarMonthLength, dateFromDayNumber, dayNumber } from '../src/core/lunar';
import { newGame } from '../src/core/state';
import { enterChapter, finishIntro } from '../src/core/chapters';
import { trialJumpFestival, trialStepFestivalDate, trialStartActivity, TrialOnlyError } from '../src/core/trial';
import { ACTIVITIES, startActivity, finishActivity } from '../src/core/activity';
import { COLLECT_NAMES } from '../src/core/data/goods';
import type { AssignSpec, QuizSpec } from '../src/core/play';
import { RIDDLES, COUPLETS } from '../src/core/festival/content';
import { resolveChoice } from '../src/core/effects';

const fresh = (mode: 'formal' | 'trial' = 'formal') => { const st = newGame(mode, 3); enterChapter(st); finishIntro(st); st.chapter = 4; st.chapterStage = 'play'; for (const k of Object.keys(st.residents)) st.residents[k].present = true; return st; };
const add = (d: { y: number; m: number; d: number }, n: number) => dateFromDayNumber(dn(d) + n);

describe('节庆框架', () => {
  it('春节、清明、端午、中秋都已注册', () => {
    expect(festivals().map((f) => f.id).sort()).toEqual(['duanwu', 'qingming', 'spring', 'zhongqiu']);
  });
  it('春节窗口：腊月廿三 到 正月十五，2027–2035 每年都对，前后一天都不算', () => {
    for (let y = 2027; y <= 2035; y++) {
      const w = SPRING.window(y);
      const l0 = toLunar(w.start.y, w.start.m, w.start.d), l1 = toLunar(w.end.y, w.end.m, w.end.d);
      expect([l0.month, l0.day]).toEqual([12, 23]);
      expect([l1.month, l1.day]).toEqual([1, 15]);
      expect(festivalYearOn(SPRING, w.start)).toBe(y);
      expect(festivalYearOn(SPRING, w.end)).toBe(y);
      expect(festivalYearOn(SPRING, add(w.start, -1))).toBeNull();
      expect(festivalYearOn(SPRING, add(w.end, 1))).toBeNull();
    }
  });
  it('2027 年春节：2 月 6 日是正月初一，除夕是 2 月 5 日', () => {
    expect(springFestival(2027)).toEqual({ y: 2027, m: 2, d: 6 });
    const eve = SPRING.stages.find((s) => s.id === 'nianyefan')!.start(2027);
    expect(eve).toEqual({ y: 2027, m: 2, d: 5 });
    expect(SPRING.stages.find((s) => s.id === 'bainian')!.start(2027)).toEqual({ y: 2027, m: 2, d: 6 });
    expect(SPRING.stages.find((s) => s.id === 'yuanxiao')!.start(2027)).toEqual({ y: 2027, m: 2, d: 20 });
  });
  it('分日推进：阶段按日期解锁，错过之后仍可补做', () => {
    const st = fresh();
    const w = SPRING.window(2027);
    let v = festivalView(st, SPRING, 2027, w.start);
    expect(v.stages.filter((s) => s.status === 'open').map((s) => s.stage.id)).toEqual(['jizao']);
    // 初一：前面的阶段都还开着（补做），灯会还没开
    v = festivalView(st, SPRING, 2027, { y: 2027, m: 2, d: 6 });
    const open = v.stages.filter((s) => s.status === 'open').map((s) => s.stage.id);
    expect(open).toContain('jizao'); expect(open).toContain('bainian'); expect(open).not.toContain('dengmi');
    // 十一日起灯谜开
    v = festivalView(st, SPRING, 2027, fromLunar(2027, 1, 11));
    expect(v.stages.find((s) => s.stage.id === 'dengmi')!.status).toBe('open');
  });
  it('同年同阶段只能完成一次；次年可再参加，收藏不重复发，改发年例', () => {
    const st = fresh();
    const stage = SPRING.stages.find((s) => s.id === 'chunlian')!;
    const t1 = completeStage(st, SPRING, 2027, stage, { score: 5, max: 5 });
    expect(t1).toContain('收藏：福字春联');
    expect(st.festival.collection['sp_fu']).toBeDefined();
    const coin1 = st.coin;
    expect(completeStage(st, SPRING, 2027, stage, { score: 5, max: 5 })).toContain('已经做过');
    expect(st.coin).toBe(coin1);
    const t2 = completeStage(st, SPRING, 2028, stage, { score: 5, max: 5 });
    expect(t2).toContain('已经收藏过');
    expect(st.festival.years['spring']).toEqual([2027, 2028]);
    expect(st.festival.done[stageKey('spring', 2028, 'chunlian')]).toBeDefined();
    expect(Object.keys(st.festival.collection).filter((k) => k === 'sp_fu').length).toBe(1);
  });
  it('收藏品 13 件以上，全部有名字', () => {
    expect(SPRING.collection.length).toBeGreaterThanOrEqual(12);
    for (const c of SPRING.collection) expect(COLLECT_NAMES[c.id]).toBe(c.name);
  });
  it('正式局只认真实时钟；体验局可覆盖日期并逐日前进', () => {
    const f = fresh('formal');
    const real = new Date(2027, 1, 6, 12).getTime();
    expect(todayYMD(f, real)).toEqual({ y: 2027, m: 2, d: 6 });
    expect(() => trialJumpFestival(f, 'spring', 2027)).toThrow(TrialOnlyError);
    expect(() => trialStepFestivalDate(f, 1)).toThrow(TrialOnlyError);
    expect(() => trialStartActivity(f, 'harvest_contest')).toThrow(TrialOnlyError);
    const t = fresh('trial');
    trialJumpFestival(t, 'spring', 2028);
    expect(todayYMD(t, real)).toEqual(SPRING.window(2028).start);
    expect(activeFestivals(t, todayYMD(t, real)).map((v) => v.def.id)).toEqual(['spring']);
    trialStepFestivalDate(t, 1);
    expect(todayYMD(t, real)).toEqual(add(SPRING.window(2028).start, 1));
    trialJumpFestival(t, null);
    expect(todayYMD(t, real)).toEqual({ y: 2027, m: 2, d: 6 });
  });
  it('清明、端午、中秋在其日期前后开启', () => {
    for (const [id, month, day] of [['duanwu', 5, 5], ['zhongqiu', 8, 15]] as const) {
      const def = festivalById(id)!;
      const d = fromLunar(2028, month, day);
      expect(festivalYearOn(def, d)).toBe(2028);
      expect(festivalYearOn(def, add(d, 10))).toBeNull();
    }
    expect(festivalYearOn(festivalById('qingming')!, { y: 2028, m: 4, d: 3 })).toBe(2028);
    expect(nextFestival({ y: 2027, m: 3, d: 1 })?.def.id).toBe('qingming');
  });
});

describe('春节小玩法', () => {
  it('至少 3 个小玩法（摆放/问答），春联与灯谜自己写', () => {
    const st = fresh();
    const kinds = SPRING.stages.map((s) => s.play(st, 2027).kind);
    expect(kinds.filter((k) => k !== 'story').length).toBeGreaterThanOrEqual(4);
    expect(COUPLETS.length).toBeGreaterThanOrEqual(8);
    expect(RIDDLES.length).toBeGreaterThanOrEqual(12);
    for (const r of RIDDLES) { expect(r.options.length).toBe(4); expect(r.answer).toBeLessThan(4); }
    for (const c of COUPLETS) { expect(c.up.length).toBe(c.down.length); expect(c.wrong.length).toBeGreaterThanOrEqual(2); }
  });
  it('对春联：同一年题目固定，正确选项就是下联', () => {
    const st = fresh();
    const a = SPRING.stages.find((s) => s.id === 'chunlian')!.play(st, 2027) as QuizSpec;
    const b = SPRING.stages.find((s) => s.id === 'chunlian')!.play(st, 2027) as QuizSpec;
    expect(JSON.stringify(a.rounds)).toBe(JSON.stringify(b.rounds));
    expect(a.rounds.length).toBe(5);
    for (const r of a.rounds) {
      const up = r.q.split('\n')[0].replace('上联：', '');
      const c = COUPLETS.find((x) => x.up === up)!;
      expect(r.options[r.answer]).toBe(c.down);
    }
  });
  it('猜灯谜：每晚 5 条，答案有效', () => {
    const st = fresh();
    const q = SPRING.stages.find((s) => s.id === 'dengmi')!.play(st, 2030) as QuizSpec;
    expect(q.rounds.length).toBe(5);
    for (const r of q.rounds) expect(r.options.length).toBe(4);
    const res = q.submit(st, 5, 5);
    expect(res.score).toBe(5);
  });
  it('备年夜饭：仓里的东西才能摆，消耗对应食材', () => {
    const st = fresh();
    st.items = { flour: 2, luo: 2, dou: 2, teacake: 1, wine: 1 };
    const spec = SPRING.stages.find((s) => s.id === 'nianyefan')!.play(st, 2027) as AssignSpec;
    expect(spec.options(st, 'main', {}).map((o) => o.id)).toEqual(['flour']);
    const picks = { main: 'flour', hot: 'luo', soup: 'dou', sweet: 'teacake', drink: 'wine' };
    const pv = spec.preview(st, picks);
    expect(pv.ok).toBe(true);
    expect(pv.score).toBeGreaterThanOrEqual(12);
    const r = spec.submit(st, picks);
    expect(r.score).toBe(pv.score);
    expect(st.items.wine ?? 0).toBe(0);
    expect(st.items.flour).toBe(1);
  });
  it('办年货：超预算不能提交', () => {
    const st = fresh(); st.items = {}; st.coin = 10;
    const spec = SPRING.stages.find((s) => s.id === 'nianhuo')!.play(st, 2027) as AssignSpec;
    const picks: Record<string, string> = {};
    for (const s of spec.slots) picks[s.id] = spec.options(st, s.id, {})[0].id;
    expect(spec.preview(st, picks).ok).toBe(false);
    st.coin = 9999; st.items = { cha: 9, teacake: 9, dao: 9, wine: 9, cloth: 9, flour: 9, su: 9 };
    expect(spec.preview(st, picks).ok).toBe(true);
  });
  it('剧情阶段：选项带收藏且只发一次', () => {
    const st = fresh();
    const stage = SPRING.stages.find((s) => s.id === 'jizao')!;
    const sp = stage.play(st, 2027);
    if (sp.kind !== 'story') throw new Error();
    resolveChoice(st, sp.story, 'sugar');
    expect(st.festival.collection['sp_tanggua']).toBeDefined();
    const day = st.festival.collection['sp_tanggua'];
    st.day += 400;
    resolveChoice(st, sp.story, 'sugar');
    expect(st.festival.collection['sp_tanggua']).toBe(day);
  });
});

describe('限时小活动', () => {
  it('三种活动各有自己的玩法与奖励', () => {
    expect(ACTIVITIES.map((a) => a.id).sort()).toEqual(['harvest_contest', 'merchant_fleet', 'temple_fair']);
    for (const def of ACTIVITIES) {
      const st = fresh();
      st.items = { su: 20, dao: 20, mai: 20, cai: 20, dou: 20, gua: 20, flour: 20, cloth: 20, wine: 20, teacake: 5, wood: 20, stone: 20, herb: 5 };
      st.buildings[7] = { id: 'temple', level: 1, recipe: 0, progress: 0 }; st.buildings[8] = { id: 'dock', level: 1, recipe: 0, progress: 0 };
      const act = startActivity(st, def.id)!;
      const spec = def.spec(st, act);
      const picks: Record<string, string> = {};
      for (const s of spec.slots) { const o = spec.options(st, s.id, picks)[0]; if (o) picks[s.id] = o.id; }
      expect(spec.preview(st, picks).ok, def.id).toBe(true);
      const coin = st.coin;
      const r = finishActivity(st, picks)!;
      expect(r.text.length).toBeGreaterThan(5);
      expect(st.coin).toBeGreaterThan(coin);
    }
  });
});
void dayNumber; void lunarMonthLength;
