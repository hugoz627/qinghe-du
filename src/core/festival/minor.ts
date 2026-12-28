// 清明、端午、中秋：各两个阶段的小型节庆，复用同一套框架。
import { GOOD_BY_ID, goodName } from '../data/goods';
import { dateFromDayNumber, dayNumber, fromLunar, qingming } from '../lunar';
import type { AssignSpec, PlayOption, PlaySpec, QuizRound } from '../play';
import { hash01 } from '../rng';
import { itemCount, takeItem } from '../state';
import type { StoryDef } from '../story';
import type { GameState } from '../types';
import { RIDDLES } from './content';
import { registerFestival, type FestivalDef, type FestivalStage } from './index';

const story = (s: StoryDef) => () => ({ kind: 'story' as const, story: s, done: () => ({ text: '', score: 1, max: 1 }) });
const shift = (d: { y: number; m: number; d: number }, n: number) => dateFromDayNumber(dayNumber(d.y, d.m, d.d) + n);

// ---------------- 清明
const TAQING: StoryDef = {
  id: 'qm_taqing', title: '踏青',
  pages: ['清明前两日，雨刚停。田埂上的草冒了新绿，河边的柳条泛着一层薄薄的黄。阿拾提议，今年想去北坡看看。', '一路走，一路采。她把青团的艾叶一把一把塞进你怀里。'],
  choices: [
    { id: 'hill', label: '去北坡，顺路给田伯的老伴扫墓', hint: '田伯信赖 +6；民心 +2；收藏「青团」。', effects: [{ k: 'trust', who: 'tianbo', v: 6 }, { k: 'morale', v: 2 }, { k: 'collect', id: 'qm_tuan' }], result: '田伯在坟前放了一只青团，慢慢地说，今年地里出的苗，比去年好。' },
    { id: 'river', label: '沿河滩走走，采艾叶', hint: '艾 +4；阿拾信赖 +4。', effects: [{ k: 'item', id: 'ai', v: 4 }, { k: 'trust', who: 'ashi', v: 4 }], result: '河滩上的艾叶长得正好。阿拾一路采，一路哼着调。' },
    { id: 'rest', label: '让大家歇一天，不安排', hint: '民心 +3。', effects: [{ k: 'morale', v: 3 }], result: '那一天，渡口里连炊烟都显得慢。' },
  ],
};
const JISAO: StoryDef = {
  id: 'qm_jisao', title: '祭扫',
  pages: ['清明。渡口南岸的河滩，有一排没有名字的小土堆——癸卯年，那一夜没有被认领的人。', '陆归舟每年这一日，都会在那里站一个下午。今年，你也来了。'],
  choices: [
    { id: 'willow', label: '折一枝柳，插在每座土堆前', hint: '陆归舟信赖 +8；民心 +3；收藏「柳枝」。', cond: [{ k: 'resident', id: 'lugui' }], effects: [{ k: 'trust', who: 'lugui', v: 8 }, { k: 'morale', v: 3 }, { k: 'collect', id: 'qm_willow' }], result: '你们一座一座地插过去。陆归舟忽然说："明年，我们给他们立块碑吧。"' },
    { id: 'wine', label: '带一壶酒，洒在河边', hint: '浊酒 -1；声望 +2。', need: { items: { wine: 1 } }, effects: [{ k: 'fame', v: 2 }], result: '酒洒在水里，慢慢地散开了。风吹过来，带着一点潮气。' },
    { id: 'silent', label: '默默站一会儿，不打扰', hint: '民心 +1。', effects: [{ k: 'morale', v: 1 }], result: '你们并肩站着，日头一点点偏西。' },
  ],
};
export const QINGMING: FestivalDef = {
  id: 'qingming', name: '清明', tagline: '踏青与祭扫。', decor: 'qingming',
  window: (y) => { const q = qingming(y); return { start: shift(q, -2), end: shift(q, 1) }; },
  collection: [{ id: 'qm_tuan', name: '青团', desc: '艾叶汁和糯米做的，蒸熟了是碧绿的。' }, { id: 'qm_willow', name: '柳枝', desc: '插在河滩土堆前的一枝柳，后来在渡口扎了根。' }],
  stages: [
    { id: 'taqing', name: '踏青', when: '清明前两日', desc: '雨后踏青。', start: (y) => shift(qingming(y), -2), play: story(TAQING), base: { coin: 10 } },
    { id: 'jisao', name: '祭扫', when: '清明', desc: '河滩上的无名冢。', start: (y) => qingming(y), play: story(JISAO), base: { coin: 10, morale: 1 } },
  ],
};

// ---------------- 端午
const ZONG_SLOTS = [
  { id: 'rice', label: '米', opts: { dao: ['糯米', 3], flour: ['米粉', 2], su: ['黄米', 2], mai: ['麦仁', 1] } as Record<string, [string, number]> },
  { id: 'fill', label: '馅', opts: { dou: ['红豆', 3], gua: ['蜜瓜条', 2], cha: ['茶香', 3], ai: ['艾香', 2] } as Record<string, [string, number]> },
  { id: 'leaf', label: '叶', opts: { cai: ['青菜叶', 1], ma: ['麻叶', 2], ai: ['艾叶', 3] } as Record<string, [string, number]> },
];
function zongziSpec(): AssignSpec {
  return {
    kind: 'assign', title: '包粽子', submitLabel: '下锅',
    intro: '粽子要三样：米、馅、叶。米越好越香，馅与叶的搭配有讲究。三样都选，才能包成。每一样仓里要有一份。',
    slots: ZONG_SLOTS.map((s) => ({ id: s.id, label: s.label, hint: '' })),
    options: (st, slot) => Object.entries(ZONG_SLOTS.find((s) => s.id === slot)!.opts).filter(([id]) => itemCount(st, id) > 0).map(([id, [n, v]]): PlayOption => ({ id, name: n, have: itemCount(st, id), note: `用 ${goodName(id)} · 香气 ${v}/3` })),
    preview(st, picks) {
      let score = 0; const lines: string[] = []; const used: Record<string, number> = {}; let enough = true;
      for (const s of ZONG_SLOTS) {
        const id = picks[s.id]; if (!id) continue;
        used[id] = (used[id] ?? 0) + 1; if (used[id] > itemCount(st, id)) enough = false;
        const [n, v] = s.opts[id]; score += v; lines.push(`${s.label}：${n} +${v}`);
      }
      if (picks.fill === 'ai' && picks.leaf === 'ai') lines.push('艾草用了两处，需要 2 份艾');
      if (picks.leaf === 'ai' && picks.fill === 'cha') { score += 1; lines.push('艾叶配茶香，清口 +1'); }
      return { lines, ok: ZONG_SLOTS.every((s) => picks[s.id]) && enough, score, max: 10 };
    },
    submit(st, picks) {
      const pv = this.preview(st, picks);
      for (const s of ZONG_SLOTS) takeItem(st, picks[s.id], 1);
      return { text: pv.score >= 8 ? '粽香飘了半个渡口，连河那边的船夫都停了桨。' : '粽子煮好了，一人一个，剥开的时候冒着热气。', score: pv.score, max: 10 };
    },
  };
}
const LONGZHOU: StoryDef = {
  id: 'dw_longzhou', title: '龙舟',
  pages: ['端午当日，渡口前的江面上要赛一场龙舟。船是旧渡船改的，刷了红漆，船头插着阿拾做的纸龙头。', '舵手难选：陆归舟熟水路，韩铁力气大，秦若汀会算时辰、也会喊号子。'],
  choices: [
    { id: 'lugui', label: '请陆归舟掌舵', hint: '陆归舟信赖 +8；声望 +3；收藏「龙舟旗」。', cond: [{ k: 'resident', id: 'lugui' }], effects: [{ k: 'trust', who: 'lugui', v: 8 }, { k: 'fame', v: 3 }, { k: 'collect', id: 'dw_flag' }], result: '陆归舟一手把舵，一手扶着桨，船像贴着水皮在飞。冲线的时候，他抬头看了看天，说："好久没有这样撑过了。"' },
    { id: 'hantie', label: '请韩铁坐头桨', hint: '韩铁信赖 +8；民心 +4。', cond: [{ k: 'resident', id: 'hantie' }], effects: [{ k: 'trust', who: 'hantie', v: 8 }, { k: 'morale', v: 4 }], result: '韩铁的桨一下水，整条船都跟着往前窜。他第一次在人群里笑出了声。' },
    { id: 'qin', label: '请秦若汀喊号子', hint: '秦若汀信赖 +8；声望 +2。', cond: [{ k: 'resident', id: 'qin' }], effects: [{ k: 'trust', who: 'qin', v: 8 }, { k: 'fame', v: 2 }], result: '她的嗓音又脆又稳，鼓点随着号子一下一下砸在水面上。渡口的人头一回看见她这么放得开。' },
    { id: 'watch', label: '自己站在岸边为大家加油', hint: '民心 +2。', effects: [{ k: 'morale', v: 2 }], result: '你喊哑了嗓子，也跟着笑了一整天。' },
  ],
};
export const DUANWU: FestivalDef = {
  id: 'duanwu', name: '端午', tagline: '包粽子，赛龙舟。', decor: 'duanwu',
  window: (y) => { const d = fromLunar(y, 5, 5); return { start: shift(d, -2), end: shift(d, 1) }; },
  collection: [{ id: 'dw_zong', name: '粽匣', desc: '竹篾编的小匣，装得下三个粽子。' }, { id: 'dw_flag', name: '龙舟旗', desc: '赛龙舟时插在船头的红旗，边角被水打湿过。' }],
  stages: [
    { id: 'zongzi', name: '包粽子', when: '端午前两日', desc: '选米、馅、叶。', start: (y) => shift(fromLunar(y, 5, 5), -2), play: () => zongziSpec(), reward: (r) => [{ coin: 10, morale: 2 }, ...(r.score >= 8 ? [{ collect: 'dw_zong', coin: 20, fame: 2 }] : [])] },
    { id: 'longzhou', name: '龙舟', when: '端午', desc: '江面赛龙舟。', start: (y) => fromLunar(y, 5, 5), play: story(LONGZHOU), base: { coin: 10 } },
  ],
};

// ---------------- 中秋
const MOON_SLOTS = [
  { id: 'skin', label: '饼皮', opts: { flour: ['白面皮', 3], mai: ['麦粉皮', 2], su: ['米粉皮', 1] } as Record<string, [string, number]> },
  { id: 'filling', label: '馅心', opts: { dou: ['豆沙', 3], gua: ['瓜仁', 3], cha: ['茶香', 2], ai: ['艾草', 1] } as Record<string, [string, number]> },
  { id: 'top', label: '点缀', opts: { teacake: ['茶饼碎', 3], wine: ['酒香', 2], herb: ['药香', 1] } as Record<string, [string, number]> },
];
function yuebingSpec(): AssignSpec {
  return {
    kind: 'assign', title: '做月饼', submitLabel: '入炉',
    intro: '月饼三样：皮、馅、点缀。三样都选，才能出炉。',
    slots: MOON_SLOTS.map((s) => ({ id: s.id, label: s.label, hint: '' })),
    options: (st, slot) => Object.entries(MOON_SLOTS.find((s) => s.id === slot)!.opts).filter(([id]) => itemCount(st, id) > 0).map(([id, [n, v]]): PlayOption => ({ id, name: n, have: itemCount(st, id), note: `用 ${goodName(id)} · 滋味 ${v}/3` })),
    preview(st, picks) {
      let score = 0; const lines: string[] = []; const used: Record<string, number> = {}; let enough = true;
      for (const s of MOON_SLOTS) {
        const id = picks[s.id]; if (!id) continue;
        used[id] = (used[id] ?? 0) + 1; if (used[id] > itemCount(st, id)) enough = false;
        const [n, v] = s.opts[id]; score += v; lines.push(`${s.label}：${n} +${v}`);
      }
      if (picks.filling === 'dou' && picks.skin === 'flour') { score += 1; lines.push('豆沙配白面皮 +1'); }
      return { lines, ok: MOON_SLOTS.every((s) => picks[s.id]) && enough, score, max: 10 };
    },
    submit(st, picks) {
      const pv = this.preview(st, picks);
      for (const s of MOON_SLOTS) takeItem(st, picks[s.id], 1);
      return { text: '月饼出炉，圆圆满满，趁热掰了一块给孩子们。', score: pv.score, max: 10 };
    },
  };
}
function zhongqiuRiddles(year: number): PlaySpec {
  const pool = RIDDLES.filter((r) => ['月', '灯', '船'].some((k) => r.q.includes(k) || r.hint.includes(k)) || true);
  const idx = pool.map((_, i) => ({ i, k: hash01(year * 5 + 3, i * 101 + 9) })).sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.i);
  const rounds: QuizRound[] = idx.map((i, n) => {
    const r = pool[i];
    const order = r.options.map((_, k) => ({ k, h: hash01(year + n, k * 7 + 1) })).sort((a, b) => a.h - b.h).map((x) => x.k);
    return { q: r.q, options: order.map((k) => r.options[k]), answer: order.indexOf(r.answer), explain: `谜底：${r.options[r.answer]}。${r.hint}` };
  });
  return { kind: 'quiz', title: '赏月猜谜', intro: '月上中天，大家在渡头摆了几张桌，一边吃月饼，一边猜谜。三个谜，猜对两个就算赢。', rounds, submit: (_s, c, t) => ({ text: `猜中 ${c}/${t}。月亮很大，影子被拉得老长。`, score: c, max: t }) };
}
export const ZHONGQIU: FestivalDef = {
  id: 'zhongqiu', name: '中秋', tagline: '做月饼，赏月猜谜。', decor: 'zhongqiu',
  window: (y) => { const d = fromLunar(y, 8, 15); return { start: shift(d, -2), end: shift(d, 1) }; },
  collection: [{ id: 'zq_mold', name: '月饼模', desc: '柳三娘祖上传下来的木模，刻着一只玉兔。' }, { id: 'zq_lantern', name: '月灯', desc: '赏月时孩子们挑的小灯笼，灯面糊着圆圆的白纸。' }],
  stages: [
    { id: 'yuebing', name: '做月饼', when: '中秋前两日', desc: '皮、馅、点缀。', start: (y) => shift(fromLunar(y, 8, 15), -2), play: () => yuebingSpec(), reward: (r) => [{ coin: 10, morale: 2 }, ...(r.score >= 8 ? [{ collect: 'zq_mold', coin: 20, fame: 2 }] : [])] },
    { id: 'shangyue', name: '赏月', when: '中秋', desc: '赏月猜谜。', start: (y) => fromLunar(y, 8, 15), play: (_st, y) => zhongqiuRiddles(y), reward: (r) => [{ coin: 10, morale: 2 }, ...(r.score >= 2 ? [{ collect: 'zq_lantern', fame: 2 }] : [])] },
  ],
};
registerFestival(QINGMING);
registerFestival(DUANWU);
registerFestival(ZHONGQIU);
void GOOD_BY_ID;
export type { FestivalStage, GameState };
