import { ADJACENCY } from './data/buildings';
import { neighbors } from './state';
import type { GameState } from './types';

/** 在 tile 上新建 id 时能得到的相邻关系条数（用于选址） */
export function activeAdjacencySafe(st: GameState, tile: number, id: string): number {
  let n = 0;
  for (const nb of neighbors(tile)) {
    const o = st.buildings[nb];
    if (!o || o.level <= 0) continue;
    for (const a of ADJACENCY) if ((a.a === id && a.b === o.id) || (a.b === id && a.a === o.id)) n++;
  }
  return n;
}
