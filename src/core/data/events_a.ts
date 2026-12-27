// 随机事件（一）：天气、来客、商机。约定：每个事件的最后一个选项是"不理会 / 最保守"，搁置过久时按它处理。
import type { EventDef } from '../story';

export const EVENTS_A: EventDef[] = [
  // ---------------- 天气 ----------------
  {
    id: 'w_late_frost', title: '倒春寒', category: 'weather', weight: 8, cooldown: 60,
    cond: [{ k: 'season', in: [0] }, { k: 'hasCrop' }],
    pages: ['后半夜起了霜，田埂上白茫茫一片。田伯披着蓑衣在地头来回走，说嫩苗最怕的就是这一夜。', '柴火是现成的，可烧了就少一份修房子的料。'],
    choices: [
      { id: 'smoke', label: '堆柴熏烟护苗', hint: '木料 -6，苗不受损。', need: { items: { wood: 6 } }, effects: [], result: '你让人在上风口点起湿柴，白烟压住了寒气。天亮时，苗叶上只有一点水珠。' },
      { id: 'cover', label: '发动大家盖草帘', hint: '民心 -2，约一成的苗受冻。', effects: [{ k: 'morale', v: -2 }, { k: 'damage', pct: 0.1 }], result: '人手不够，帘子只盖了一半。冻死的苗被拔掉，补种了新的。' },
      { id: 'leave', label: '听天由命', hint: '约三成的苗受冻。', effects: [{ k: 'damage', pct: 0.3 }], result: '天亮后，一片田叶子发了黑。田伯蹲在地头没说话。' },
    ],
  },
  {
    id: 'w_drought', title: '久旱不雨', category: 'weather', weight: 9, cooldown: 50,
    cond: [{ k: 'season', in: [1] }, { k: 'hasCrop' }, { k: 'weather', in: ['drought', 'sunny'] }],
    pages: ['河水退下去一截，渠底露出白花花的石头。南坡的人天不亮就在渠口排队。', '有人说该去社庙求雨，有人说不如挖口井。'],
    choices: [
      { id: 'well', label: '出钱挖井', hint: '钱 -40；所有田肥力 +3（淤泥翻上来）；民心 +3。', need: { coin: 40 }, effects: [{ k: 'fert', v: 3 }, { k: 'morale', v: 3 }], result: '井挖了三丈深，出水了。队伍散开，人们提着桶往自家田里走。' },
      { id: 'pray', label: '设坛求雨', hint: '钱 -10；民心 +4；结果听天由命。', need: { coin: 10 }, effects: [{ k: 'morale', v: 4 }, { k: 'damage', pct: 0.1 }], result: '社庙前香火很旺，雨没有立刻来，但人心稳了些。' },
      { id: 'ration', label: '按户限水', hint: '民心 -4；少量作物枯死。', effects: [{ k: 'morale', v: -4 }, { k: 'damage', pct: 0.15 }], result: '你定了规矩，每户每日两担水。有人骂，也有人默默照做。' },
    ],
  },
  {
    id: 'w_hail', title: '夏日冰雹', category: 'weather', weight: 6, cooldown: 70,
    cond: [{ k: 'season', in: [1, 2] }, { k: 'hasCrop' }],
    pages: ['天黑得很快，云底翻着黄。随后，鸡蛋大的冰雹砸了下来，瓦片噼啪响。', '你能做的不多：要么让人冲进田里抢收能收的，要么躲起来。'],
    choices: [
      { id: 'rush', label: '组织人抢收', hint: '民心 -3；仅两成作物受损。', effects: [{ k: 'morale', v: -3 }, { k: 'damage', pct: 0.2 }], result: '大家顶着箩筐往田里跑，收了能收的。有人额头被砸出了血。' },
      { id: 'cover', label: '拿草席与门板盖住', hint: '木料 -8；约一成作物受损。', need: { items: { wood: 8 } }, effects: [{ k: 'damage', pct: 0.1 }], result: '你们把能拆的门板都拆了。冰雹过后，一半的苗还立着。' },
      { id: 'hide', label: '先保人，不管田', hint: '约四成作物受损。', effects: [{ k: 'damage', pct: 0.4 }], result: '人都进了屋。雨停之后出来，田里一片狼藉。' },
    ],
  },
  {
    id: 'w_early_snow', title: '瑞雪', category: 'weather', weight: 7, cooldown: 60,
    cond: [{ k: 'season', in: [3] }],
    pages: ['雪下了一夜，田埂都看不见了。阿拾裹着旧袄在雪地里踩来踩去，说今年的麦子有福了。', '田伯说，瑞雪兆丰年，是一个说法；真要兆，得人撒一把灰。'],
    choices: [
      { id: 'ash', label: '收集草木灰撒田', hint: '所有田肥力 +6；民心 +2。', effects: [{ k: 'fert', v: 6 }, { k: 'morale', v: 2 }], result: '一家一户送来了灶灰。雪化了，灰也化进了泥里。' },
      { id: 'play', label: '让孩子们去堆雪人', hint: '民心 +5。', effects: [{ k: 'morale', v: 5 }], result: '渡口的空地上堆起了十几个雪人，其中一个还戴了韩铁的旧头巾。' },
      { id: 'ignore', label: '不管它', hint: '无事发生。', effects: [], result: '雪下了三天。' },
    ],
  },
  // ---------------- 来客 ----------------
  {
    id: 'v_pedlar', title: '货郎', category: 'visitor', weight: 10, cooldown: 25,
    cond: [{ k: 'chapterGte', v: 0 }],
    pages: ['一个挑着担子的货郎摇着拨浪鼓走进渡口，担子两头挂着针线、盐巴、麦芽糖，还有一小袋不知名的种子。'],
    choices: [
      { id: 'seed', label: '买下那袋种子', hint: '钱 -30；所有田肥力 +2，另得 6 份肥。', need: { coin: 30 }, effects: [{ k: 'fert', v: 2 }, { k: 'item', id: 'fert', v: 6 }], result: '种子是掺了灰的好种，货郎说是南边来的。你不知真假，但肥倒是实在。' },
      { id: 'candy', label: '买一把麦芽糖分给孩子', hint: '钱 -10；民心 +4；阿拾信赖 +3。', need: { coin: 10 }, effects: [{ k: 'morale', v: 4 }, { k: 'trust', who: 'ashi', v: 3 }], result: '孩子们嘴角都粘着糖渣。阿拾把自己那份分成了两半。' },
      { id: 'no', label: '客气地谢绝', effects: [], result: '货郎摇着拨浪鼓走了，声音很快散在河风里。' },
    ],
  },
  {
    id: 'v_doctor', title: '游医', category: 'visitor', weight: 7, cooldown: 40,
    cond: [{ k: 'moraleLte', v: 65 }, { k: 'popGte', v: 8 }],
    pages: ['一位背着药箱的老先生在渡口歇脚，问有没有人需要看病。镇上有几个孩子夜里咳嗽，老人们的腿脚也不好。'],
    choices: [
      { id: 'treat', label: '请他留几日看诊', hint: '钱 -30；民心 +10。', need: { coin: 30 }, effects: [{ k: 'morale', v: 10 }], result: '游医在渡口住了三天，把全镇人的脉都把了一遍，留下几张方子才走。' },
      { id: 'herb', label: '请他教阿拾认药', hint: '钱 -15；学识 +15；阿拾信赖 +5。', need: { coin: 15 }, cond: [{ k: 'resident', id: 'ashi' }], effects: [{ k: 'learning', v: 15 }, { k: 'trust', who: 'ashi', v: 5 }], result: '阿拾缠着老先生问了一整天，临走时她的篮子里装满了写着字的草药。' },
      { id: 'pass', label: '送他一碗热汤，请他继续赶路', effects: [], result: '老先生道了谢，背起药箱上了船。' },
    ],
  },
  {
    id: 'v_refugees', title: '流民一家', category: 'visitor', weight: 8, cooldown: 35,
    cond: [{ k: 'chapterGte', v: 1 }],
    pages: ['一家五口，两大三小，站在渡头，孩子们的脚已经磨出了血泡。男人说是从北边逃荒来的，听说这儿还有空屋。'],
    choices: [
      { id: 'take', label: '收留他们', hint: '粟 -6；人口 +2；民心 +2。', need: { items: { su: 6 } }, effects: [{ k: 'pop', v: 2 }, { k: 'morale', v: 2 }], result: '一家人被安置在东头的空屋里。第二天，男人就扛着锄头来问哪块地能开。' },
      { id: 'food', label: '给些口粮，请他们继续赶路', hint: '粟 -3；声望 +1。', need: { items: { su: 3 } }, effects: [{ k: 'fame', v: 1 }], result: '男人鞠了好几躬。孩子们回头看了渡口好几次。' },
      { id: 'no', label: '婉拒', hint: '民心 -3。', effects: [{ k: 'morale', v: -3 }], result: '一家人沉默着离开了。有几个镇民在背后叹了口气。' },
    ],
  },
  {
    id: 'v_scholar', title: '过路书生', category: 'visitor', weight: 6, cooldown: 45,
    cond: [{ k: 'chapterGte', v: 2 }],
    pages: ['一个背着书箱的年轻人在渡头等船，却被雨困住了。他说自己要去郡里赶考，路费所剩无几。'],
    choices: [
      { id: 'lodge', label: '留他住几日，请他给孩子们讲书', hint: '粟 -4；学识 +20；民心 +2。', need: { items: { su: 4 } }, effects: [{ k: 'learning', v: 20 }, { k: 'morale', v: 2 }], result: '年轻人在渡口讲了三天书。临走的时候，他留下了一本旧抄本。' },
      { id: 'coin', label: '给他些盘缠', hint: '钱 -20；声望 +2。', need: { coin: 20 }, effects: [{ k: 'fame', v: 2 }], result: '他红着脸收下了，说若有出头之日，必回来看看。' },
      { id: 'pass', label: '指给他最近的客栈', effects: [], result: '书生道了谢，撑着伞走进雨里。' },
    ],
  },
  // ---------------- 商机 ----------------
  {
    id: 't_bulk_buyer', title: '大宗收购', category: 'trade', weight: 8, cooldown: 40,
    cond: [{ k: 'chapterGte', v: 2 }, { k: 'building', id: 'dock', lv: 1 }],
    pages: ['一位姓钱的粮商靠了岸，说下游要办一场大赈济，想在这里收一批粮。价钱他开得很高，但要得急。'],
    choices: [
      { id: 'sell', label: '应下，粮价短期上扬', hint: '谷类价格 ×1.25，持续 8 日；民心 -2。', effects: [{ k: 'price', target: 'su', mult: 1.25, days: 8, reason: '赈济收购' }, { k: 'price', target: 'dao', mult: 1.25, days: 8, reason: '赈济收购' }, { k: 'price', target: 'mai', mult: 1.25, days: 8, reason: '赈济收购' }, { k: 'morale', v: -2 }], result: '钱老板的人在渡头挂起了收粮的幌子。镇上的人看着价牌，不少人心动了。' },
      { id: 'donate', label: '捐出一部分，不求价钱', hint: '粟 -10；声望 +4；民心 +3。', need: { items: { su: 10 } }, effects: [{ k: 'fame', v: 4 }, { k: 'morale', v: 3 }], result: '你让人装了十袋粟，不收钱。钱老板愣了愣，说回去必定宣扬渡口的名字。' },
      { id: 'no', label: '推辞，自家还缺粮', effects: [], result: '钱老板摇头走了。' },
    ],
  },
  {
    id: 't_cheap_seed', title: '良种甩卖', category: 'trade', weight: 7, cooldown: 45,
    cond: [{ k: 'chapterGte', v: 1 }, { k: 'season', in: [0, 2] }],
    pages: ['河上的小贩要赶回南边，手里有一批留种的好籽，想尽快脱手。他开价不低，但你看得出，种子是实打实的。'],
    choices: [
      { id: 'buy', label: '买下全部', hint: '钱 -50；所有田肥力 +5，肥 +4。', need: { coin: 50 }, effects: [{ k: 'fert', v: 5 }, { k: 'item', id: 'fert', v: 4 }], result: '你把籽分给各户试种，拌了灰肥一起下。第二茬，田里的苗明显壮了。' },
      { id: 'half', label: '买一半', hint: '钱 -25；所有田肥力 +2。', need: { coin: 25 }, effects: [{ k: 'fert', v: 2 }], result: '你买了半袋，另一半让小贩转给了邻村。' },
      { id: 'no', label: '不买', effects: [], result: '小贩收起了摊子。' },
    ],
  },
  {
    id: 't_tax', title: '巡税的差役', category: 'trade', weight: 7, cooldown: 60,
    cond: [{ k: 'chapterGte', v: 1 }, { k: 'coinGte', v: 80 }],
    pages: ['郡里派来两个差役，腰里挂着铁尺，说是例行查看渡口的"人丁田亩"。他们的账本很厚。', '带头的差役看着你，不说话，只是笑。'],
    choices: [
      { id: 'pay', label: '照例缴税', hint: '钱 -60；声望 +1。', need: { coin: 60 }, effects: [{ k: 'fame', v: 1 }], result: '你按册子缴了钱，差役在簿子上画了个圈，说渡口"安分"。' },
      { id: 'treat', label: '请他们吃顿饭，把账说细', hint: '钱 -25；粟 -3；少缴，但民心 -1。', need: { coin: 25, items: { su: 3 } }, effects: [{ k: 'morale', v: -1 }], result: '席间你把荒废十年的缘由讲了一遍。差役们放下了铁尺，最后只收了半数。' },
      { id: 'refuse', label: '以"荒年未复"为由拖延', hint: '钱 -30；声望 -2；民心 +2。', effects: [{ k: 'coin', v: -30 }, { k: 'fame', v: -2 }, { k: 'morale', v: 2 }], result: '差役们哼了一声，记了账，说下次再来。镇民们听说你顶住了，都松了口气。' },
    ],
  },
  {
    id: 't_festival_rumor', title: '行市风声', category: 'trade', weight: 6, cooldown: 40,
    cond: [{ k: 'chapterGte', v: 2 }, { k: 'building', id: 'market', lv: 1 }],
    pages: ['秦若汀说，下游一个大户人家办喜事，要采买大量布与酒。消息还没传开，你要不要先囤一手？'],
    choices: [
      { id: 'stock', label: '托她先打听，抬高布和酒的价', hint: '布、酒价格 ×1.3，持续 6 日；钱 -20。', need: { coin: 20 }, effects: [{ k: 'price', target: 'cloth', mult: 1.3, days: 6, reason: '喜事采买' }, { k: 'price', target: 'wine', mult: 1.3, days: 6, reason: '喜事采买' }, { k: 'trust', who: 'qin', v: 3 }], result: '秦若汀把话递了出去。几日里，酒坊和织坊的订货单多了一叠。' },
      { id: 'quiet', label: '不动声色，等消息落实', effects: [{ k: 'trust', who: 'qin', v: 1 }], result: '你没有动。几日后消息传开，价格被各路商家抬了一轮，你只赶上了尾巴。' },
    ],
  },
];
