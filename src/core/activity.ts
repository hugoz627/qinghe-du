// 限时小活动：丰收赛、庙会、行商船队。各有自己的玩法（摆放）和奖励。
import { DAYS_PER_YEAR, dateOf } from './calendar';
import { CROP_BY_ID } from './data/goods';
import { GOOD_BY_ID, goodName } from './data/goods';
import { basePrice } from './economy';
import { grantCollect } from './effects';
import type { AssignSpec, PlayOption, PlayResult } from './play';
import { chance, hash01, pick, randInt } from './rng';
import { addItem, addLog, buildingLevel, itemCount, takeItem } from './state';
import { registerDayHook } from './tick';
import type { ActivityState, GameState } from './types';

export interface ActivityDef {
  id: string; name: string; desc: string; days: number;
  canStart(st: GameState): boolean;
  /** 新开一轮时初始化数据 */
  init(st: GameState, act: ActivityState): void;
  spec(st: GameState, act: ActivityState): AssignSpec;
}

const FAMILY_NAME: Record<string, string> = { grain: '谷类', veg: '菜类', legume: '豆类', melon: '瓜果', fiber: '麻', leaf: '茶', herb: '药材', made: '加工品' };
export function familyOf(id: string): string {
  const c = CROP_BY_ID[id];
  if (c) return c.family;
  return GOOD_BY_ID[id]?.kind === 'made' ? 'made' : 'other';
}
function stocked(st: GameState, filter: (id: string) => boolean): PlayOption[] {
  return Object.keys(st.items)
    .filter((id) => (st.items[id] ?? 0) > 0 && GOOD_BY_ID[id] && filter(id))
    .map((id) => ({ id, name: goodName(id), have: st.items[id], note: `存 ${st.items[id]} · 约 ${Math.round(basePrice(st, id))} 文` }));
}
const isGoods = (id: string) => GOOD_BY_ID[id]?.kind === 'crop' || GOOD_BY_ID[id]?.kind === 'made';

// ---------------------------------------------------------------- 丰收赛
export const HARVEST_CONTEST: ActivityDef = {
  id: 'harvest_contest', name: '丰收赛', desc: '秋收之后，邻近几个镇子的农人把自家最好的东西摆到渡口，请乡老评比。', days: 6,
  canStart: (st) => st.chapter >= 1 && dateOf(st.day).season === 2 && dateOf(st.day).dayOfSeason >= 6 && dateOf(st.day).dayOfSeason <= 14,
  init(st, act) {
    const prefs = ['grain', 'veg', 'legume', 'melon', 'made'];
    act.data.pref = pick(st, prefs);
    act.data.year = dateOf(st.day).year;
  },
  spec(st, act) {
    const pref = String(act.data.pref);
    const year = Number(act.data.year ?? 0);
    const rivals = [30 + year * 3, 46 + year * 3, 62 + year * 3];
    return {
      kind: 'assign', title: '丰收赛', submitLabel: '送去评比',
      intro: `今年乡老们偏爱「${FAMILY_NAME[pref]}」。选三样东西送评，各出一件。三件不同类还有加分。邻镇三户的得分约 ${rivals.join('、')}。`,
      slots: [{ id: 'a', label: '主赛品', hint: '分量最足的' }, { id: 'b', label: '副赛品', hint: '讲究成色' }, { id: 'c', label: '特色品', hint: '最出彩的一件' }],
      options: (s) => stocked(s, isGoods),
      preview(s, picks) {
        const ids = ['a', 'b', 'c'].map((k) => picks[k]).filter(Boolean);
        let score = 0; const lines: string[] = [];
        for (const id of ids) {
          let v = Math.round(basePrice(s, id) * 1.6);
          if (familyOf(id) === pref) { v += 10; lines.push(`${goodName(id)} 合乡老口味 +10`); }
          score += v;
          lines.push(`${goodName(id)} 品相分 ${v}`);
        }
        const fams = new Set(ids.map(familyOf));
        if (ids.length === 3 && fams.size === 3) { score += 8; lines.push('三样各不相同 +8'); }
        return { lines, ok: ids.length === 3, score, max: 80 };
      },
      submit(s, picks) {
        const pv = this.preview(s, picks);
        for (const k of ['a', 'b', 'c']) takeItem(s, picks[k], 1);
        const beaten = rivals.filter((r) => pv.score > r).length;
        const rank = 4 - beaten;
        const reward = [[200, 10], [110, 6], [60, 3], [20, 1]][rank - 1];
        s.coin += reward[0]; s.fame += reward[1];
        let text = `评定结果：得 ${pv.score} 分，第 ${rank} 名。得赏钱 ${reward[0]} 文，声望 +${reward[1]}。`;
        if (rank === 1 && grantCollect(s, 'harvest_plaque')) text += '\n乡老赠"稻香匾"一块，挂在了渡口的告示墙旁。';
        if (rank === 1) s.morale = Math.min(100, s.morale + 6);
        addLog(s, `丰收赛第 ${rank} 名。`);
        return { text, score: pv.score, max: 80 };
      },
    };
  },
};

// ---------------------------------------------------------------- 庙会
export interface FairOpts { title: string; collect: string; collectText: string; threshold: number }
/** 庙会摊位玩法：节庆里的春节庙会也复用它 */
export function fairSpec(crowd: { kids: number; old: number; trader: number }, o: FairOpts): AssignSpec {
  const { kids, old, trader } = crowd;
  const isFood = (id: string) => !!GOOD_BY_ID[id]?.food || id === 'teacake' || id === 'wine';
  const isWare = (id: string) => ['cloth', 'herb', 'wine', 'teacake', 'ma', 'cha', 'ai'].includes(id);
  const isFun = (id: string) => ['wood', 'stone', 'gua', 'dou'].includes(id);
  const weight: Record<string, number> = { food: kids * 0.6 + old * 0.5 + 1, ware: old * 0.5 + trader * 0.8 + 1, fun: kids * 1.1 + 0.5 };
  const names: Record<string, string> = { food: '吃食摊', ware: '杂货摊', fun: '玩意摊' };
  return {
    kind: 'assign', title: o.title, submitLabel: '开张',
    intro: `今日人流：孩童 ${kids}、老人 ${old}、商贩 ${trader}（共 10）。三个摊位各摆一种货，每摊最多出 8 件。孩子爱吃的、爱玩的；老人爱吃、爱用的；商贩要货。`,
    slots: [{ id: 'food', label: '吃食摊', hint: '粮、面、酒、茶饼' }, { id: 'ware', label: '杂货摊', hint: '布、药、茶、麻' }, { id: 'fun', label: '玩意摊', hint: '木料、石料、瓜、豆' }],
    options: (s, slot) => {
      const f = slot === 'food' ? isFood : slot === 'ware' ? isWare : isFun;
      return Object.keys(s.items).filter((id) => (s.items[id] ?? 0) > 0 && GOOD_BY_ID[id] && GOOD_BY_ID[id].kind !== 'collect' && f(id)).map((id) => ({
        id, name: goodName(id), have: s.items[id], note: `存 ${s.items[id]}`,
      }));
    },
    preview(s, picks) {
      let revenue = 0; const lines: string[] = [];
      for (const slot of ['food', 'ware', 'fun']) {
        const id = picks[slot];
        if (!id) continue;
        const n = Math.min(8, itemCount(s, id));
        const unit = Math.max(2, (GOOD_BY_ID[id]?.price ?? 4) * (id === 'wood' || id === 'stone' ? 0.8 : 1));
        const r = Math.round(n * unit * weight[slot] * 0.35);
        revenue += r;
        lines.push(`${names[slot]}：${goodName(id)}×${n}，预计 ${r} 文`);
      }
      return { lines, ok: ['food', 'ware', 'fun'].some((k) => !!picks[k]), score: revenue, max: 400 };
    },
    submit(s, picks) {
      const pv = this.preview(s, picks);
      for (const slot of ['food', 'ware', 'fun']) { const id = picks[slot]; if (id) takeItem(s, id, Math.min(8, itemCount(s, id))); }
      const full = ['food', 'ware', 'fun'].every((k) => picks[k]);
      const fame = full ? 4 : 2;
      s.coin += pv.score; s.fame += fame; s.morale = Math.min(100, s.morale + (full ? 8 : 4));
      let text = `摊子收了，卖得 ${pv.score} 文，声望 +${fame}，民心上扬。`;
      if (full && pv.score >= o.threshold && grantCollect(s, o.collect)) text += '\n' + o.collectText;
      addLog(s, `庙会收入 ${pv.score} 文。`);
      return { text, score: pv.score, max: 400 };
    },
  };
}
export const TEMPLE_FAIR: ActivityDef = {
  id: 'temple_fair', name: '庙会', desc: '社庙前三天的集。你得决定三个摊位上摆什么，迎合来逛的人。', days: 5,
  canStart: (st) => st.chapter >= 1 && buildingLevel(st, 'temple') >= 1 && [0, 2].includes(dateOf(st.day).season) && dateOf(st.day).dayOfSeason >= 8 && dateOf(st.day).dayOfSeason <= 16,
  init(st, act) {
    const kids = randInt(st, 2, 5), old = randInt(st, 2, 5);
    act.data.kids = kids; act.data.old = old; act.data.trader = Math.max(1, 10 - kids - old);
  },
  spec: (_st, act) => fairSpec({ kids: Number(act.data.kids), old: Number(act.data.old), trader: Number(act.data.trader) }, { title: '庙会摊位', collect: 'fair_lantern', collectText: '庙祝送了你一盏小红灯，说是沾了人气。', threshold: 120 }),
};

// ---------------------------------------------------------------- 行商船队
export const MERCHANT_FLEET: ActivityDef = {
  id: 'merchant_fleet', name: '行商船队', desc: '一支三条船的船队靠岸，每条船有一张货单。装满货单的船，会给出好价钱，还留下稀罕的东西。', days: 6,
  canStart: (st) => st.chapter >= 2 && buildingLevel(st, 'dock') >= 1,
  init(st, act) {
    const pool = ['su', 'dao', 'mai', 'cai', 'dou', 'gua', 'flour', 'cloth', 'wine'].filter((id) => !CROP_BY_ID[id] || CROP_BY_ID[id].unlock <= st.chapter);
    for (let i = 0; i < 3; i++) {
      const id = pick(st, pool);
      act.data[`want${i}`] = id;
      act.data[`n${i}`] = GOOD_BY_ID[id].kind === 'made' ? randInt(st, 3, 5) : randInt(st, 10, 16);
    }
  },
  spec(st, act) {
    const wants = [0, 1, 2].map((i) => ({ id: String(act.data[`want${i}`]), n: Number(act.data[`n${i}`]) }));
    return {
      kind: 'assign', title: '行商船队', submitLabel: '装船',
      intro: '每条船只收货单上的那一样。数量够了给 1.6 倍价，不够按 1.15 倍收。',
      slots: wants.map((w, i) => ({ id: `s${i}`, label: `第 ${i + 1} 条船`, hint: `要 ${goodName(w.id)} ×${w.n}` })),
      options: (s, slot) => { const w = wants[Number(slot.slice(1))]; return itemCount(s, w.id) > 0 ? [{ id: w.id, name: goodName(w.id), have: itemCount(s, w.id), note: `存 ${itemCount(s, w.id)}，要 ${w.n}` }] : []; },
      preview(s, picks) {
        let total = 0; const lines: string[] = []; let full = 0;
        wants.forEach((w, i) => {
          if (!picks[`s${i}`]) return;
          const have = Math.min(w.n, itemCount(s, w.id));
          const ok = have >= w.n;
          if (ok) full++;
          const v = Math.round(have * basePrice(s, w.id) * (ok ? 1.6 : 1.15));
          total += v; lines.push(`${goodName(w.id)}×${have}/${w.n}，${ok ? '装满' : '不足'}，得 ${v} 文`);
        });
        void full;
        return { lines, ok: wants.some((_, i) => picks[`s${i}`]), score: total, max: 500 };
      },
      submit(s, picks) {
        const pv = this.preview(s, picks);
        let full = 0;
        wants.forEach((w, i) => {
          if (!picks[`s${i}`]) return;
          const have = Math.min(w.n, itemCount(s, w.id));
          if (have >= w.n) full++;
          takeItem(s, w.id, have);
        });
        s.coin += pv.score; s.fame += full * 2;
        let text = `船队启航。共收 ${pv.score} 文，装满 ${full} 条船，声望 +${full * 2}。`;
        if (full >= 1) { addItem(s, 'stone', 6 * full); addItem(s, 'wood', 6 * full); text += `\n船上留下木石各 ${6 * full} 件作谢礼。`; }
        if (full === 3 && grantCollect(s, 'fleet_jade')) text += '\n三条船都装满，领队解下腰间一枚玉佩相赠。';
        addLog(s, `行商船队：装满 ${full} 条。`);
        return { text, score: pv.score, max: 500 };
      },
    };
  },
};

export const ACTIVITIES: ActivityDef[] = [HARVEST_CONTEST, TEMPLE_FAIR, MERCHANT_FLEET];
export const ACTIVITY_BY_ID: Record<string, ActivityDef> = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));

export function startActivity(st: GameState, id: string): ActivityState | null {
  const def = ACTIVITY_BY_ID[id];
  if (!def || st.activity) return null;
  const act: ActivityState = { id, startDay: st.day, endDay: st.day + def.days, stage: 0, data: {}, picks: {} };
  def.init(st, act);
  st.activity = act;
  addLog(st, `${def.name}开始了，限 ${def.days} 日。`);
  return act;
}
export function finishActivity(st: GameState, picks: Record<string, string>): PlayResult | null {
  const act = st.activity;
  if (!act) return null;
  const def = ACTIVITY_BY_ID[act.id];
  const spec = def.spec(st, act);
  const res = spec.submit(st, picks);
  act.result = { score: res.score, rank: 0, text: res.text };
  act.stage = 1;
  return res;
}
/** 小玩法界面已经调用过 spec.submit，这里只记录结果 */
export function markActivityDone(st: GameState, res: PlayResult): void {
  const act = st.activity;
  if (!act) return;
  act.result = { score: res.score, rank: 0, text: res.text };
  act.stage = 1;
}
export function activityPending(st: GameState): { def: ActivityDef; act: ActivityState } | null {
  const act = st.activity;
  if (!act || act.stage !== 0) return null;
  return { def: ACTIVITY_BY_ID[act.id], act };
}

// 日结算：过期清理；按条件、概率、间隔随机开启
registerDayHook((st, offline) => {
  const act = st.activity;
  if (act && st.day > act.endDay) { st.activity = null; if (!offline) addLog(st, `${ACTIVITY_BY_ID[act.id]?.name ?? '活动'}结束了。`); }
  if (st.activity || offline || st.day < 8) return;
  for (const def of ACTIVITIES) {
    const nextOk = (st.activityNext[def.id] ?? -1) <= st.day;
    if (!nextOk || !def.canStart(st)) continue;
    if (!chance(st, def.id === 'merchant_fleet' ? 0.04 : 0.25)) continue;
    startActivity(st, def.id);
    st.activityNext[def.id] = st.day + (def.id === 'merchant_fleet' ? 36 : DAYS_PER_YEAR - 24);
    break;
  }
});
void hash01;
