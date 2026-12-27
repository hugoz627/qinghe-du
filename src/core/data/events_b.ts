// 随机事件（二）：纠纷、丰歉、治安、居民私事。
import type { EventDef } from '../story';

export const EVENTS_B: EventDef[] = [
  // ---------------- 纠纷 ----------------
  {
    id: 'd_water', title: '争水', category: 'dispute', weight: 9, cooldown: 40,
    cond: [{ k: 'building', id: 'canal', lv: 1 }, { k: 'popGte', v: 10 }],
    pages: ['南坡的老李和北坡的周家为了渠口的闸板吵到了渡头。老李说他家田在上游，周家说他家田更旱。两个人都红着眼。'],
    choices: [
      { id: 'fair', label: '轮流放水，立个水牌', hint: '民心 +4；学识 +5。', effects: [{ k: 'morale', v: 4 }, { k: 'learning', v: 5 }], result: '你让人在渠口立了一块木牌，写着每家放水的日子。两个人各自嘟囔了几句，都认了。' },
      { id: 'tianbo', label: '请田伯断个公道', hint: '田伯信赖 +5；民心 +2。', cond: [{ k: 'resident', id: 'tianbo' }], effects: [{ k: 'trust', who: 'tianbo', v: 5 }, { k: 'morale', v: 2 }], result: '田伯蹲在渠边，用手捧了捧水："该下游的，给下游。该上游的，上游也别放干了。"两家人没话说。' },
      { id: 'ignore', label: '让他们自己去吵', hint: '民心 -5。', effects: [{ k: 'morale', v: -5 }], result: '两家吵了一夜，第二天谁也不搭理谁。渡口里弥漫着一种别扭的空气。' },
    ],
  },
  {
    id: 'd_boundary', title: '田界之争', category: 'dispute', weight: 7, cooldown: 50,
    cond: [{ k: 'popGte', v: 10 }],
    pages: ['东头两家人因为一道田埂的位置打了起来，一家说祖上是三尺，一家说是四尺。争到最后，两边都拿出了没人看得懂的旧契。'],
    choices: [
      { id: 'measure', label: '亲自去量，各让半尺', hint: '钱 -10；民心 +3；声望 +1。', need: { coin: 10 }, effects: [{ k: 'morale', v: 3 }, { k: 'fame', v: 1 }], result: '你带着绳尺来回量了三遍，在中间插了块石头。两家各自让了半尺，从此再没吵过。' },
      { id: 'shen', label: '请沈砚秋核对旧契', hint: '沈砚秋信赖 +4；学识 +8。', cond: [{ k: 'resident', id: 'shen' }], effects: [{ k: 'trust', who: 'shen', v: 4 }, { k: 'learning', v: 8 }], result: '沈砚秋看了半天，指出那份"旧契"其实是同一个人在不同年份写的。两家都笑出了声。' },
      { id: 'skip', label: '说一句"自己商量"，转身走了', hint: '民心 -3。', effects: [{ k: 'morale', v: -3 }], result: '两家人最后动了锄头。第二天有人头上缠了布。' },
    ],
  },
  {
    id: 'd_cattle', title: '牲口啃苗', category: 'dispute', weight: 7, cooldown: 35,
    cond: [{ k: 'hasCrop' }, { k: 'popGte', v: 8 }],
    pages: ['一头黄牛挣脱了缰绳，闯进了别人家的田里，啃了一大片嫩苗。牛的主人和田的主人在田埂上对着骂。'],
    choices: [
      { id: 'pay', label: '让牛主赔一份粮', hint: '民心 +1；公平处置。', effects: [{ k: 'morale', v: 1 }], result: '牛主人赔了两袋粟，田主人也消了气。你让人把牛拴在渡头的石桩上，等主人来领。' },
      { id: 'public', label: '渡口出钱补一半', hint: '钱 -20；民心 +4；声望 +1。', need: { coin: 20 }, effects: [{ k: 'morale', v: 4 }, { k: 'fame', v: 1 }], result: '你自掏了一半，劝牛主人出另一半。两个人都不好意思再吵了。' },
      { id: 'leave', label: '不管，各自吃亏', hint: '少量作物受损。', effects: [{ k: 'damage', pct: 0.05 }], result: '那片被啃的田，几天后重新长出了稀稀拉拉的苗。' },
    ],
  },
  {
    id: 'd_wage', title: '工钱争执', category: 'dispute', weight: 6, cooldown: 45,
    cond: [{ k: 'resident', id: 'hantie' }, { k: 'chapterGte', v: 1 }, { k: 'coinGte', v: 60 }],
    pages: ['修渠的几个人在渡头围住了你，说好的日工钱，账房算下来少了一成。韩铁站在人群边上，脸色不好看。', '你知道账没算错，但你也知道，他们为什么眼巴巴地盯着那一成。'],
    choices: [
      { id: 'extra', label: '补上，当作加班钱', hint: '钱 -40；韩铁信赖 +4；民心 +4。', need: { coin: 40 }, effects: [{ k: 'trust', who: 'hantie', v: 4 }, { k: 'morale', v: 4 }], result: '你多发了一成。几个人拿着钱，半天没说出话来。' },
      { id: 'explain', label: '把账摊开给他们看', hint: '民心 -1；学识 +8。', effects: [{ k: 'morale', v: -1 }, { k: 'learning', v: 8 }], result: '账一笔笔念过去，没人再争。有人嘀咕"那下次能不能早点结？"你记下了。' },
      { id: 'stand', label: '坚持按账', hint: '民心 -5；韩铁信赖 -2。', effects: [{ k: 'morale', v: -5 }, { k: 'trust', who: 'hantie', v: -2 }], result: '人群散得很快，也很沉默。韩铁把铁锹往肩上一扛，走了。' },
    ],
  },
  // ---------------- 丰歉 ----------------
  {
    id: 'h_bumper', title: '丰年', category: 'harvest', weight: 8, cooldown: 80,
    cond: [{ k: 'season', in: [2] }, { k: 'hasCrop' }, { k: 'weather', in: ['sunny', 'cloudy'] }],
    pages: ['今年雨水匀，日头足，田里的穗子沉得直不起腰。田伯一大早站在田埂上，哼起了你没听过的调子。', '丰年也有难处：仓容有限，价钱一多，反而贱了。'],
    choices: [
      { id: 'store', label: '多收多存，开仓晒粮', hint: '粟 +15，稻 +8（受仓容限制）。', effects: [{ k: 'item', id: 'su', v: 15 }, { k: 'item', id: 'dao', v: 8 }], result: '你让人在渡口的空地上摊开晒谷。几天里，整个镇子都是新谷的香味。' },
      { id: 'feast', label: '办一场秋社宴，请全镇', hint: '粟 -10；民心 +10；声望 +4。', need: { items: { su: 10 } }, effects: [{ k: 'morale', v: 10 }, { k: 'fame', v: 4 }], result: '渡口摆开了长桌，十年没有过的热闹。陆归舟喝了第一杯酒。' },
      { id: 'sell', label: '趁价高抢着卖', hint: '钱 +80；民心 -1。', effects: [{ k: 'coin', v: 80 }, { k: 'morale', v: -1 }], result: '你把存粮卖给了路过的商船。钱袋子鼓了，仓里却空了一块。' },
    ],
  },
  {
    id: 'h_pests', title: '虫害', category: 'harvest', weight: 8, cooldown: 45,
    cond: [{ k: 'season', in: [1, 2] }, { k: 'hasCrop' }],
    pages: ['阿拾拎着一把被啃得只剩叶脉的叶子来找你："叶子背面有一排排的小虫。"田伯翻了翻，脸色沉了。'],
    choices: [
      { id: 'herb', label: '用艾草烟熏', hint: '钱 -15；作物几乎无损。', need: { coin: 15 }, effects: [], result: '你让人割了艾草，在田头点起一堆堆青烟。虫子顺着叶脉往下掉。' },
      { id: 'hand', label: '发动大家人工捉虫', hint: '民心 -2；约一成作物受损。', effects: [{ k: 'morale', v: -2 }, { k: 'damage', pct: 0.1 }], result: '一家老小跪在田垄里捉虫，捉到了天黑。' },
      { id: 'wait', label: '先观察两天', hint: '约三成作物受损。', effects: [{ k: 'damage', pct: 0.3 }], result: '两天后，虫子翻了一倍。田伯没有说"我早说过"，只是叹了口气。' },
    ],
  },
  {
    id: 'h_wild_rice', title: '田头野稻', category: 'harvest', weight: 5, cooldown: 80,
    cond: [{ k: 'season', in: [2] }, { k: 'chapterGte', v: 1 }],
    pages: ['阿拾在水沟边发现了一丛没人种过的稻，穗子比田里的还饱满。她小心地用手托着，像托着一只刚孵出的雀。'],
    choices: [
      { id: 'seed', label: '采下留种', hint: '稻 +8；田伯信赖 +3。', effects: [{ k: 'item', id: 'dao', v: 8 }, { k: 'trust', who: 'tianbo', v: 3 }], result: '你们把野稻晒干，装进陶罐，贴上标签。田伯说，"来年我们种种看"。' },
      { id: 'protect', label: '在旁边立个木牌，不许动', hint: '声望 +2；阿拾信赖 +4。', effects: [{ k: 'fame', v: 2 }, { k: 'trust', who: 'ashi', v: 4 }], result: '阿拾自己刻了块牌子，写上"野稻，请勿采"。过往的船夫都远远看一眼。' },
      { id: 'leave', label: '随它去', effects: [], result: '野稻在水边自生自灭。' },
    ],
  },
  // ---------------- 治安 ----------------
  {
    id: 's_thief', title: '偷粮', category: 'security', weight: 8, cooldown: 45,
    cond: [{ k: 'building', id: 'granary', lv: 1 }, { k: 'chapterGte', v: 1 }],
    pages: ['清晨清点粮仓，发现门闩被人撬过，少了十几斗粟。地上有一串脚印，通向镇外的破庙。'],
    choices: [
      { id: 'guard', label: '派韩铁夜里守仓，抓到再说', hint: '韩铁信赖 +3；声望 +2。', cond: [{ k: 'resident', id: 'hantie' }], effects: [{ k: 'trust', who: 'hantie', v: 3 }, { k: 'fame', v: 2 }, { k: 'item', id: 'su', v: -6 }], result: '韩铁蹲在仓顶守了两夜，捉到了一个瘦得脱形的少年。他说，孩子是饿的。你让人给了他一碗粥和一份活儿。' },
      { id: 'pursue', label: '去破庙追查', hint: '粟 -6；找回部分，民心 +2。', effects: [{ k: 'item', id: 'su', v: -6 }, { k: 'morale', v: 2 }], result: '破庙里是两个逃荒的汉子，把粟煮了吃了。你没有送官，让他们去修了三天仓门。' },
      { id: 'drop', label: '算了，加固门闩', hint: '粟 -15；木料 -4。', effects: [{ k: 'item', id: 'su', v: -15 }, { k: 'item', id: 'wood', v: -4 }], result: '门闩换成了铁的。可那十几斗粟，再也没有回来。' },
    ],
  },
  {
    id: 's_bandits', title: '江上水匪', category: 'security', weight: 6, cooldown: 70,
    cond: [{ k: 'building', id: 'dock', lv: 1 }, { k: 'chapterGte', v: 2 }, { k: 'coinGte', v: 100 }],
    pages: ['傍晚，一条没挂旗的小船贴着岸靠了过来。船上四五个汉子，腰间鼓鼓。为首的人笑着说，来收"买路钱"。'],
    choices: [
      { id: 'pay', label: '破财免灾', hint: '钱 -80；声望 -1。', need: { coin: 80 }, effects: [{ k: 'fame', v: -1 }], result: '汉子们数了数，客客气气地走了。你把这笔钱记在账本里，旁边画了一个黑圈。' },
      { id: 'fight', label: '请韩铁带人拦着', hint: '成与不成看人手；声望 +4，民心 +3，木料 -6。', cond: [{ k: 'resident', id: 'hantie' }], effects: [{ k: 'fame', v: 4 }, { k: 'morale', v: 3 }, { k: 'item', id: 'wood', v: -6 }, { k: 'trust', who: 'hantie', v: 5 }], result: '韩铁拎着一根扁担站在渡口的栈桥上，喊了一声。几十个镇民从屋里走了出来。水匪们对视了一眼，撑船走了。' },
      { id: 'avoid', label: '让船队暂避，货先不出', hint: '商路停滞：售价 ×0.9，持续 5 日。', effects: [{ k: 'price', target: 'all', mult: 0.9, days: 5, reason: '水路不靖' }], result: '你让人收了灯，船都拖上岸。几天里渡口静得发慌。' },
    ],
  },
  {
    id: 's_fire', title: '失火', category: 'security', weight: 5, cooldown: 80,
    cond: [{ k: 'season', in: [2, 3] }, { k: 'popGte', v: 15 }],
    pages: ['半夜一阵锣响，西头一家的草棚着了。风大，火星飞到了邻家的屋顶上。大家提着桶往渠边跑，有人喊水不够。'],
    choices: [
      { id: 'cut', label: '拆掉邻屋，隔出火道', hint: '木料 -10；民心 -3，但火被拦下。', need: { items: { wood: 10 } }, effects: [{ k: 'morale', v: -3 }], result: '你下了狠心，几间棚屋被推倒。火烧到了空地边上，熄了。天亮后你让人出钱给那几家重新起屋。' },
      { id: 'bucket', label: '集中人手接力挑水', hint: '民心 +2；约一成存粮烧毁。', effects: [{ k: 'morale', v: 2 }, { k: 'item', id: 'su', v: -8 }], result: '水桶从渠边一直传到火场。大火烧了一个时辰，才被压了下去。' },
      { id: 'abandon', label: '先救人，其他的认了', hint: '民心 -6。', effects: [{ k: 'morale', v: -6 }, { k: 'item', id: 'su', v: -15 }], result: '人都救出来了，房子没有。有人坐在灰堆边上，一动不动。' },
    ],
  },
  // ---------------- 居民私事 ----------------
  {
    id: 'p_ashi_herbs', title: '阿拾的篮子', category: 'person', weight: 6, cooldown: 60,
    cond: [{ k: 'resident', id: 'ashi' }, { k: 'season', in: [0, 1, 2] }],
    pages: ['阿拾提着一篮子沾着露水的草，说是沿着北坡采的。她一样一样地给你辨认：这个治咳嗽，这个退烧，这个只能熏屋子。'],
    choices: [
      { id: 'buy', label: '照价收下，存着备用', hint: '钱 -10；艾 +4；阿拾信赖 +3。', need: { coin: 10 }, effects: [{ k: 'item', id: 'ai', v: 4 }, { k: 'trust', who: 'ashi', v: 3 }], result: '阿拾把钱数了两遍，小心地塞进贴身的小布包。' },
      { id: 'teach', label: '请她教你认几味', hint: '学识 +8；阿拾信赖 +5。', effects: [{ k: 'learning', v: 8 }, { k: 'trust', who: 'ashi', v: 5 }], result: '她一本正经地做先生，把一束草塞到你手里："你闻闻，这是不是苦的？"' },
      { id: 'skip', label: '夸她几句，让她回去歇着', effects: [{ k: 'trust', who: 'ashi', v: 1 }], result: '阿拾笑了一下，提着篮子跑了。' },
    ],
  },
  {
    id: 'p_tianbo_saying', title: '田伯的老话', category: 'person', weight: 6, cooldown: 55,
    cond: [{ k: 'resident', id: 'tianbo' }, { k: 'hasCrop' }],
    pages: ['田伯蹲在田埂上抽了半袋烟，忽然说："管事，明年这块地，别种粟了。"你问为什么，他只说，地认得出谁在偷懒。'],
    choices: [
      { id: 'listen', label: '听他的，换种豆养地', hint: '所有田肥力 +5；田伯信赖 +5。', effects: [{ k: 'fert', v: 5 }, { k: 'trust', who: 'tianbo', v: 5 }], result: '你让人在空田里翻了一遍豆茬。田伯说："这才叫养地。"' },
      { id: 'ask', label: '请他把道理讲给大家听', hint: '学识 +10；民心 +2。', effects: [{ k: 'learning', v: 10 }, { k: 'morale', v: 2 }], result: '那天傍晚，渡头的空地上坐了一圈人，听老农讲了一个时辰的轮作。' },
      { id: 'no', label: '笑笑，没接话', effects: [], result: '田伯哼了一声，把烟灰磕在鞋底。' },
    ],
  },
  {
    id: 'p_lugui_fog', title: '雾夜', category: 'person', weight: 5, cooldown: 70,
    cond: [{ k: 'resident', id: 'lugui' }, { k: 'weather', in: ['cloudy', 'rain'] }],
    pages: ['夜里起了大雾。陆归舟独自站在渡头，手里握着那根旧竹篙，一动不动。', '你走过去，他没有回头，只说："这样的雾，我记得。"'],
    choices: [
      { id: 'stay', label: '陪他站一会儿', hint: '陆归舟信赖 +6。', effects: [{ k: 'trust', who: 'lugui', v: 6 }], result: '你们并肩站了很久。雾散的时候，他把竹篙靠在石桩上，说："回去睡吧，管事。"' },
      { id: 'lamp', label: '在渡口点起一盏长明灯', hint: '钱 -10；陆归舟信赖 +4；声望 +1。', need: { coin: 10 }, effects: [{ k: 'trust', who: 'lugui', v: 4 }, { k: 'fame', v: 1 }], result: '你让人挂起了一盏灯。陆归舟看了很久，说，这盏灯该早点点的。' },
      { id: 'leave', label: '不打扰他', effects: [], result: '你转身回了屋。很晚了，渡口那边的人影还在。' },
    ],
  },
];
