// 居民个人故事线：每人三段，按章节与信赖度解锁。选择会改变信赖、资源与后续标记。
import type { Choice } from '../story';

export interface Beat {
  id: string; who: string; title: string; chapter: number; trust: number;
  pages: string[]; choices: Choice[];
}
const B = (who: string, step: number, b: Omit<Beat, 'id' | 'who'>): Beat => ({ id: `${who}_${step}`, who, ...b });

export const BEATS: Beat[] = [
  // ---- 田伯 ----
  B('tianbo', 1, { title: '北坡的坟', chapter: 0, trust: 20, pages: [
    '田伯领你上北坡。坡顶有一座没有碑的土坟，坟前压着一块半埋的界石。',
    '"老伴葬在这儿。田契丢了十年，界石歪了，邻地的人说这块地不归我。"他用鞋尖拨了拨土，"我不求地，只求这块石头立得正。"',
  ], choices: [
    { id: 'help', label: '陪他重立界石', hint: '木料 -4，石料 -4；田伯信赖 +10，民心 +3。', need: { items: { wood: 4, stone: 4 } }, effects: [{ k: 'trust', who: 'tianbo', v: 10 }, { k: 'morale', v: 3 }], result: '你和田伯一起把界石扶正。他没有道谢，只是蹲在坟前，把一把新土抹平。回去的路上，他说北坡的坡地今年该翻两遍。' },
    { id: 'later', label: '先把地种起来再说', hint: '田伯信赖 -2。', effects: [{ k: 'trust', who: 'tianbo', v: -2 }], result: '田伯点点头，说也对，地要紧。他下坡的背影比来时更直了一点，像是在硬撑。' },
  ] }),
  B('tianbo', 2, { title: '青秆粟', chapter: 1, trust: 45, pages: [
    '田伯从梁上取下一只布袋，里面是半袋颜色发青的粟种。',
    '"祖上传下来的青秆粟，耐旱，穗小，产量不稳。灾年里它救过人，丰年里它被人嫌。"他把布袋递给你，"你说怎么用。"',
  ], choices: [
    { id: 'share', label: '分给各户试种', hint: '粟 +12；民心 +4；田伯信赖 +6。', effects: [{ k: 'item', id: 'su', v: 12 }, { k: 'morale', v: 4 }, { k: 'trust', who: 'tianbo', v: 6 }], result: '种子分到了十几户人家。有人嫌穗小，有人说耐旱就够了。那年夏天少雨，青秆粟成了少数没倒伏的庄稼。' },
    { id: 'keep', label: '交给田伯自己试种', hint: '全部田地肥力 +4；田伯信赖 +10。', effects: [{ k: 'fert', v: 4 }, { k: 'trust', who: 'tianbo', v: 10 }], result: '田伯把种子种在了北坡那块地里，每天蹲在田埂上数苗。他说，种子认人，你得陪它。' },
  ] }),
  B('tianbo', 3, { title: '节气歌', chapter: 3, trust: 75, pages: [
    '田伯咳得比往日厉害，躺了三天才下地。他把阿拾叫到跟前，念了一段你从没听过的调子。',
    '"立春阳气转，雨水沿河边。惊蛰不翻土，白露不下种……"他念了一整夜，"这些没人写过，我走了就没了。"',
  ], choices: [
    { id: 'ashi', label: '让阿拾跟着学', hint: '学识 +20；阿拾信赖 +8。', effects: [{ k: 'learning', v: 20 }, { k: 'trust', who: 'ashi', v: 8 }, { k: 'trust', who: 'tianbo', v: 6 }], result: '阿拾坐在田伯脚边，一句一句地背。老人眼里亮着，像年轻了十岁。' },
    { id: 'write', label: '请沈砚秋誊录成册', hint: '学识 +40；声望 +3。', effects: [{ k: 'learning', v: 40 }, { k: 'fame', v: 3 }, { k: 'trust', who: 'tianbo', v: 6 }], result: '沈砚秋在学堂的灯下写了三个晚上。《北坡节气歌》成了学堂里的第一本自己人写的书。' },
  ] }),
  // ---- 阿拾 ----
  B('ashi', 1, { title: '半块木牌', chapter: 0, trust: 20, pages: [
    '阿拾蹲在河滩边，手里捏着她那半块木牌。木牌被水泡得发黑，上面残留两道刻痕，看不出是什么字。',
    '"他们说我是被冲上来的，"她没有抬头，"可我总觉得，有人曾经抱着我。"',
  ], choices: [
    { id: 'ask', label: '陪她去问陆归舟', hint: '阿拾信赖 +8，陆归舟信赖 +2。', effects: [{ k: 'trust', who: 'ashi', v: 8 }, { k: 'trust', who: 'lugui', v: 2 }, { k: 'flag', id: 'ashi_asked' }], result: '你们走到渡头。老艄公看见那块木牌，手里的缆绳停了一息，才说："我再想想。"阿拾没有追问，只是把木牌攥得更紧了。' },
    { id: 'keep', label: '替她收好，等有线索再说', hint: '阿拾信赖 +4。', effects: [{ k: 'trust', who: 'ashi', v: 4 }], result: '你把木牌放进一只小布袋，告诉她这个你来保管。她笑了一下，笑得很浅。' },
  ] }),
  B('ashi', 2, { title: '河滩夜话', chapter: 1, trust: 50, pages: [
    '夜里下了雨，阿拾睡不着，披着蓑衣坐在门槛上。',
    '"我记得一个声音，"她说，"一个男人，一直在喊：别松手，别松手。还有水，很黑的水。"',
    '渡口那边，陆归舟的棚子里，灯一直亮到天明。',
  ], choices: [
    { id: 'link', label: '把这两件事联起来，告诉陆归舟', hint: '陆归舟信赖 +6，阿拾信赖 +4。', effects: [{ k: 'trust', who: 'lugui', v: 6 }, { k: 'trust', who: 'ashi', v: 4 }, { k: 'flag', id: 'ashi_told' }], result: '陆归舟听完，沉默了很久，只说："明天，让她来渡口一趟。"' },
    { id: 'wait', label: '不多说，让她自己慢慢想起来', hint: '阿拾信赖 +8。', effects: [{ k: 'trust', who: 'ashi', v: 8 }], result: '你给她添了一件衣裳。雨声里，她终于睡着了。' },
  ] }),
  B('ashi', 3, { title: '另一半', chapter: 3, trust: 80, pages: [
    '陆归舟把一只旧木匣放在石阶上，里面是另外半块木牌。',
    '两块木牌拼在一起，是一块完整的船名牌，上面刻着两个字：归舟。',
    '"癸卯年那夜，我船上的名牌被浪打碎了一半，另一半，我在水里抱起一个婴孩的时候，一并捞了上来。"他的声音很轻，"我一直不敢确定。"',
  ], choices: [
    { id: 'tell', label: '让他亲口告诉她', hint: '阿拾信赖 +12，陆归舟信赖 +12。', effects: [{ k: 'trust', who: 'ashi', v: 12 }, { k: 'trust', who: 'lugui', v: 12 }, { k: 'morale', v: 6 }, { k: 'flag', id: 'ashi_found' }], result: '阿拾站在石阶上，半晌，才叫了一声"陆伯"。老人没有应，只是把她的手握住，像握住了十年前没有松开的那一次。' },
    { id: 'time', label: '再等一等，等她自己准备好', hint: '阿拾信赖 +4，陆归舟信赖 +4。', effects: [{ k: 'trust', who: 'ashi', v: 4 }, { k: 'trust', who: 'lugui', v: 4 }, { k: 'flag', id: 'ashi_found' }], result: '你把木匣盖上了。他们都没有反对。但阿拾那天傍晚，一个人在渡头坐到了星星出来。' },
  ] }),
  // ---- 韩铁 ----
  B('hantie', 1, { title: '空碗', chapter: 0, trust: 20, pages: [
    '每顿饭，韩铁都在自己的碗边摆一只空碗。起初大家以为是习惯，后来才知道不是。',
    '"那年冬天，边关的粮被克扣，我带的那队人，四个饿死在营里。"他看着空碗，"我不想再看到谁的碗是空的。"',
  ], choices: [
    { id: 'granary', label: '请他当粮仓的看守', hint: '韩铁信赖 +10；民心 +3。', effects: [{ k: 'trust', who: 'hantie', v: 10 }, { k: 'morale', v: 3 }], result: '韩铁接过了钥匙，每天傍晚清点一遍。他说，粮仓里有一粒粮短了，他就一夜睡不着。' },
    { id: 'listen', label: '陪他喝一碗，没说别的', hint: '韩铁信赖 +6。', effects: [{ k: 'trust', who: 'hantie', v: 6 }], result: '你们对坐着没说话。空碗在两人之间。很久以后他才说："你是第一个没劝我的人。"' },
  ] }),
  B('hantie', 2, { title: '旧部', chapter: 2, trust: 45, pages: [
    '三个衣衫破旧的汉子站在渡头，脚边放着包袱。其中一个腿瘸，另一个断了两根手指。',
    '"是我以前带的兵，"韩铁说，"他们在下游找不到活干。"他没有求你，但他的手攥着衣角。',
  ], choices: [
    { id: 'take', label: '全都收留', hint: '钱 -40；人口 +3；韩铁信赖 +12。', need: { coin: 40 }, effects: [{ k: 'pop', v: 3 }, { k: 'trust', who: 'hantie', v: 12 }, { k: 'morale', v: 2 }], result: '三个人被安置在北坡的空屋里。第二天，他们已经扛着锄头跟着韩铁去了工地。' },
    { id: 'food', label: '只给三日口粮，让他们继续走', hint: '钱 -10；韩铁信赖 -4。', need: { coin: 10 }, effects: [{ k: 'trust', who: 'hantie', v: -4 }], result: '三个人鞠了躬就走了。韩铁没有拦，晚饭的时候，他的碗边多了一只碗。' },
  ] }),
  B('hantie', 3, { title: '旧刀', chapter: 4, trust: 75, pages: [
    '巡察使到来前，韩铁把一把旧刀擦得雪亮。刀鞘上有被削去番号的痕迹。',
    '"我不是退伍，"他终于说，"我是被削了籍。擅开官仓放粮，按律当斩。上官念旧，免了死罪。"',
    '"他要来了，我怕牵连你。"',
  ], choices: [
    { id: 'stand', label: '当面为他作证', hint: '声望 +6；韩铁信赖 +15；民心 +4。', effects: [{ k: 'fame', v: 6 }, { k: 'trust', who: 'hantie', v: 15 }, { k: 'morale', v: 4 }], result: '你对巡察使说，那一年他放出去的粮，救下了三个村子。韩铁站在你身后，把刀轻轻放在了地上。' },
    { id: 'hide', label: '让他先避一避', hint: '韩铁信赖 +2；少些风险。', effects: [{ k: 'trust', who: 'hantie', v: 2 }], result: '韩铁带着旧刀出了镇，到江对岸的柴房住了三天。巡察使走后他回来，什么都没问。' },
  ] }),
  // ---- 陆归舟 ----
  B('lugui', 1, { title: '竹篙', chapter: 1, trust: 15, pages: [
    '陆归舟把一根磨得发亮的竹篙放在你脚边。篙头缺了一块，是被石头磕掉的。',
    '"那天夜里，水头来的时候没有声音。我撑船出去的时候，下游还有灯。回来的时候，灯都没了。"他停了一会儿，"我儿子陆远，那晚在漕船上办差。"',
  ], choices: [
    { id: 'listen', label: '听他把话说完', hint: '陆归舟信赖 +10。', effects: [{ k: 'trust', who: 'lugui', v: 10 }], result: '他说了很久。天快亮时，渡口上的雾散开了，他说："十年了，第一次有人听完。"' },
    { id: 'wine', label: '递上一碗热酒', hint: '钱 -15；陆归舟信赖 +6。', need: { coin: 15 }, effects: [{ k: 'trust', who: 'lugui', v: 6 }], result: '老人接过碗，没有喝，把碗放在石阶上。过了一会儿，他才端起来，一饮而尽。' },
  ] }),
  B('lugui', 2, { title: '桩头', chapter: 2, trust: 45, pages: [
    '陆归舟从水里捞上一截旧堰的桩头，桩皮完好，桩芯却是空的，像被蛀过。',
    '"好桩，芯是实的。这不是好桩，"他用指节敲了敲，"当年验收的人，是怎么写的？"',
  ], choices: [
    { id: 'shen', label: '把桩头交给沈砚秋保管', hint: '陆归舟信赖 +8；沈砚秋信赖 +8。', effects: [{ k: 'trust', who: 'lugui', v: 8 }, { k: 'trust', who: 'shen', v: 8 }, { k: 'flag', id: 'evidence_pile' }], result: '桩头被放在学堂的案上，像一个不说话的证人。' },
    { id: 'self', label: '先放在渡头，等时机再说', hint: '陆归舟信赖 +4。', effects: [{ k: 'trust', who: 'lugui', v: 4 }, { k: 'flag', id: 'evidence_pile' }], result: '陆归舟把桩头摆在棚子里，每天擦一遍。他说，木头会记得谁动过它。' },
  ] }),
  B('lugui', 3, { title: '沿江打听', chapter: 3, trust: 80, pages: [
    '陆归舟想要一条新船。不是渡船，是能沿江跑的小船。',
    '"我想去下游，问一问那夜漕船上的人，"他说，"我不求把人找回来，我只想知道他是怎么走的。"',
  ], choices: [
    { id: 'boat', label: '给他备一条小船', hint: '木料 -24；陆归舟信赖 +14；声望 +4。', need: { items: { wood: 24 } }, effects: [{ k: 'trust', who: 'lugui', v: 14 }, { k: 'fame', v: 4 }, { k: 'flag', id: 'lugui_news' }], result: '船下水那天，他在船头系了一条旧红布。半个月后他回来，带回一张抄来的名册：陆远，癸卯年秋，漕船伤亡册——"病故"。人是淹死的，册子上却写了"病故"。' },
    { id: 'wait', label: '劝他等案卷出来再说', hint: '陆归舟信赖 +2。', effects: [{ k: 'trust', who: 'lugui', v: 2 }], result: '他点了点头，把竹篙靠回墙边。没有再提这件事，但夜里渡口的灯亮到很晚。' },
  ] }),
  // ---- 柳三娘 ----
  B('liu', 1, { title: '曲方', chapter: 2, trust: 25, pages: [
    '柳三娘从酒窖里抱出一本发黄的册子，纸页被虫蛀得像渔网。',
    '"曲方，丈夫手抄的，有一页缺了。"她翻到缺页的地方，"那一页写的是压曲的火候，没了它，酒就是酒，不是柳家的酒。"',
  ], choices: [
    { id: 'try', label: '让她凭记忆试酿几坛', hint: '稻 -6；柳三娘信赖 +8。', need: { items: { dao: 6 } }, effects: [{ k: 'trust', who: 'liu', v: 8 }, { k: 'item', id: 'wine', v: 2 }], result: '头一坛酸了，第二坛淡了，第三坛她尝了一口，眼圈红了："对了，就是这个味。"' },
    { id: 'shen', label: '请沈砚秋帮着补全', hint: '学识 +10；柳三娘信赖 +4；沈砚秋信赖 +2。', effects: [{ k: 'learning', v: 10 }, { k: 'trust', who: 'liu', v: 4 }, { k: 'trust', who: 'shen', v: 2 }], result: '沈砚秋翻遍了几本农书，补出一页大意。柳三娘说，不一样，但也算是一种柳家的酒。' },
  ] }),
  B('liu', 2, { title: '欠条', chapter: 3, trust: 50, pages: [
    '秦若汀把一张欠条放在柳三娘面前。纸已经发脆，落款是柳家亡夫的名字，数目不小。',
    '"我不是来讨债的，"秦若汀说，"我父亲的账房翻出来的，我觉得你应该知道。"',
    '柳三娘看了很久，把欠条推了回去："该还的，我自己还。"',
  ], choices: [
    { id: 'pay', label: '替她垫上这笔钱', hint: '钱 -150；柳三娘信赖 +15；秦若汀信赖 +3。', need: { coin: 150 }, effects: [{ k: 'trust', who: 'liu', v: 15 }, { k: 'trust', who: 'qin', v: 3 }], result: '欠条被你烧在了灶里。柳三娘什么也没说，第二天，渡头多了一坛没写名字的酒。' },
    { id: 'wine', label: '让她用酒慢慢抵', hint: '柳三娘信赖 +6；酒坊开工更有劲头（民心 +2）。', effects: [{ k: 'trust', who: 'liu', v: 6 }, { k: 'morale', v: 2 }], result: '柳三娘和秦若汀立了字据：三年，每月一坛。她收起欠条的时候，手比刚才稳多了。' },
  ] }),
  B('liu', 3, { title: '埋酒', chapter: 4, trust: 80, pages: [
    '柳三娘把最好的一坛酒抱到渡口，在石阶下挖了个坑。',
    '"我丈夫说，酒要等人，"她说，"埋下去，等有人回来，再开。"她抬头看你，"你说，什么时候开？"',
  ], choices: [
    { id: 'bury', label: '一起埋下，等渡口再有人回来', hint: '声望 +5；柳三娘信赖 +10。', effects: [{ k: 'fame', v: 5 }, { k: 'trust', who: 'liu', v: 10 }], result: '你们用石板压好了坑。她在石板上刻了一个字：等。' },
    { id: 'open', label: '先开来犒劳大家', hint: '民心 +10；柳三娘信赖 +4。', effects: [{ k: 'morale', v: 10 }, { k: 'trust', who: 'liu', v: 4 }], result: '那天渡口热闹得像过节。柳三娘站在人群边上，手里的碗，一口没喝，只是看着。' },
  ] }),
  // ---- 秦若汀 ----
  B('qin', 1, { title: '账册', chapter: 2, trust: 25, pages: [
    '秦若汀把秦家的老账册摊开。第一页，是一笔写在渡口的买卖。',
    '"我祖父的第一桶金，就是在这个渡口赚的。"她看着窗外，"所以我不信，它真的死了。"',
  ], choices: [
    { id: 'fair', label: '请她把账的规矩讲给你听', hint: '学识 +15；秦若汀信赖 +8。', effects: [{ k: 'learning', v: 15 }, { k: 'trust', who: 'qin', v: 8 }], result: '她讲了三天：什么叫账，什么叫利，什么叫"信"。你发现，渡口上的买卖，其实全靠最后一个字。' },
    { id: 'tour', label: '带她走一遍渡口的田', hint: '声望 +3；秦若汀信赖 +5。', effects: [{ k: 'fame', v: 3 }, { k: 'trust', who: 'qin', v: 5 }], result: '她踩着田埂走了一路，回头说："比我想象的有人气。"' },
  ] }),
  B('qin', 2, { title: '父亲的信', chapter: 3, trust: 50, pages: [
    '一封信沿水路送来。秦若汀读完，把信折好，没有立刻说话。',
    '"父亲要我催你的契书，还要我尽快回去。"她抬头，"他说，渡口再好，也是别人的地方。"',
  ], choices: [
    { id: 'vouch', label: '替她回信，保证渡口的信誉', hint: '声望 +4；秦若汀信赖 +10。', effects: [{ k: 'fame', v: 4 }, { k: 'trust', who: 'qin', v: 10 }], result: '你写了一封措辞简单的信，说渡口账目都在，随时可查。秦若汀看完，说这是她读过最不像生意人写的信。' },
    { id: 'free', label: '让她自己决定去留', hint: '秦若汀信赖 +6。', effects: [{ k: 'trust', who: 'qin', v: 6 }], result: '她点了点头，说"我再想想"。过了三天，她还在渡口。' },
  ] }),
  B('qin', 3, { title: '自己的船', chapter: 4, trust: 80, pages: [
    '秦若汀把一只钱袋放在你面前。',
    '"这不是秦家的钱，是我自己的，"她说，"我想在渡口占一份，不是行商，是合伙。"',
  ], choices: [
    { id: 'accept', label: '接受入股', hint: '钱 +400；秦若汀信赖 +12。', effects: [{ k: 'coin', v: 400 }, { k: 'trust', who: 'qin', v: 12 }, { k: 'flag', id: 'qin_share' }], result: '你们在渡口的账册上并排写下了两个名字。她说，这是她第一次自己签字做主。' },
    { id: 'decline', label: '婉拒，说渡口不是生意', hint: '声望 +4；秦若汀信赖 +4。', effects: [{ k: 'fame', v: 4 }, { k: 'trust', who: 'qin', v: 4 }], result: '她把钱袋收了回去，笑了一下："你说得对。那我换个方式帮忙。"' },
  ] }),
  // ---- 沈砚秋 ----
  B('shen', 1, { title: '状子', chapter: 3, trust: 20, pages: [
    '沈砚秋案头有一份折过很多次的稿子，字迹已经发毛。',
    '"那份状子，我誊了三遍，没递出去。"他苦笑，"上面写的是，一个老人的儿子，死在不该死的地方。"',
  ], choices: [
    { id: 'copy', label: '帮他再誊一份存起来', hint: '学识 +15；沈砚秋信赖 +10。', effects: [{ k: 'learning', v: 15 }, { k: 'trust', who: 'shen', v: 10 }], result: '你们在灯下誊了一夜。他说，这世上总得有一份不会被拿走的。' },
    { id: 'let', label: '劝他先放下', hint: '沈砚秋信赖 -2。', effects: [{ k: 'trust', who: 'shen', v: -2 }], result: '他没有争辩，把稿子收进了怀里。那之后他在学堂里说话，更少了。' },
  ] }),
  B('shen', 2, { title: '午饭', chapter: 3, trust: 50, pages: [
    '学堂里的孩子越来越多，但有几个，总在午时悄悄溜出去。',
    '"他们回家吃饭，"沈砚秋说，"或者根本没饭吃。我不想去问。"',
  ], choices: [
    { id: 'feed', label: '学堂供给午饭', hint: '钱 -60；民心 +8；沈砚秋信赖 +10。', need: { coin: 60 }, effects: [{ k: 'morale', v: 8 }, { k: 'trust', who: 'shen', v: 10 }, { k: 'learning', v: 12 }], result: '第一天的午饭是一锅粟粥。孩子们吃得很安静，一个都没溜走。' },
    { id: 'self', label: '让孩子们各自带饭', hint: '沈砚秋信赖 +1。', effects: [{ k: 'trust', who: 'shen', v: 1 }], result: '沈砚秋应了一声，没再提这件事。' },
  ] }),
  B('shen', 3, { title: '补考', chapter: 4, trust: 75, pages: [
    '一纸公文送到学堂：郡里开恩科，允许"曾有科名之忧者"补考。沈砚秋的名字在上面。',
    '他拿着公文，站在学堂门口。五六个孩子远远看着他。',
    '"我考了三次，"他说，"考不上，是我不够好。可现在，好像是有人想让我上。"',
  ], choices: [
    { id: 'go', label: '请他去考', hint: '沈砚秋信赖 +10；学识 +20；这几天学堂暂歇。', effects: [{ k: 'trust', who: 'shen', v: 10 }, { k: 'learning', v: 20 }, { k: 'fame', v: 3 }], result: '他走了二十天。回来的时候没说考得如何，只说，路上有一个孩子问他"先生是不是也要走"。' },
    { id: 'stay', label: '请他留下，教这里的孩子', hint: '学识 +40；沈砚秋信赖 +6。', effects: [{ k: 'learning', v: 40 }, { k: 'trust', who: 'shen', v: 6 }], result: '他把公文折好，放进了抽屉最底下。第二天上课，他把《千字文》翻到了新的一页。' },
  ] }),
];
export const BEAT_BY_ID: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));
export function storyFor(who: string, done: number): Beat | null {
  return BEAT_BY_ID[`${who}_${done + 1}`] ?? null;
}
