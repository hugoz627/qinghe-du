import { CHAPTERS, ENDING_TEXT } from './data/chapters';
import type { ChapterDef, Objective } from './data/chapters';
import { RESIDENTS } from './data/residents';
import { applyEffects, resolveChoice } from './effects';
import { addLog, buildingLevel, buildingCount, clearedPlots, foodStock } from './state';
import type { GameState } from './types';

export function currentChapter(st: GameState): ChapterDef | null {
  return CHAPTERS[st.chapter] ?? null;
}
export function objectiveProgress(st: GameState, o: Objective): { cur: number; target: number; done: boolean } {
  let cur = 0, target = o.n;
  switch (o.kind) {
    case 'plots': cur = clearedPlots(st); break;
    case 'harvest': cur = st.stats.harvested; break;
    case 'build': cur = o.building === 'house' ? buildingCount(st, 'house') : buildingLevel(st, o.building!); break;
    case 'pop': cur = st.pop; break;
    case 'food': cur = Math.floor(foodStock(st)); break;
    case 'resident': cur = st.residents[o.resident!]?.present ? st.residents[o.resident!].trust : 0; break;
    case 'residentLv': cur = Math.max(...Object.values(st.residents).filter((r) => r.present).map((r) => r.level), 0); break;
    case 'orders': cur = st.stats.ordersDoneChapter; break;
    case 'processed': cur = st.stats.processed; break;
    case 'learning': cur = Math.floor(st.learning); break;
    case 'fame': cur = st.fame; break;
    case 'flag': cur = st.flags[o.flag!] ? 1 : 0; target = 1; break;
    case 'morale': cur = Math.floor(st.morale); break;
    case 'sold': cur = st.stats.sold; break;
  }
  return { cur, target, done: cur >= target };
}
export function chapterDone(st: GameState): boolean {
  const ch = currentChapter(st);
  return !!ch && ch.objectives.every((o) => objectiveProgress(st, o).done);
}

/** 进入章节：居民到场、重置章内计数 */
export function enterChapter(st: GameState): void {
  const ch = currentChapter(st);
  st.stats.ordersDoneChapter = 0;
  st.flags['chapter_start'] = st.day;
  if (!ch) return;
  for (const r of RESIDENTS) {
    if (r.arrive <= st.chapter && !st.residents[r.id].present) {
      st.residents[r.id].present = true;
      addLog(st, `${r.name}（${r.title}）来到了渡口。`);
    }
  }
  st.chapterStage = 'intro';
}

/** 每日/每次操作后调用：章内目标达成则进入终章抉择 */
export function checkChapter(st: GameState): void {
  if (st.chapterStage === 'play' && chapterDone(st)) st.chapterStage = 'finale';
}

/** 玩家读完章节引言 */
export function finishIntro(st: GameState): void {
  if (st.chapterStage !== 'intro') return;
  const ch = currentChapter(st);
  st.chapterStage = ch?.opening && !st.choices[ch.opening.id] ? 'opening' : 'play';
  checkChapter(st);
}
export function resolveOpening(st: GameState, choiceId: string): string {
  const ch = currentChapter(st);
  if (!ch?.opening || st.chapterStage !== 'opening') throw new Error('现在没有开场抉择');
  const r = resolveChoice(st, ch.opening, choiceId);
  st.chapterStage = 'play';
  checkChapter(st);
  return r;
}
export function resolveFinale(st: GameState, choiceId: string): string {
  const ch = currentChapter(st);
  if (!ch || st.chapterStage !== 'finale') throw new Error('现在不是终章抉择');
  let r = resolveChoice(st, ch.finale, choiceId);
  r += '\n\n' + ch.epilogue;
  const wasLast = st.chapter >= CHAPTERS.length - 1;
  st.chapter++;
  if (wasLast) {
    st.chapterStage = 'done';
    const end = Object.keys(ENDING_TEXT).find((k) => st.flags[k]);
    if (end) r += '\n\n' + ENDING_TEXT[end];
    addLog(st, '渡口复开。你可以继续经营这座小镇。');
  } else {
    enterChapter(st);
  }
  return r;
}
export function chapterTitle(st: GameState): string {
  return CHAPTERS[st.chapter]?.title ?? '尾声 · 继续经营';
}
void applyEffects;
