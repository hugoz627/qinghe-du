import { describe, it, expect } from 'vitest';
import { newGame } from '../src/core/state';
import { enterChapter } from '../src/core/chapters';
import { runBot } from '../src/core/bot';
import { dateOf } from '../src/core/calendar';

describe('数值模拟：普通玩家能推进', () => {
  for (const seed of [1, 2, 3]) {
    it(`种子 ${seed} 能通关五章`, () => {
      const st = newGame('formal', seed);
      enterChapter(st);
      const log: string[] = [];
      let lastCh = -1;
      const end = runBot(st, 96 * 8, (s) => { if (s.chapter !== lastCh) { lastCh = s.chapter; log.push(`day ${s.day} ch ${s.chapter} coin ${s.coin} pop ${s.pop} fame ${s.fame}`); } });
      console.log(seed, log.join('\n'), 'END', end, JSON.stringify(dateOf(st.day)), 'coin', st.coin, 'pop', st.pop);
      expect(end).toBeGreaterThan(0);
    });
  }
});
