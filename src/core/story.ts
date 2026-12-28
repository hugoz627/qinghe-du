// 剧情/事件通用结构：条件、后果、选项。数据驱动，逻辑在 effects.ts。
import type { Weather } from './types';

export type Cond =
  | { k: 'season'; in: number[] }
  | { k: 'weather'; in: Weather[] }
  | { k: 'chapterGte'; v: number }
  | { k: 'chapterLte'; v: number }
  | { k: 'popGte'; v: number }
  | { k: 'moraleLte'; v: number }
  | { k: 'moraleGte'; v: number }
  | { k: 'coinGte'; v: number }
  | { k: 'building'; id: string; lv: number }
  | { k: 'flag'; id: string; has?: boolean }
  | { k: 'resident'; id: string; present?: boolean }
  | { k: 'trustGte'; id: string; v: number }
  | { k: 'hasCrop' }                 // 田里有在长的作物
  | { k: 'hasItem'; id: string; n: number }
  | { k: 'yearGte'; v: number };

export type Effect =
  | { k: 'coin'; v: number }
  | { k: 'item'; id: string; v: number }
  | { k: 'morale'; v: number }
  | { k: 'fame'; v: number }
  | { k: 'trust'; who: string; v: number }
  | { k: 'flag'; id: string; v?: number | boolean | string }
  | { k: 'fert'; v: number }
  | { k: 'damage'; pct: number }     // 毁掉这比例的在田作物
  | { k: 'pop'; v: number }
  | { k: 'learning'; v: number }
  | { k: 'price'; target: string; mult: number; days: number; reason: string }
  | { k: 'order'; item: string; n: number; reward: number; who: string; days: number }
  | { k: 'collect'; id: string };     // 发放收藏品（仅一次）

export interface ChainNext { id: string; delay: number; p?: number; step?: number }

export interface Choice {
  id: string;
  label: string;
  hint?: string;                     // 选项下方的小字提示，写明取舍
  need?: { coin?: number; items?: Record<string, number> };
  cond?: Cond[];
  effects: Effect[];
  result: string;                    // 选后显示的文字
  next?: ChainNext | ChainNext[];
}

export interface StoryDef {
  id: string;
  title: string;
  pages: string[];
  choices: Choice[];
}

export type EventCategory = 'weather' | 'visitor' | 'trade' | 'dispute' | 'harvest' | 'security' | 'person' | 'chain';

export interface EventDef extends StoryDef {
  category: EventCategory;
  weight: number;
  cooldown: number;                  // 日
  cond: Cond[];
  once?: boolean;
  chainOnly?: boolean;               // 只能被连锁触发
  /** 多步连锁的步数标注（仅用于说明与测试） */
  chain?: string;
}
