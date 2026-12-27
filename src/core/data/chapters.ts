import type { StoryDef } from '../story';

export type ObjKind = 'plots' | 'harvest' | 'build' | 'pop' | 'food' | 'resident' | 'residentLv' | 'orders' | 'processed' | 'learning' | 'fame' | 'flag' | 'morale' | 'sold';
export interface Objective {
  id: string; text: string; kind: ObjKind; n: number;
  building?: string; resident?: string; flag?: string;
}
export interface ChapterDef {
  id: string; title: string;
  intro: string[];
  opening?: StoryDef;
  objectives: Objective[];
  finale: StoryDef;
  epilogue: string;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'ch1', title: '第一章 荒渡来客',
    intro: [
      '景和十三年，春。沧水改道的第十个年头，渡口的石阶上长满了青苔。',
      '你从郡府带来一纸文书、一把锈钥匙，和一百五十文钱。文书上写：渡口管事，限三年内使渡口"户口复、仓廪实"，否则撤任。',
      '镇上的人不多：老农田伯守着北坡的几垄薄田，孤女阿拾在河滩上拾柴，退下来的老兵韩铁带着一队流民刚好路过——他们本打算去下游，听说这里还有人，才停了脚。',
      '十七张嘴，一个冬天。先把地种起来，把人留住。',
    ],
    objectives: [
      { id: 'o1', text: '开垦 8 块田', kind: 'plots', n: 8 },
      { id: 'o2', text: '累计收获 36 份粮菜', kind: 'harvest', n: 36 },
      { id: 'o3', text: '再起一间住宅（共 2 间）', kind: 'build', n: 2, building: 'house' },
      { id: 'o4', text: '仓中口粮折合 30 份以上', kind: 'food', n: 30 },
      { id: 'o5', text: '镇上人口达到 12', kind: 'pop', n: 12 },
    ],
    finale: {
      id: 'ch1_finale', title: '冬前清点',
      pages: [
        '入冬前一夜，你和田伯、韩铁在仓里点粮。灯芯爆了一下，仓里的影子晃了晃。',
        '粮够了，但不宽裕：若是平均分，每人每日半碗，熬得过冬，却没人有力气开春犁地；若紧着肯下田的人，老弱就要靠邻里接济。',
        '韩铁没有说话，只把一只空碗放在米缸边上。田伯咳了两声："管事，这得你定。"',
      ],
      choices: [
        { id: 'share', label: '开仓均分', hint: '民心 +12，存粮折价约一成；人人有份。', effects: [{ k: 'morale', v: 12 }, { k: 'trust', who: 'tianbo', v: 6 }, { k: 'trust', who: 'ashi', v: 6 }, { k: 'item', id: 'su', v: -10 }, { k: 'flag', id: 'ch1_share' }], result: '你把米倒进每户的缸里。有个老妇哭了，说十年没见过这么满的缸。开春时，所有人都留下来了。' },
        { id: 'work', label: '先紧着下田的人', hint: '开春田里人手更足，民心 -6；韩铁信赖 +8。', effects: [{ k: 'morale', v: -6 }, { k: 'trust', who: 'hantie', v: 8 }, { k: 'learning', v: 10 }, { k: 'flag', id: 'ch1_work' }], result: '你定了规矩：下田的人每日一满碗，其余人半碗，等开春补上。走了两户人家，剩下的人把犁头磨得雪亮。' },
      ],
    },
    epilogue: '冬至那天，渡口升起了第一缕炊烟。陆归舟远远看着，把撑了十年的竹篙靠在了墙上。',
  },
  {
    id: 'ch2', title: '第二章 秋汛',
    intro: [
      '开春之后，有个老艄公从渡头的棚子里走出来，说他叫陆归舟。',
      '"十年前的秋汛夜里，水头一夜涨了两丈。"他指着河湾外那一道断掉的石基，"那是原来的堰。你要在这里种地，就得先把它修回来。"',
      '郡府的旧档里写着：癸卯秋汛，天灾。可陆归舟看着断口，一个字也没说。',
      '这一年的汛期不会等你。渠要通，堰要修，仓里要有粮。',
    ],
    opening: {
      id: 'ch2_weir', title: '堰址',
      pages: [
        '陆归舟领你到河湾，指着两处桩基。',
        '一处在高坡，石料近，工价省，但水头到了下游，护不住低处的田；另一处在低滩，要多运石、多下桩，花得多，却能把整片田圈在堰后。',
        '"从前的人选的是高处，"他说，"我不说对不对。"',
      ],
      choices: [
        { id: 'high', label: '筑在高坡（省钱）', hint: '堤堰造价 ×0.7，防汛效果 ×0.7。', effects: [{ k: 'flag', id: 'weir_high' }, { k: 'trust', who: 'lugui', v: -3 }], result: '你定了高坡。陆归舟点点头，没有劝。工匠们开始砍木料。' },
        { id: 'low', label: '筑在低滩（护田）', hint: '堤堰造价 ×1.3，防汛效果完整。', effects: [{ k: 'flag', id: 'weir_low' }, { k: 'trust', who: 'lugui', v: 8 }], result: '你定了低滩。陆归舟沉默了很久，才伸手去摸那根旧桩："水退下去，桩头还是认得人的。"' },
      ],
    },
    objectives: [
      { id: 'o1', text: '水渠升到 2 级', kind: 'build', n: 2, building: 'canal' },
      { id: 'o2', text: '堤堰升到 2 级', kind: 'build', n: 2, building: 'weir' },
      { id: 'o3', text: '仓中口粮折合 100 份以上', kind: 'food', n: 100 },
      { id: 'o4', text: '镇上人口达到 22', kind: 'pop', n: 22 },
      { id: 'o5', text: '挺过这一年的大汛', kind: 'flag', n: 1, flag: 'flood_survived' },
    ],
    finale: {
      id: 'ch2_finale', title: '汛后',
      pages: [
        '水退之后，河滩上留着一层厚厚的淤泥。田里的人在泥里找自己的犁。',
        '陆归舟蹲在渡口的石阶边，看着那条泡了十年的旧渡船。船板朽了半边。',
        '"渡口要有船，"他说，"没有船，别人不知道这里还有人。"阿拾在一旁小声说，北坡有两户人家的屋顶被水冲塌了。',
      ],
      choices: [
        { id: 'ferry', label: '先修渡船', hint: '木料 -20，渡口声望 +6，陆归舟信赖 +10。', need: { items: { wood: 20 } }, effects: [{ k: 'item', id: 'wood', v: -0 }, { k: 'fame', v: 6 }, { k: 'trust', who: 'lugui', v: 10 }, { k: 'flag', id: 'ch2_ferry' }], result: '新船板钉上去的那天，陆归舟自己撑了第一趟。他没说什么，只在船头系了一条红布。' },
        { id: 'roof', label: '先修北坡的屋顶', hint: '民心 +10，阿拾信赖 +8。', effects: [{ k: 'morale', v: 10 }, { k: 'trust', who: 'ashi', v: 8 }, { k: 'flag', id: 'ch2_roof' }], result: '你让韩铁带人去北坡搭椽子。陆归舟看着空渡口，说："也好。船在这儿，跑不了。"' },
        { id: 'both', label: '都做，但借一笔工钱', hint: '钱 -80；民心 +4，陆归舟信赖 +4；声望 +3。', need: { coin: 80 }, effects: [{ k: 'morale', v: 4 }, { k: 'fame', v: 3 }, { k: 'trust', who: 'lugui', v: 4 }, { k: 'flag', id: 'ch2_both' }], result: '工钱花得肉疼，但渡船和屋顶都动了工。账本上多了一行红字，你把它抄在了第一页。' },
      ],
    },
    epilogue: '秋汛过后，河水清了。渡口的石阶上，有人在洗菜。',
  },
  {
    id: 'ch3', title: '第三章 开市',
    intro: [
      '渡船通了的消息顺着水传开。第一个冲着这条消息来的，是一位姓秦的年轻女子。',
      '秦若汀带着秦记商号的契书。秦家在三条江上有船、有铺、有库，她开门见山："你这里能产粮、能磨面，我替你包销。价钱我定，量你不用愁。"',
      '柳三娘也来了，她手里提着一坛没有封口的酒。"我家的酒窖还在，"她说，"我只要一间坊，一口灶。"',
      '这一章，渡口要有自己的集市，有自己的价。',
    ],
    opening: {
      id: 'ch3_contract', title: '秦记的契书',
      pages: [
        '秦若汀把契书摊在渡头的旧案上。',
        '"三年，镇上的粮和面，我按市价九成全收，现钱，不赊。"她顿了顿，"代价是：三年内你们不能另找行商。"',
        '柳三娘站在后头，没出声，酒坛却被她攥得很紧。',
      ],
      choices: [
        { id: 'sign', label: '签下契书', hint: '立得 300 文，粮价日后 ×0.92；秦若汀信赖 +10，柳三娘信赖 -6。', effects: [{ k: 'coin', v: 300 }, { k: 'flag', id: 'qin_contract' }, { k: 'price', target: 'all', mult: 0.92, days: 200, reason: '秦记契约价' }, { k: 'trust', who: 'qin', v: 10 }, { k: 'trust', who: 'liu', v: -6 }], result: '你按了手印。秦若汀收起契书，笑得很客气。柳三娘把酒坛放回了屋里。' },
        { id: 'refuse', label: '婉拒，自立行市', hint: '不得钱；日后售价不被压；柳三娘信赖 +10，秦若汀信赖 -4。', effects: [{ k: 'flag', id: 'free_market' }, { k: 'trust', who: 'liu', v: 10 }, { k: 'trust', who: 'qin', v: -4 }, { k: 'fame', v: 4 }], result: '你推回了契书。秦若汀并不恼："那我就留下来看看，你这集市到底开不开得起来。"' },
      ],
    },
    objectives: [
      { id: 'o1', text: '建成集市', kind: 'build', n: 1, building: 'market' },
      { id: 'o2', text: '建成磨坊', kind: 'build', n: 1, building: 'mill' },
      { id: 'o3', text: '加工出 8 件成品', kind: 'processed', n: 8 },
      { id: 'o4', text: '完成 3 张订单', kind: 'orders', n: 3 },
      { id: 'o5', text: '渡口声望达到 20', kind: 'fame', n: 20 },
    ],
    finale: {
      id: 'ch3_finale', title: '开市日',
      pages: [
        '开市那天，渡头挤满了人。十年没有这么吵闹过。',
        '摊贩要交摊位钱，按旧例是抽一成。可镇上刚缓过来，有人已经来问："能不能今年先免了？"',
        '秦若汀在人群外看着你。她想知道的是：你是个守账的管事，还是个守人的管事。',
      ],
      choices: [
        { id: 'tax', label: '照旧抽一成', hint: '立得 200 文；民心 -5；秦若汀信赖 +6。', effects: [{ k: 'coin', v: 200 }, { k: 'morale', v: -5 }, { k: 'trust', who: 'qin', v: 6 }, { k: 'flag', id: 'ch3_tax' }], result: '你收了钱，账记得清清楚楚。有人嘀咕，也有人点头："有规矩，才有人敢来。"' },
        { id: 'waive', label: '头一年免收', hint: '民心 +8，声望 +8；柳三娘信赖 +6。', effects: [{ k: 'morale', v: 8 }, { k: 'fame', v: 8 }, { k: 'trust', who: 'liu', v: 6 }, { k: 'flag', id: 'ch3_waive' }], result: '你当众宣布头一年不收摊钱。喧闹声忽然停了一息，然后更大声地爆开。' },
      ],
    },
    epilogue: '集市立起来的第三天，有人从上游划船来，问这里是不是"那个又能卖粮又能买布的渡口"。',
  },
  {
    id: 'ch4', title: '第四章 学堂',
    intro: [
      '渡口的东头有一间没了屋顶的旧学堂，里面坐着一个人，在给五六个孩子讲《千字文》。',
      '他叫沈砚秋，是三次落榜的书生。第三次落榜的那一年，他替一个老人写了份状子，状告郡里的某个吏员克扣堤料。状子没递上去，他的名字倒从此被人记下了。',
      '"癸卯年那道堰，"他对你说，"账上的石料，比实际垒进去的多了三成。"',
      '办学堂，不只为识字。账要有人会算，旧案要有人会读。',
    ],
    objectives: [
      { id: 'o1', text: '学堂升到 2 级', kind: 'build', n: 2, building: 'school' },
      { id: 'o2', text: '学识积累到 150', kind: 'learning', n: 150 },
      { id: 'o3', text: '镇上人口达到 40', kind: 'pop', n: 40 },
      { id: 'o4', text: '沈砚秋信赖度达到 40', kind: 'resident', n: 40, resident: 'shen' },
      { id: 'o5', text: '累计卖出所得 3000 文', kind: 'sold', n: 3000 },
    ],
    finale: {
      id: 'ch4_finale', title: '旧案',
      pages: [
        '沈砚秋把一摞抄本放在案上，纸边还有水渍。',
        '"癸卯年的堰料账，原本在郡府库里，我抄了副本。当年经手的吏员，如今在郡里做了主簿。"他看着你，"你是郡府派来的人。这份东西，递上去，还是压下来，得你自己拿主意。"',
        '陆归舟站在门外，没有进来。',
      ],
      choices: [
        { id: 'open', label: '公开案卷', hint: '民心 +10，声望 +10；日后郡府的支用审批会变慢（粮价 ×0.96，限期）。', effects: [{ k: 'morale', v: 10 }, { k: 'fame', v: 10 }, { k: 'trust', who: 'shen', v: 12 }, { k: 'trust', who: 'lugui', v: 10 }, { k: 'price', target: 'all', mult: 0.96, days: 80, reason: '郡府设阻' }, { k: 'flag', id: 'ch4_open' }], result: '你把抄本贴在了渡头的告示墙上。有人读，有人念，陆归舟终于走进了学堂，把手按在那张纸上。' },
        { id: 'hold', label: '暂且压下', hint: '郡府好感：声望 +6、钱 +150；沈砚秋信赖 -8，陆归舟信赖 -8。', effects: [{ k: 'coin', v: 150 }, { k: 'fame', v: 6 }, { k: 'trust', who: 'shen', v: -8 }, { k: 'trust', who: 'lugui', v: -8 }, { k: 'flag', id: 'ch4_hold' }], result: '你把抄本锁进了箱子。沈砚秋只说了一句："你不是第一个这么选的人。"那天晚上，学堂的灯比往日熄得早。' },
      ],
    },
    epilogue: '学堂的屋顶盖上了新瓦。第一个会背完《千字文》的孩子，是阿拾。',
  },
  {
    id: 'ch5', title: '第五章 渡口重开',
    intro: [
      '郡府巡察使的船要来了，说是要验"渡口复开"的实情。三年之期，还剩最后一个冬天。',
      '你把整个渡口看了一遍：田里的粮、仓里的粮、集市的人声、学堂的书声、渡口边的船。',
      '该有的，几乎都有了。只剩最后一件——让别人也相信它是有的。',
    ],
    objectives: [
      { id: 'o1', text: '码头升到 3 级', kind: 'build', n: 3, building: 'dock' },
      { id: 'o2', text: '集市升到 3 级', kind: 'build', n: 3, building: 'market' },
      { id: 'o3', text: '镇上人口达到 60', kind: 'pop', n: 60 },
      { id: 'o4', text: '渡口声望达到 80', kind: 'fame', n: 80 },
      { id: 'o5', text: '仓中口粮折合 300 份以上', kind: 'food', n: 300 },
      { id: 'o6', text: '任一居民升到 5 级', kind: 'residentLv', n: 5 },
    ],
    finale: {
      id: 'ch5_finale', title: '巡察使',
      pages: [
        '巡察使在渡口站了一个下午。他看了田，看了仓，看了集市，也看了那面告示墙。',
        '"渡口复开，我会如实回报。"他说，"另有一件事：按律，复开的渡口须有归属——归官署，则每年定额缴粮，官家护送；归乡里，则自治自理，风险自担；归商号，则有人投钱，但利要分出去。"',
        '他看着你，也看着你身后的人。陆归舟、阿拾、柳三娘、韩铁、沈砚秋、秦若汀、田伯，都站在渡头的石阶上。',
      ],
      choices: [
        { id: 'official', label: '归官署', hint: '稳定：钱 +500，民心 +5；官家定额缴粮。', effects: [{ k: 'coin', v: 500 }, { k: 'morale', v: 5 }, { k: 'flag', id: 'end_official' }], result: '你签了字。渡口有了官印，也有了官粮的定额。陆归舟看着那方印，说："十年了，总算有个名分。"' },
        { id: 'folk', label: '归乡里', hint: '自治：民心 +15，声望 +20。', effects: [{ k: 'morale', v: 15 }, { k: 'fame', v: 20 }, { k: 'flag', id: 'end_folk' }], result: '你让每户按了手印。巡察使看了很久，说这样的文书他还是头一回见。' },
        { id: 'merchant', label: '归商号', hint: '开放：钱 +800；秦若汀信赖 +15，其他人信赖 -3。', effects: [{ k: 'coin', v: 800 }, { k: 'trust', who: 'qin', v: 15 }, { k: 'flag', id: 'end_merchant' }], result: '秦若汀的商号拿出了真金白银，把渡口修成了北上的转运口。有人高兴，有人沉默。' },
      ],
    },
    epilogue: '渡口的名字，从此不再只在旧档里。船来船往，每一盏灯都是被人点起来的。',
  },
];

export const ENDING_TEXT: Record<string, string> = {
  end_official: '【尾声·官渡】渡口归了官署，年年有定额，也年年有官船护送。多年后有人说，青禾渡是郡里最"规矩"的渡口。',
  end_folk: '【尾声·乡渡】渡口由乡里共管。账是公开的，船是大家的。多年后有人说，青禾渡是郡里最"暖"的渡口。',
  end_merchant: '【尾声·商渡】渡口成了商号的转运口，灯火通宵。多年后有人说，青禾渡是郡里最"亮"的渡口。',
};
