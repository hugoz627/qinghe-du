import { storyFor } from './data/stories';
import { resolveChoice } from './effects';
import type { GameState } from './types';

/** ready 可听；trust 信赖不够；chapter 章节未到；none 已讲完 */
export function storyAvailable(st: GameState, who: string): 'ready' | 'trust' | 'chapter' | 'none' {
  const rs = st.residents[who];
  const b = storyFor(who, rs.story);
  if (!b) return 'none';
  if (st.mode !== 'trial' && st.chapter < b.chapter) return 'chapter';
  if (st.mode !== 'trial' && rs.trust < b.trust) return 'trust';
  return 'ready';
}
export function resolveResidentStory(st: GameState, who: string, choiceId: string): string {
  const rs = st.residents[who];
  const b = storyFor(who, rs.story);
  if (!b || storyAvailable(st, who) !== 'ready') throw new Error('现在没有这段故事');
  const r = resolveChoice(st, { id: b.id, title: b.title, pages: b.pages, choices: b.choices }, choiceId);
  rs.story++;
  return r;
}
