import { storyFor } from '../../core/data/stories';
import { resolveResidentStory, storyAvailable } from '../../core/residentStory';
import type { App } from '../app';

export function startResidentStory(app: App, who: string): boolean {
  const st = app.session!.state;
  if (storyAvailable(st, who) !== 'ready') return false;
  const b = storyFor(who, st.residents[who].story)!;
  app.openStory({ id: b.id, title: b.title, pages: b.pages, choices: b.choices }, (id) => { const r = resolveResidentStory(st, who, id); app.touch(); return r; });
  return true;
}
