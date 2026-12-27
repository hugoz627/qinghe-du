import { describe, it, expect } from 'vitest';
import '../src/core/modules';
import { newGame } from '../src/core/state';
import { enterChapter } from '../src/core/chapters';
import { runBot } from '../src/core/bot';
import { CHAPTERS } from '../src/core/data/chapters';

// "普通玩家"脚本：每日只做一轮合理操作，不作弊。要求：各种子都能通关五章，不卡死、不破产不可恢复。
describe('数值模拟：普通玩家能推进', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    it(`种子 ${seed} 能在 6 个游戏年内通关五章`, () => {
      const st = newGame('formal', seed);
      enterChapter(st);
      const chapterDay: number[] = [];
      let minCoin = Infinity;
      const end = runBot(st, 96 * 6, (s) => {
        if (chapterDay.length < s.chapter) chapterDay.push(s.day);
        if (s.chapter >= 1) minCoin = Math.min(minCoin, s.coin);
        expect(Number.isFinite(s.coin) && Number.isFinite(s.morale) && Number.isFinite(s.fame)).toBe(true);
        for (const v of Object.values(s.items)) expect(Number.isFinite(v)).toBe(true);
      });
      expect(end, `章节完成日：${chapterDay.join(',')}`).toBeGreaterThan(0);
      expect(st.chapter).toBe(CHAPTERS.length);
      // 第一章要在两个游戏季半内完成（新手阶段不能拖得太久）
      expect(chapterDay[0]).toBeLessThanOrEqual(96);
      expect(minCoin).toBeGreaterThanOrEqual(0);
    });
  }
});
