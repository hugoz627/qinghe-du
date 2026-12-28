// 游戏状态与数据结构的类型定义。纯类型，不含逻辑。

export type Mode = 'formal' | 'trial';
export type Weather = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'drought' | 'snow';
export type Skill = 'farm' | 'craft' | 'trade' | 'water' | 'lore';

export interface Plot {
  cleared: boolean;
  crop: string | null;
  growth: number;      // 已生长日数
  fert: number;        // 0..100
  wet: boolean;        // 今日是否有水
  prevFamily: string | null;
  auto?: string;       // 居民代劳时优先复种的作物
  ripeAnnounced?: boolean;
}
export interface BuildingInst {
  id: string;
  level: number;
  recipe: number;      // 当前配方下标
  progress: number;    // 生产进度（日）
}
export interface ResidentState {
  present: boolean;
  level: number;
  trust: number;       // 0..100
  post: string | null; // 'farm' | 建筑 id
  story: number;       // 已完成的故事段数
}
export interface Order {
  id: number;
  who: string;
  item: string;
  n: number;
  deadline: number;    // 绝对日
  reward: number;      // 钱
  fame: number;
}
export interface Ship {
  present: boolean;
  arriveDay: number;
  leaveDay: number;
  nextDay: number;
  wants: { item: string; mult: number; cap: number; sold: number }[];
}
export interface PriceMod { target: string; mult: number; until: number; reason: string }

export interface PendingEvent { uid: number; id: string; step?: number; since: number; data?: Record<string, number | string> }
export interface LogEntry { day: number; text: string }

export interface ActivityState {
  id: string;          // 限时小活动 id
  startDay: number;
  endDay: number;
  stage: number;
  data: Record<string, number | string | boolean>;
  picks: Record<string, string>;
  result?: { score: number; rank: number; text: string };
}

export interface FestivalProgress {
  /** key: `${festivalId}:${year}:${stageId}` → 完成时的游戏日 */
  done: Record<string, number>;
  /** 终身只发一次的收藏 */
  collection: Record<string, number>;
  /** 岁时簿：festivalId → 参与过的年份 */
  years: Record<string, number[]>;
  /** 进行中的小玩法临时状态 */
  play: Record<string, unknown>;
}

export interface TrialSettings {
  speed: number;
  /** 节庆日期覆盖（公历）。只有体验模式才生效 */
  festivalDate: { y: number; m: number; d: number } | null;
}

export interface Stats {
  harvested: number;
  processed: number;
  sold: number;        // 累计卖出所得
  ordersDone: number;
  ordersDoneChapter: number;
  built: number;
  eventsSeen: number;
  daysPlayed: number;
}

export interface GameState {
  version: number;
  mode: Mode;
  seed: number;
  rng: number;
  day: number;
  weather: Weather;
  weatherDay: number;
  coin: number;
  items: Record<string, number>;
  morale: number;
  fame: number;
  pop: number;
  learning: number;
  starve: number;      // 连续缺粮天数
  plots: Plot[];
  buildings: (BuildingInst | null)[];
  residents: Record<string, ResidentState>;
  chapter: number;     // 0..CHAPTERS.length（等于长度表示已通关）
  chapterStage: 'intro' | 'opening' | 'play' | 'finale' | 'done';
  choices: Record<string, string>;
  flags: Record<string, number | boolean | string>;
  priceMods: PriceMod[];
  sold: Record<string, number>;      // 今日各物品卖出量
  orders: Order[];
  orderSeq: number;
  ship: Ship;
  events: {
    pending: PendingEvent[];
    cooldown: Record<string, number>;
    chain: { id: string; due: number; step: number; data?: Record<string, number | string> }[];
    seen: Record<string, number>;
    uid: number;
  };
  log: LogEntry[];
  activity: ActivityState | null;
  activityNext: Record<string, number>;
  festival: FestivalProgress;
  trial: TrialSettings | null;
  stats: Stats;
  /** 上次保存/离开时的真实时间（毫秒） */
  realTime: number;
  /** 日内累积的秒数（由驱动层维护，存档保存） */
  dayClock: number;
  createdAt: number;
}

// ---------- 数据定义 ----------
export interface CropDef {
  id: string; name: string; family: string;
  seasons: number[];   // 可种/可长的季节
  days: number; yield: number; price: number; seed: number; drain: number;
  unlock: number;      // 需要的章节（0=开局）
  color: string; ripe: string;
  desc: string;
}
export interface GoodDef {
  id: string; name: string; price: number;
  kind: 'crop' | 'made' | 'material' | 'collect';
  food?: number;       // 每件相当于几份口粮
  seasonal?: [number, number, number, number]; // 四季系数
}
export interface Recipe { name: string; inputs: Record<string, number>; out: string; outN: number; days: number }
export interface BuildingDef {
  id: string; name: string; maxLevel: number; max: number;
  cost: { coin: number; wood: number; stone: number };
  growth: number;      // 每级费用倍率
  unlock: number;      // 章节
  desc: string;
  recipes?: Recipe[];
  post?: Skill;        // 需要的专长
  color: string;
}
export interface ResidentDef {
  id: string; name: string; title: string; age: number; skill: Skill;
  skillBonus: Partial<Record<Skill, number>>;
  arrive: number;      // 章节
  look: { hair: string; robe: string; skin: string; style: number; accent: string };
  bio: string;
  likes: string;
}
