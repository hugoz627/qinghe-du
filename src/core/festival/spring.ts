// 春节：腊月廿三 — 正月十五。分日推进，四个小玩法，三段专属人物剧情，十三件收藏。
import { GOOD_BY_ID, goodName, BUY_PRICE } from '../data/goods';
import { basePrice } from '../economy';
import { fromLunar, lunarMonthLength } from '../lunar';
import type { AssignSpec, PlayOption, QuizRound, PlaySpec } from '../play';
import { hash01 } from '../rng';
import { itemCount, takeItem } from '../state';
import type { StoryDef } from '../story';
import type { GameState } from '../types';
import { COUPLETS, RIDDLES } from './content';
import { registerFestival, type FestivalDef, type FestivalStage } from './index';
import { fairSpec } from '../activity';

const eve = (y: number) => fromLunar(y - 1, 12, lunarMonthLength(y - 1, 12));
const lun = (m: number, d: number, rel = 0) => (y: number) => fromLunar(y + rel, m, d);

function pickN<T>(pool: readonly T[], n: number, seed: number): T[] {
  const idx = pool.map((_, i) => ({ i, k: hash01(seed, i * 977 + 13) })).sort((a, b) => a.k - b.k).slice(0, n).map((x) => x.i);
  return idx.map((i) => pool[i]);
}
function shuffleOptions(options: string[], answerIdx: number, seed: number): { options: string[]; answer: number } {
  const order = options.map((_, i) => ({ i, k: hash01(seed, i * 31 + 7) })).sort((a, b) => a.k - b.k).map((x) => x.i);
  return { options: order.map((i) => options[i]), answer: order.indexOf(answerIdx) };
}

// ---- 1 祭灶
const JIZAO: StoryDef = {
  id: 'sp_jizao', title: '祭灶',
  pages: [
    '腊月廿三，小年。渡口那口公用的大灶，十年来第一次被擦得发亮。田伯说，灶王爷今夜要上天去说话，说的是一家一年的好与坏。',
    '"嘴甜点，"他笑着交代，"糖瓜粘住他的牙，他就不好意思说坏话。"阿拾仰着脸，眼睛盯着盘子里那几块黄澄澄的糖。',
    '糖是稀罕东西，渡口只剩小半罐。要供，还是留着给孩子们？',
  ],
  choices: [
    { id: 'sugar', label: '供上糖瓜，请灶王爷多说好话', hint: '得到「糖瓜」收藏；民心 +3。', effects: [{ k: 'morale', v: 3 }, { k: 'collect', id: 'sp_tanggua' }], result: '糖瓜被摆上灶台。孩子们蹲在一旁，眼巴巴地看着香烟升起来。田伯说，灶王爷收了糖，就是收了人情。' },
    { id: 'print', label: '只供一碗清水，把糖留给孩子', hint: '得到「灶君像」收藏；阿拾信赖 +4。', effects: [{ k: 'trust', who: 'ashi', v: 4 }, { k: 'collect', id: 'sp_zaojun' }], result: '你们在灶头贴了一张手绘的灶君像——是阿拾用锅底灰和黄纸画的。画得歪歪扭扭，田伯却说："心诚。"' },
  ],
};
// ---- 2 扫尘
const SAOCHEN: StoryDef = {
  id: 'sp_saochen', title: '扫尘',
  pages: [
    '腊月廿四，扫尘日。"尘"与"陈"同音，扫的是旧年的晦气，也是十年没人打扫的积灰。',
    '渡口有三处最该扫：柳家酒坊的旧窖、渡头的老渡棚、东头那间没了屋顶的旧学堂。人手只够去一处。',
  ],
  choices: [
    { id: 'brewery', label: '去柳家酒坊的旧窖', hint: '柳三娘信赖 +6；收藏「窗花」。', cond: [{ k: 'resident', id: 'liu' }], effects: [{ k: 'trust', who: 'liu', v: 6 }, { k: 'collect', id: 'sp_window' }, { k: 'item', id: 'wine', v: 1 }], result: '窖里的蛛网一扯就是一片。柳三娘在酒坛后面发现一沓夹着干花的红纸——是她亡夫当年剪的窗花。她捏着看了很久，说："今年，贴上。"' },
    { id: 'dock', label: '去渡头的老渡棚', hint: '陆归舟信赖 +6；木料 +8。', cond: [{ k: 'resident', id: 'lugui' }], effects: [{ k: 'trust', who: 'lugui', v: 6 }, { k: 'item', id: 'wood', v: 8 }], result: '渡棚的梁上挂着一排旧缆绳，每一根都打着不同的结。陆归舟一根一根地解开，说每个结，是一个人的名字。' },
    { id: 'school', label: '去旧学堂', hint: '学识 +12；收藏「旧年画」。', effects: [{ k: 'learning', v: 12 }, { k: 'collect', id: 'sp_nianhua' }], result: '你们在学堂的墙角翻出一卷发黄的年画：一个胖娃娃抱着鲤鱼，鲤鱼的眼睛被虫蛀掉了一只。孩子们抢着要补，补好了，贴在学堂门口。' },
  ],
};
// ---- 3 办年货（摆放）
const HOUSEHOLDS: { id: string; who: string; need: string; likes: Record<string, number> }[] = [
  { id: 'lugui', who: '陆归舟', need: '好茶、一口酒', likes: { cha: 3, teacake: 3, wine: 2, su: 1 } },
  { id: 'ashi', who: '阿拾', need: '甜的、软的', likes: { teacake: 3, flour: 3, gua: 2, dou: 2 } },
  { id: 'liu', who: '柳三娘', need: '酿酒、做糕的好米', likes: { dao: 3, flour: 3, su: 2, mai: 2 } },
  { id: 'hantie', who: '韩铁', need: '烈酒和扎实的吃食', likes: { wine: 3, flour: 2, dou: 2, mai: 2 } },
  { id: 'tianbo', who: '田伯', need: '过冬的衣裳、一包药', likes: { cloth: 3, herb: 3, ma: 2, ai: 2 } },
];
function nianhuoSpec(st: GameState): AssignSpec {
  const hh = HOUSEHOLDS.filter((h) => st.residents[h.id]?.present);
  const budget = 80 + st.pop * 4;
  const costOf = (s: GameState, id: string) => (itemCount(s, id) > 0 ? 0 : Math.round(Math.max(3, basePrice(s, id) * 1.5)));
  return {
    kind: 'assign', title: '办年货', submitLabel: '送去',
    intro: `年关到了，家家要置办年货。给每户人家挑一样东西送去——仓里有的先用仓里的，没有的按市价的 1.5 倍现买。预算 ${budget} 文。越合心意，越能把年过热闹。`,
    slots: hh.map((h) => ({ id: h.id, label: h.who, hint: `想要：${h.need}` })),
    options: (s, slot) => {
      const h = hh.find((x) => x.id === slot)!;
      return Object.keys(h.likes).map((id): PlayOption => ({ id, name: goodName(id), have: itemCount(s, id), note: `${itemCount(s, id) > 0 ? '用存货' : '买 ' + costOf(s, id) + ' 文'} · 合心意 ${h.likes[id]}/3` }));
    },
    preview(s, picks) {
      let cost = 0, score = 0; const lines: string[] = [];
      const need: Record<string, number> = {};
      for (const h of hh) {
        const id = picks[h.id]; if (!id) continue;
        need[id] = (need[id] ?? 0) + 1;
        const c = need[id] > itemCount(s, id) ? Math.round(Math.max(3, basePrice(s, id) * 1.5)) : 0;
        cost += c; score += h.likes[id] ?? 0;
        lines.push(`${h.who}：${goodName(id)}（心意 ${h.likes[id] ?? 0}/3${c ? '，花 ' + c : ''}）`);
      }
      lines.push(`合计花费 ${cost} / 预算 ${budget}`);
      return { lines, ok: hh.length > 0 && hh.every((h) => picks[h.id]) && cost <= budget && s.coin >= cost, score, max: hh.length * 3 };
    },
    submit(s, picks) {
      const pv = this.preview(s, picks);
      const need: Record<string, number> = {};
      for (const h of hh) {
        const id = picks[h.id]; need[id] = (need[id] ?? 0) + 1;
        const have = itemCount(s, id);
        if (have > 0) takeItem(s, id, 1); else s.coin -= Math.round(Math.max(3, basePrice(s, id) * 1.5));
        const liked = h.likes[id] ?? 0;
        s.residents[h.id].trust = Math.min(100, s.residents[h.id].trust + liked);
      }
      return { text: `一家家送过去，大家都说今年的年货"办得有心"。心意共 ${pv.score}/${pv.max}。`, score: pv.score, max: pv.max };
    },
  };
}
// ---- 4 写春联（问答）
function chunlianSpec(year: number): PlaySpec {
  const rounds: QuizRound[] = pickN(COUPLETS, 5, year * 7 + 1).map((c, i) => {
    const wrong = c.wrong.slice(0, 2);
    const sh = shuffleOptions([c.down, ...wrong], 0, year * 13 + i);
    return { q: `上联：${c.up}\n请选出对得上的下联。`, options: sh.options, answer: sh.answer, explain: c.why };
  });
  return {
    kind: 'quiz', title: '对春联', intro: '沈砚秋在渡口的案子上摆了红纸，写好了上联，请大家对下联。春联讲究：字数相等，上联收在仄声、下联收在平声，词性两两相对。',
    rounds,
    submit: (_s, correct, total) => ({ text: `对出 ${correct}/${total} 副。红纸一张张晾在渡头，墨香随风飘开。`, score: correct, max: total }),
  };
}
// ---- 5 备年夜饭（摆放）
interface Dish { name: string; luck: number; note: string }
const DISHES: Record<string, Record<string, Dish>> = {
  main: { dao: { name: '白米饭', luck: 2, note: '"年年有饭"' }, flour: { name: '白面馒头', luck: 3, note: '"发"' }, su: { name: '小米饭', luck: 1, note: '朴实' }, mai: { name: '麦面饼', luck: 1, note: '实在' } },
  hot: { luo: { name: '萝卜烧', luck: 3, note: '"好彩头"（菜头）' }, cai: { name: '清炒青菜', luck: 2, note: '"亲亲热热"' }, dou: { name: '五香豆', luck: 2, note: '"福豆"' }, gua: { name: '糖拌瓜', luck: 2, note: '"瓜瓞绵绵"' } },
  soup: { dou: { name: '豆羹', luck: 2, note: '暖胃' }, luo: { name: '萝卜汤', luck: 2, note: '清甜' }, cai: { name: '青菜汤', luck: 1, note: '清淡' }, gua: { name: '瓜汤', luck: 1, note: '解腻' } },
  sweet: { teacake: { name: '茶饼', luck: 3, note: '"甜甜蜜蜜"' }, flour: { name: '年糕', luck: 3, note: '"步步高"' }, gua: { name: '蜜瓜', luck: 2, note: '甜' } },
  drink: { wine: { name: '屠苏酒', luck: 3, note: '"驱邪迎福"' }, cha: { name: '清茶', luck: 2, note: '"清清爽爽"' }, herb: { name: '艾草茶', luck: 1, note: '养人' } },
};
const DISH_SLOTS: { id: keyof typeof DISHES; label: string }[] = [
  { id: 'main', label: '主食' }, { id: 'hot', label: '热菜' }, { id: 'soup', label: '汤羹' }, { id: 'sweet', label: '甜点' }, { id: 'drink', label: '酒水' },
];
function nianyefanSpec(): AssignSpec {
  return {
    kind: 'assign', title: '备年夜饭', submitLabel: '开席',
    intro: '年夜饭讲究"五样齐"：主食、热菜、汤羹、甜点、酒水。每一样都有彩头，从仓里挑。五样齐全再加三分。',
    slots: DISH_SLOTS.map((s) => ({ id: s.id as string, label: s.label, hint: '' })),
    options: (st, slot) => Object.entries(DISHES[slot]).filter(([id]) => itemCount(st, id) > 0).map(([id, d]): PlayOption => ({ id, name: d.name, have: itemCount(st, id), note: `${d.note} · 彩头 ${d.luck}/3 · 用 ${goodName(id)}` })),
    preview(st, picks) {
      let score = 0; const lines: string[] = []; let n = 0;
      const used: Record<string, number> = {};
      let enough = true;
      for (const s of DISH_SLOTS) {
        const id = picks[s.id as string]; if (!id) continue;
        n++; used[id] = (used[id] ?? 0) + 1;
        if (used[id] > itemCount(st, id)) enough = false;
        const d = DISHES[s.id][id]; score += d.luck; lines.push(`${s.label}：${d.name}（${d.note}）+${d.luck}`);
      }
      if (n === DISH_SLOTS.length) { score += 3; lines.push('五样齐全 +3'); }
      if (!enough) lines.push('仓里的东西不够用在两处');
      return { lines, ok: n >= 3 && enough, score, max: 18 };
    },
    submit(st, picks) {
      const pv = this.preview(st, picks);
      for (const s of DISH_SLOTS) { const id = picks[s.id as string]; if (id) takeItem(st, id, 1); }
      return { text: pv.score >= 12 ? '满桌的菜冒着热气，全镇人围着坐了三桌，谁也舍不得先动筷子。' : pv.score >= 8 ? '菜不算满，但每一样都是自家种的、自家做的。' : '桌上有些清简，但灯是亮的，人是齐的。', score: pv.score, max: 18 };
    },
  };
}
// ---- 6 守岁
const SHOUSUI: StoryDef = {
  id: 'sp_shousui', title: '守岁',
  pages: [
    '除夕夜，渡口摆了三桌年夜饭。炉火很旺，窗纸上映着人影。孩子们吃饱了就在桌边打盹，大人们压低了声音说话。',
    '你注意到，最里头的那张桌子旁边，多放了一把椅子和一副碗筷。碗里是满的，筷子并拢摆好。没人去坐，也没人去收。',
    '陆归舟坐在椅子旁边，一口一口地喝着酒，没有说话。韩铁的碗边，也照旧放着一只空碗。',
  ],
  choices: [
    { id: 'sit', label: '在那把空椅旁坐下，陪他守岁', hint: '陆归舟信赖 +8；收藏「守岁灯」。', cond: [{ k: 'resident', id: 'lugui' }], effects: [{ k: 'trust', who: 'lugui', v: 8 }, { k: 'morale', v: 3 }, { k: 'collect', id: 'sp_shousui' }], result: '你们谁也没提那个名字。到了子时，陆归舟起身，把那碗饭倒进了江里，说："远儿，爹给你守过岁了。"远处，爆竹声一阵接着一阵。' },
    { id: 'toast', label: '举杯，敬所有没能回来的人', hint: '民心 +6；声望 +2；陆归舟、韩铁、柳三娘信赖各 +3。', effects: [{ k: 'morale', v: 6 }, { k: 'fame', v: 2 }, { k: 'trust', who: 'lugui', v: 3 }, { k: 'trust', who: 'hantie', v: 3 }, { k: 'trust', who: 'liu', v: 3 }], result: '你站起来，没有说话，只是把酒洒在了地上。一桌接着一桌，所有人都站了起来。灯花爆了一声。' },
    { id: 'noise', label: '招呼孩子们去放爆竹，冲淡气氛', hint: '民心 +4；陆归舟信赖 -2。', effects: [{ k: 'morale', v: 4 }, { k: 'trust', who: 'lugui', v: -2 }], result: '孩子们欢呼着冲出门，一串鞭炮炸响了夜空。陆归舟抬头看了你一眼，没有说什么，把酒碗倒扣在了桌上。' },
  ],
};
// ---- 7 拜年
const BAINIAN: StoryDef = {
  id: 'sp_bainian', title: '拜年',
  pages: [
    '正月初一，天刚亮，渡口家家开了门。"过年好！"的声音从东头传到西头。你沿着土路挨家拜年。',
    '田伯一家递给你一把炒豆；沈砚秋在门口贴了新写的"福"；韩铁没说话，只是给你拱了拱手。孩子们追在你后面，伸着手要糖。',
    '拜年的人手有限，你得想想：先去哪家？',
  ],
  choices: [
    { id: 'packet', label: '给孩子们发红封', hint: '钱 -30；民心 +6；收藏「红封」。', need: { coin: 30 }, effects: [{ k: 'morale', v: 6 }, { k: 'trust', who: 'ashi', v: 4 }, { k: 'collect', id: 'sp_redpacket' }], result: '你用红纸包了铜钱，一人一份。阿拾把自己那份又塞回你手里："我不要，我已经有压岁的了。"她笑得眼睛弯弯的。' },
    { id: 'wine', label: '先去柳家，喝一杯春酒', hint: '柳三娘信赖 +8；民心 +3；收藏「春酒盏」。', cond: [{ k: 'resident', id: 'liu' }], effects: [{ k: 'trust', who: 'liu', v: 8 }, { k: 'morale', v: 3 }, { k: 'collect', id: 'sp_springwine' }], result: '柳三娘从酒窖里取出一小坛封了十年的酒。"这是他走那年封的，"她说，"今年想开。"酒入口有点苦，后味是甜的。' },
    { id: 'all', label: '每家作个揖就走', hint: '民心 +2；声望 +1。', effects: [{ k: 'morale', v: 2 }, { k: 'fame', v: 1 }], result: '你走了一圈，脚底磨出了泡。但每扇门里都有人对你说了一句"新年好"。' },
  ],
};
// ---- 8 庙会
function miaohuiSpec(st: GameState, year: number): PlaySpec {
  const kids = 2 + Math.floor(hash01(year, 5) * 4), old = 2 + Math.floor(hash01(year, 9) * 4);
  void st;
  return fairSpec({ kids, old, trader: Math.max(1, 10 - kids - old) }, { title: '春节庙会', collect: 'sp_mask', collectText: '庙祝送了你一副小面具，说是庙会的"开门红"。', threshold: 90 });
}
// ---- 9 猜灯谜（问答）
function dengmiSpec(year: number, dayOffset: number): PlaySpec {
  const rs = pickN(RIDDLES, 5, year * 31 + dayOffset * 3).map((r, i): QuizRound => {
    const sh = shuffleOptions(r.options, r.answer, year * 17 + i + dayOffset);
    return { q: r.q, options: sh.options, answer: sh.answer, explain: `谜底：${r.options[r.answer]}。${r.hint}` };
  });
  return {
    kind: 'quiz', title: '猜灯谜', intro: '渡头挂起了一排排灯，每盏灯下坠着一张红纸，上面是自家人写的谜面。猜中了，可以去摘灯。五个谜，每个选一个答案。',
    rounds: rs,
    submit: (_s, c, t) => ({ text: `猜中 ${c}/${t} 个。${c >= 4 ? '摘灯的人排起了队。' : '剩下的谜面，留给明年的灯。'}`, score: c, max: t }),
  };
}
// ---- 10 元宵夜
const YUANXIAO: StoryDef = {
  id: 'sp_yuanxiao', title: '元宵夜',
  pages: [
    '正月十五，月亮圆得像一块打磨过的银盘。渡口的灯会开了，家家户户都把灯挂了出来，一条灯河从渡头流向田埂。',
    '阿拾蹲在河边，手里捧着一盏小小的荷花灯，灯芯里压着那半块木牌的拓印——她用炭灰拓下来的。',
    '"放灯，要许愿，"她说，"我不知道该许什么。我想，大概是——让那夜在水里的人，都有一盏灯。"',
  ],
  choices: [
    { id: 'float', label: '陪她把这盏荷花灯放进江里', hint: '阿拾信赖 +8；民心 +5；收藏「荷花灯」。', cond: [{ k: 'resident', id: 'ashi' }], effects: [{ k: 'trust', who: 'ashi', v: 8 }, { k: 'morale', v: 5 }, { k: 'collect', id: 'sp_lotus' }], result: '灯顺着水漂远了。阿拾一直看着，直到它变成一个小小的光点，与下游的灯混在一起。她说："它会找到的。"' },
    { id: 'all', label: '让全镇的人一起放灯', hint: '钱 -20；民心 +8；声望 +4。', effects: [{ k: 'coin', v: -20 }, { k: 'morale', v: 8 }, { k: 'fame', v: 4 }], result: '一声锣响，几十盏灯同时落入水中。江面上一片柔和的光，对岸有人看见了，也点起了灯回应。' },
    { id: 'watch', label: '站在岸边，静静地看', hint: '民心 +2。', effects: [{ k: 'morale', v: 2 }], result: '你站了很久。灯来灯往，没有人说话。' },
  ],
};

const stories: Record<string, StoryDef> = { jizao: JIZAO, saochen: SAOCHEN, shousui: SHOUSUI, bainian: BAINIAN, yuanxiao: YUANXIAO };
void BUY_PRICE; void GOOD_BY_ID;

const mk = (id: string, name: string, when: string, desc: string, start: (y: number) => ReturnType<typeof fromLunar>, play: FestivalStage['play'], extra: Partial<FestivalStage> = {}): FestivalStage => ({ id, name, when, desc, start, play, ...extra });
const storyStage = (sk: keyof typeof stories, base?: FestivalStage['base']) => () => ({ kind: 'story' as const, story: stories[sk], done: () => ({ text: '', score: 1, max: 1 }) });

export const SPRING: FestivalDef = {
  id: 'spring', name: '春节', tagline: '腊月廿三到正月十五：祭灶、办年货、写春联、年夜饭、拜年、庙会、灯会。', decor: 'spring',
  window: (y) => ({ start: fromLunar(y - 1, 12, 23), end: fromLunar(y, 1, 15) }),
  collection: [
    { id: 'sp_zaojun', name: '灶君像', desc: '阿拾用锅底灰画的灶王爷，歪歪扭扭，贴在公灶头上。' },
    { id: 'sp_tanggua', name: '糖瓜', desc: '小年祭灶的糖，粘住灶王爷的牙。' },
    { id: 'sp_window', name: '窗花', desc: '柳三娘亡夫剪的红窗花，夹在酒坛后头，十年未褪。' },
    { id: 'sp_nianhua', name: '旧年画', desc: '学堂墙角翻出来的娃娃抱鲤，缺了一只鱼眼，后来孩子们补上了。' },
    { id: 'sp_gift', name: '年货篮', desc: '各家回赠的小礼，装了一整篮。' },
    { id: 'sp_fu', name: '福字春联', desc: '渡口第一副红底金字的春联。' },
    { id: 'sp_tuanyuan', name: '团圆图', desc: '除夕夜三桌人围坐的一幅白描，沈砚秋随手画的。' },
    { id: 'sp_shousui', name: '守岁灯', desc: '陆归舟为空位留的那盏小灯。' },
    { id: 'sp_redpacket', name: '红封', desc: '一个用旧红纸包的压岁钱封。' },
    { id: 'sp_springwine', name: '春酒盏', desc: '柳家的春酒盏，盏底有一个"等"字。' },
    { id: 'sp_mask', name: '庙会面具', desc: '庙祝送的小面具，涂着年兽的笑脸。' },
    { id: 'sp_zouma', name: '走马灯', desc: '灯会上摘下的第一盏灯，里面有一圈骑马的剪影。' },
    { id: 'sp_rabbit', name: '兔子灯', desc: '五谜全中的奖品，兔子的眼睛是两粒红豆。' },
    { id: 'sp_lotus', name: '荷花灯', desc: '元宵夜和阿拾一起放的灯，灯芯里压着木牌的拓印。' },
  ],
  stages: [
    mk('jizao', '祭灶', '腊月廿三', '小年到了，公灶要祭。', lun(12, 23, -1), storyStage('jizao'), { base: { coin: 10, morale: 1 } }),
    mk('saochen', '扫尘', '腊月廿四', '扫旧岁的尘，翻出十年的旧物。', lun(12, 24, -1), storyStage('saochen'), { base: { coin: 10 } }),
    mk('nianhuo', '办年货', '腊月廿五起', '给各户置办年货，预算有限。', lun(12, 25, -1), (st) => nianhuoSpec(st), {
      reward: (r) => [{ coin: 25, morale: 2 }, ...(r.score >= r.max * 0.8 ? [{ collect: 'sp_gift', coin: 30, fame: 3 }] : [])],
    }),
    mk('chunlian', '写春联', '腊月廿八起', '沈砚秋摆好了红纸，请大家对下联。', lun(12, 28, -1), (_st, y) => chunlianSpec(y), {
      reward: (r) => [{ coin: 15 }, ...(r.score >= 4 ? [{ collect: 'sp_fu', coin: 25 }] : []), ...(r.score >= 5 ? [{ fame: 3 }] : [])],
    }),
    mk('nianyefan', '备年夜饭', '除夕', '五样齐，家宴开。', eve, () => nianyefanSpec(), {
      reward: (r) => [{ morale: 3, coin: 10 }, ...(r.score >= 12 ? [{ collect: 'sp_tuanyuan', morale: 8, fame: 3 }] : r.score >= 8 ? [{ morale: 4 }] : [])],
    }),
    mk('shousui', '守岁', '除夕夜', '陆归舟的空位。', eve, storyStage('shousui'), { base: { coin: 10 } }),
    mk('bainian', '拜年', '正月初一', '挨家拜年。', lun(1, 1), storyStage('bainian'), { base: { coin: 10 } }),
    mk('miaohui', '庙会', '正月初三起', '社庙前的春节集，三个摊位怎么摆。', lun(1, 3), (st, y) => miaohuiSpec(st, y), {}),
    mk('dengmi', '猜灯谜', '正月十一起', '灯会开始，五个谜。', lun(1, 11), (_st, y) => dengmiSpec(y, 0), {
      reward: (r) => [{ coin: 15 }, ...(r.score >= 4 ? [{ collect: 'sp_zouma', coin: 25 }] : []), ...(r.score >= 5 ? [{ collect: 'sp_rabbit', fame: 3 }] : [])],
    }),
    mk('yuanxiao', '元宵夜', '正月十五', '放灯的夜晚，只此一晚。', lun(1, 15), storyStage('yuanxiao'), { base: { coin: 10, morale: 1 } }),
  ],
};
registerFestival(SPRING);
void shuffleOptions;
