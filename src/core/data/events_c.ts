// 随机事件（三）：多步连锁。每条链由一个随机触发的开头，和若干个只能被连锁触发的后续构成；
// 前一步的选择决定后一步是什么、有没有。
import type { EventDef } from '../story';

export const EVENTS_C: EventDef[] = [
  // ===== 链一：商队 =====
  {
    id: 'c_caravan_1', title: '商队求宿', category: 'chain', chain: 'caravan', weight: 7, cooldown: 90,
    cond: [{ k: 'chapterGte', v: 1 }, { k: 'flag', id: 'caravan_started', has: false }],
    pages: ['傍晚来了一支七八人的商队，驮着布匹和药材，说前面的桥被水冲了，想在渡口借宿一晚。领头的是个沉稳的中年人，姓蒋。'],
    choices: [
      { id: 'host', label: '腾出空屋，管一顿饭', hint: '钱 -20，粟 -5；他们会记得这份人情。', need: { coin: 20, items: { su: 5 } }, effects: [{ k: 'flag', id: 'caravan_started' }, { k: 'flag', id: 'caravan_host' }, { k: 'fame', v: 2 }], next: { id: 'c_caravan_2', delay: 6 }, result: '商队在渡口过了一夜。蒋掌柜临走时说："回程再来。"' },
      { id: 'trade', label: '只做买卖：卖些粮给他们', hint: '粟 -8，钱 +60；人情很淡。', need: { items: { su: 8 } }, effects: [{ k: 'coin', v: 60 }, { k: 'flag', id: 'caravan_started' }, { k: 'flag', id: 'caravan_trade' }], next: { id: 'c_caravan_2', delay: 7 }, result: '双方银货两讫。蒋掌柜点点头，说你是个明白人。' },
      { id: 'no', label: '请他们去上游的客栈', effects: [{ k: 'flag', id: 'caravan_started' }], result: '商队谢过，连夜走了。' },
    ],
  },
  {
    id: 'c_caravan_2', title: '商队回程', category: 'chain', chain: 'caravan', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['蒋掌柜的商队从下游折回来了，这次带了更多的货。他在渡头站了一会儿，看了看新修的栈桥和田地，说话客气了许多。', '"上次的事，我家主人听说了。他想问问，渡口愿不愿意和我们订一个长契。"'],
    choices: [
      { id: 'sign', label: '同意长契：定量供货', hint: '之后 20 日布、酒价格 ×1.2；但要先付 40 文定金。', need: { coin: 40 }, effects: [{ k: 'price', target: 'cloth', mult: 1.2, days: 20, reason: '商队长契' }, { k: 'price', target: 'wine', mult: 1.2, days: 20, reason: '商队长契' }, { k: 'flag', id: 'caravan_contract' }], next: { id: 'c_caravan_3', delay: 8 }, result: '你和蒋掌柜在渡头按了手印。他说："三个月后，我再来验货。"' },
      { id: 'gift', label: '收下他们带来的谢礼，不订长契', hint: '钱 +40（若曾招待过则 +40 并得木料 10）；保持自由。', effects: [{ k: 'coin', v: 40 }, { k: 'item', id: 'wood', v: 10 }], result: '蒋掌柜没有勉强，留下了谢礼，说下次再谈。' },
      { id: 'no', label: '婉拒，说渡口还没准备好', effects: [], result: '蒋掌柜拱了拱手："那就等渡口准备好。"' },
    ],
  },
  {
    id: 'c_caravan_3', title: '验货', category: 'chain', chain: 'caravan', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['约定的日子，蒋掌柜带着他的账房来验货。他拿起一匹布，翻来覆去地看；又打开一坛酒，倒了一小杯。', '他没有说话，直到把杯子放下。'],
    choices: [
      { id: 'honest', label: '如实告诉他哪批货瑕疵较多', hint: '声望 +6；商队信赖，往后行商出价更高（售价 ×1.1，30 日）。', effects: [{ k: 'fame', v: 6 }, { k: 'price', target: 'all', mult: 1.1, days: 30, reason: '商队信誉' }], result: '蒋掌柜笑了："这样的人，我才敢订第二笔。"' },
      { id: 'cover', label: '不提瑕疵，照价收货', hint: '钱 +120；声望 -3。', effects: [{ k: 'coin', v: 120 }, { k: 'fame', v: -3 }], result: '货全收走了，钱到手。但蒋掌柜的账房在角落里，把几件货记了号。' },
      { id: 'refund', label: '主动退一半款', hint: '钱 +40；声望 +3。', effects: [{ k: 'coin', v: 40 }, { k: 'fame', v: 3 }], result: '蒋掌柜愣了愣，笑着收回了一半的钱。' },
    ],
  },
  // ===== 链二：时疫 =====
  {
    id: 'c_fever_1', title: '孩子发热', category: 'chain', chain: 'fever', weight: 7, cooldown: 100,
    cond: [{ k: 'season', in: [1, 2] }, { k: 'popGte', v: 12 }, { k: 'moraleLte', v: 75 }, { k: 'flag', id: 'fever_started', has: false }],
    pages: ['东头有两个孩子夜里发起了高热，咳得睡不着。大人慌了神，把你从床上叫起来。', '没有人说是什么病，也没有人敢说不是时疫。'],
    choices: [
      { id: 'isolate', label: '隔出一间屋，煎药看护', hint: '钱 -30，艾 -3；控制得住。', need: { coin: 30 }, effects: [{ k: 'flag', id: 'fever_started' }, { k: 'flag', id: 'fever_control' }, { k: 'item', id: 'ai', v: -3 }], next: { id: 'c_fever_2', delay: 3 }, result: '你让人把两个孩子安置在渡口边的空屋里，煎了一大锅药。其他孩子被叮嘱不许出门。' },
      { id: 'doctor', label: '去渡口请医，不论多贵', hint: '钱 -60；之后一定平安。', need: { coin: 60 }, effects: [{ k: 'flag', id: 'fever_started' }, { k: 'flag', id: 'fever_control' }, { k: 'flag', id: 'fever_doctor' }], next: { id: 'c_fever_2', delay: 3 }, result: '船夫连夜去下游请了一位郎中。他到的时候天刚亮，号完脉说："还来得及。"' },
      { id: 'wait', label: '让孩子们先吃点热汤，看一晚上', effects: [{ k: 'flag', id: 'fever_started' }], next: { id: 'c_fever_2', delay: 2 }, result: '孩子们喝了热汤睡下了。半夜里，隔壁又传来了咳声。' },
    ],
  },
  {
    id: 'c_fever_2', title: '病势', category: 'chain', chain: 'fever', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['几日后，病没有蔓延开，也没有彻底退下去。几户人家在门口挂起了艾草，路上的人都绕着东头走。'],
    choices: [
      { id: 'smoke', label: '全镇焚艾熏屋', hint: '艾 -4（没有就买不到）；民心 +3。', need: { items: { ai: 4 } }, effects: [{ k: 'morale', v: 3 }, { k: 'flag', id: 'fever_smoked' }], next: { id: 'c_fever_3', delay: 4 }, result: '渡口上空飘了三天的青烟。孩子们说，镇子像被一层烟纱罩了起来。' },
      { id: 'soup', label: '每日施一碗姜汤', hint: '钱 -20，粟 -4；民心 +2。', need: { coin: 20, items: { su: 4 } }, effects: [{ k: 'morale', v: 2 }], next: { id: 'c_fever_3', delay: 4 }, result: '韩铁架起大锅，一天煮两锅。喝汤的人排成了一条弯弯的队。' },
      { id: 'close', label: '暂时封了东头的路', hint: '民心 -4，但避免蔓延。', effects: [{ k: 'morale', v: -4 }], next: { id: 'c_fever_3', delay: 4 }, result: '路口立了一根竹竿，上面系着白布。人们不安，却老老实实地绕道。' },
    ],
  },
  {
    id: 'c_fever_3', title: '病愈', category: 'chain', chain: 'fever', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['十日后，两个孩子都退了烧，在渡口的空地上又跑了起来。东头的人们这才敢松一口气。'],
    choices: [
      { id: 'thanks', label: '请全镇吃一顿"平安饭"', hint: '粟 -8；民心 +8；声望 +3。', need: { items: { su: 8 } }, effects: [{ k: 'morale', v: 8 }, { k: 'fame', v: 3 }, { k: 'trust', who: 'ashi', v: 3 }], result: '你们把桌子摆到了渡口空地上。有人端着碗，一边吃一边哭。' },
      { id: 'quiet', label: '悄悄记下教训，加强井水与厕圈', hint: '学识 +15；民心 +2。', effects: [{ k: 'learning', v: 15 }, { k: 'morale', v: 2 }], result: '你让人把井口加了盖，厕圈搬到了下风处。这是以后很多年的规矩。' },
    ],
  },
  // ===== 链三：游方木匠 =====
  {
    id: 'c_carpenter_1', title: '游方木匠', category: 'chain', chain: 'carpenter', weight: 6, cooldown: 100,
    cond: [{ k: 'chapterGte', v: 1 }, { k: 'building', id: 'shed', lv: 1 }, { k: 'flag', id: 'carpenter_started', has: false }],
    pages: ['一个背着刨子的老木匠在渡头站了半晌，说他曾经修过渡口的栈桥，二十年前。', '"现在手脚不利索，只想找个地方，把手艺传下去。"'],
    choices: [
      { id: 'keep', label: '留他在工棚住下', hint: '钱 -15；木料每日略多。', need: { coin: 15 }, effects: [{ k: 'flag', id: 'carpenter_started' }, { k: 'flag', id: 'carpenter_stay' }, { k: 'item', id: 'wood', v: 8 }], next: { id: 'c_carpenter_2', delay: 7 }, result: '老木匠把刨子挂在了工棚的墙上。第二天，大家听见那里有了很久没有的刨木声。' },
      { id: 'pay', label: '请他做一件活，付完工钱就走', hint: '钱 -20，得木料 15。', need: { coin: 20 }, effects: [{ k: 'flag', id: 'carpenter_started' }, { k: 'item', id: 'wood', v: 15 }], result: '他干了一天，收了钱，说手艺人不白住别人的屋。' },
      { id: 'no', label: '客气地谢绝', effects: [{ k: 'flag', id: 'carpenter_started' }], result: '老木匠点点头，背起刨子走向下一个渡口。' },
    ],
  },
  {
    id: 'c_carpenter_2', title: '栈桥的桩', category: 'chain', chain: 'carpenter', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['老木匠绕着渡口的栈桥走了一圈，用锤头一根根敲过去。', '"桩子烂了三成。再不换，开春必塌。"他看着你，"换的话，要二十根好木头。"'],
    choices: [
      { id: 'replace', label: '换桩', hint: '木料 -20；声望 +3；码头相关民心 +3。', need: { items: { wood: 20 } }, effects: [{ k: 'morale', v: 3 }, { k: 'fame', v: 3 }, { k: 'flag', id: 'carpenter_bridge' }], next: { id: 'c_carpenter_3', delay: 8 }, result: '老木匠带着几个后生，在水里打了三天的桩。栈桥重新稳了。' },
      { id: 'patch', label: '先打补丁，凑合过', hint: '木料 -8。', need: { items: { wood: 8 } }, effects: [], next: { id: 'c_carpenter_3', delay: 10 }, result: '补丁上钉了铁箍。老木匠摇着头说："只能撑半年。"' },
      { id: 'wait', label: '等有钱再说', effects: [{ k: 'morale', v: -1 }], result: '老木匠没再提这件事，只是路过栈桥时，会多看一眼。' },
    ],
  },
  {
    id: 'c_carpenter_3', title: '收徒', category: 'chain', chain: 'carpenter', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['老木匠把一套磨亮的刨子和凿子摆在工棚的案上，说他想收一个徒弟。', '"手要稳，心要静，吃得起苦。我看你们这儿有个人合适。"'],
    choices: [
      { id: 'hantie', label: '推荐韩铁', hint: '韩铁信赖 +8；木料 +15。', cond: [{ k: 'resident', id: 'hantie' }], effects: [{ k: 'trust', who: 'hantie', v: 8 }, { k: 'item', id: 'wood', v: 15 }], result: '韩铁被说得红了脸，却收下了凿子。木匠说："你的手有力，缺的是耐心，慢慢来。"' },
      { id: 'ashi', label: '推荐阿拾', hint: '阿拾信赖 +8；学识 +10。', cond: [{ k: 'resident', id: 'ashi' }], effects: [{ k: 'trust', who: 'ashi', v: 8 }, { k: 'learning', v: 10 }], result: '阿拾蹲在木匠旁边看了一下午，第二天做出了一个歪歪扭扭的小板凳。' },
      { id: 'none', label: '谢谢他，说镇上人手都不够', hint: '钱 +30（木匠留下的工钱）；民心 -1。', effects: [{ k: 'coin', v: 30 }, { k: 'morale', v: -1 }], result: '木匠叹了口气，把工具包好，说"那就带走"。临走时，他留下了一把锤子。' },
    ],
  },
  // ===== 链四：郡府来人 =====
  {
    id: 'c_official_1', title: '郡府来人', category: 'chain', chain: 'official', weight: 6, cooldown: 120,
    cond: [{ k: 'chapterGte', v: 2 }, { k: 'popGte', v: 20 }, { k: 'flag', id: 'official_started', has: false }],
    pages: ['郡府来了一位姓顾的主簿，带两个随从，说是"回访渡口复建的情形"。他笑得和气，问话也和气。', '你注意到，他的随从在偷偷看渡口的旧堰桩。'],
    choices: [
      { id: 'open', label: '陪他走一遍，所见皆实', hint: '声望 +3；他会记住你的坦诚。', effects: [{ k: 'flag', id: 'official_started' }, { k: 'flag', id: 'official_open' }, { k: 'fame', v: 3 }], next: { id: 'c_official_2', delay: 6 }, result: '顾主簿一路走，一路点头。末了，他看了一眼堰桩，问："这些，是新的，还是旧的？"' },
      { id: 'gift', label: '备一份薄礼，请他多关照', hint: '钱 -50；顾主簿态度更软，但留了把柄。', need: { coin: 50 }, effects: [{ k: 'flag', id: 'official_started' }, { k: 'flag', id: 'official_gift' }, { k: 'fame', v: 1 }], next: { id: 'c_official_2', delay: 6 }, result: '顾主簿收下了礼，笑意更深："你是个懂事的人。"' },
      { id: 'avoid', label: '说你正忙，请他找沈砚秋', hint: '稍后他会再来。', effects: [{ k: 'flag', id: 'official_started' }], next: { id: 'c_official_2', delay: 8 }, result: '顾主簿的笑容淡了淡，说那就改日。' },
    ],
  },
  {
    id: 'c_official_2', title: '主簿再来', category: 'chain', chain: 'official', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['顾主簿又来了，这次只带了一个随从。他在渡头坐下，让人倒了碗茶，慢条斯理地说：', '"十年前那桩堰案，卷宗我翻过。上面的石料用量，我看着有些奇怪。听说，你们这儿有人比我更清楚。"'],
    choices: [
      { id: 'truth', label: '说出你所知', hint: '声望 +6；民心 +3；日后郡府关系紧张。', effects: [{ k: 'fame', v: 6 }, { k: 'morale', v: 3 }, { k: 'flag', id: 'official_truth' }], next: { id: 'c_official_3', delay: 8 }, result: '顾主簿听完，没有说话，只是把茶放下了。他走的时候，让随从留下了一方印。' },
      { id: 'vague', label: '推说年代久远，不清楚', hint: '钱 +60；声望 -2。', effects: [{ k: 'coin', v: 60 }, { k: 'fame', v: -2 }, { k: 'trust', who: 'lugui', v: -3 }], next: { id: 'c_official_3', delay: 8 }, result: '顾主簿笑笑，说那就算了。陆归舟在远处的石阶上，看了你很久。' },
      { id: 'ask', label: '反问他想知道什么，再决定', hint: '学识 +10。', effects: [{ k: 'learning', v: 10 }], next: { id: 'c_official_3', delay: 8 }, result: '顾主簿不置可否，只是饶有兴味地看了你一眼。' },
    ],
  },
  {
    id: 'c_official_3', title: '公文', category: 'chain', chain: 'official', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['半个月后，一纸公文送到了渡口。盖着郡府的印。'],
    choices: [
      { id: 'read', label: '当众拆开、贴上告示墙', hint: '钱 +100，声望 +4；民心 -2（人心惶惶）。', effects: [{ k: 'coin', v: 100 }, { k: 'fame', v: 4 }, { k: 'morale', v: -2 }], result: '公文上说：渡口复建有功，赏钱一百。至于旧案，"另行查办"四个字写得很小。你把它贴在了告示墙最下面。' },
      { id: 'file', label: '收起来，不声张', hint: '钱 +100；声望 -1。', effects: [{ k: 'coin', v: 100 }, { k: 'fame', v: -1 }], result: '你把公文放进了抽屉，赏钱照收。' },
    ],
  },
  // ===== 链五：走失的孩子 =====
  {
    id: 'c_lost_1', title: '日暮未归', category: 'chain', chain: 'lost', weight: 6, cooldown: 120,
    cond: [{ k: 'resident', id: 'ashi' }, { k: 'chapterGte', v: 1 }, { k: 'flag', id: 'lost_started', has: false }, { k: 'season', in: [0, 1, 2] }],
    pages: ['天黑了，邻家的男孩小栓还没回来。有人说他下午跟着阿拾去河滩采药了，可阿拾一个人回来的，脸色发白。', '"他说想去找沉船，"阿拾说，"我没拦住。"'],
    choices: [
      { id: 'all', label: '敲锣，召集全镇沿河找', hint: '民心 -2；声望 +2；一定能找回。', effects: [{ k: 'flag', id: 'lost_started' }, { k: 'morale', v: -2 }, { k: 'fame', v: 2 }], next: { id: 'c_lost_2', delay: 1, step: 1 }, result: '锣声在渡口上空敲了一遍又一遍。几十盏灯沿着河岸散开。' },
      { id: 'lugui', label: '请陆归舟撑船去下游', hint: '陆归舟信赖 +6；有风险。', cond: [{ k: 'resident', id: 'lugui' }], effects: [{ k: 'flag', id: 'lost_started' }, { k: 'trust', who: 'lugui', v: 6 }], next: { id: 'c_lost_2', delay: 1, step: 1 }, result: '陆归舟没有说话，提起竹篙就走。夜色里，那条船像一片羽毛。' },
      { id: 'wait', label: '再等一等，也许他自己回来', hint: '风险高，民心 -5。', effects: [{ k: 'flag', id: 'lost_started' }, { k: 'morale', v: -5 }], next: { id: 'c_lost_2', delay: 2, step: 1 }, result: '等到半夜，仍然没有消息。阿拾坐在门槛上，一句话也没说。' },
    ],
  },
  {
    id: 'c_lost_2', title: '河滩上的灯', category: 'chain', chain: 'lost', weight: 0, cooldown: 0, chainOnly: true, cond: [],
    pages: ['后半夜，有人在河湾的沙洲上看见了一点微弱的火光。小栓抱着膝盖坐在那里，鞋掉了一只，手里却攥着一块黑漆漆的木板。', '他说是从沉船里摸出来的。'],
    choices: [
      { id: 'carry', label: '背他回家，木板先收着', hint: '阿拾信赖 +5；民心 +5。', effects: [{ k: 'trust', who: 'ashi', v: 5 }, { k: 'morale', v: 5 }, { k: 'flag', id: 'lost_plank' }], result: '小栓一路上都在说对不起。阿拾一句话没说，只是把他的脚泡在了热水里。' },
      { id: 'scold', label: '先狠狠训他一顿', hint: '阿拾信赖 -2；他以后再不敢乱跑。', effects: [{ k: 'trust', who: 'ashi', v: -2 }, { k: 'morale', v: 1 }, { k: 'flag', id: 'lost_plank' }], result: '小栓被训得直哭，却在回去的路上，把木板抱得更紧了。' },
    ],
  },
];
