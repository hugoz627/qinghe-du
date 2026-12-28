import { dateOf } from './calendar';
import { BUY_PRICE, CROPS, GOOD_BY_ID, goodName, sellable } from './data/goods';
import { hash01, pick, randInt } from './rng';
import { RESIDENT_BY_ID } from './data/residents';
import { adjacencyBonus, addItem, addLog, buildingLevel, itemCount, takeItem } from './state';
import type { GameState, Order } from './types';
import { skillOf } from './residents';

export function priceModFor(st: GameState, id: string): number {
  let m = 1;
  for (const p of st.priceMods) if (p.until >= st.day && (p.target === id || p.target === 'all')) m *= p.mult;
  return m;
}
/** 市价（尚未计入集市加成和当日已售降价） */
export function basePrice(st: GameState, id: string): number {
  return basePriceAt(st, id, st.day) * priceModFor(st, id);
}
/** 某一日的市价（季节 × 种子决定的日波动，不含事件加成）：行情页画走势用，也可用来预估。 */
export function basePriceAt(st: GameState, id: string, day: number): number {
  const g = GOOD_BY_ID[id];
  if (!g) return 0;
  const season = dateOf(day).season;
  const s = g.seasonal ? g.seasonal[season] : 1;
  const noise = 0.92 + hash01(st.seed ^ 0x1234, day * 131 + id.length * 7 + id.charCodeAt(0)) * 0.16;
  return g.price * s * noise;
}
export function marketBonus(st: GameState): number {
  let b = 0;
  st.buildings.forEach((bd, i) => {
    if (bd && bd.id === 'market' && bd.level > 0) {
      b += bd.level * 0.03 + adjacencyBonus(st, i, 'price');
      // 住宅相邻：每处 +3%
    }
  });
  // 坐镇的商人
  for (const r of Object.keys(st.residents)) {
    const rs = st.residents[r];
    if (rs.present && rs.post === 'market') b += 0.04 * skillOf(st, r, 'trade');
  }
  return b;
}
export function sellPrice(st: GameState, id: string): number {
  const sold = st.sold[id] ?? 0;
  const relief = 1 + buildingLevel(st, 'market') * 0.08;
  const drop = Math.max(0.5, 1 - (0.02 / relief) * sold);
  return Math.max(1, Math.round(basePrice(st, id) * (1 + marketBonus(st)) * drop));
}
export function sellItem(st: GameState, id: string, n: number): number {
  if (!sellable(id)) return 0;
  n = Math.min(n, itemCount(st, id));
  if (n <= 0) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) { total += sellPrice(st, id); st.sold[id] = (st.sold[id] ?? 0) + 1; }
  takeItem(st, id, n);
  st.coin += total;
  st.stats.sold += total;
  return total;
}
export function buyPrice(id: string): number { return BUY_PRICE[id] ?? 0; }
export function buyItem(st: GameState, id: string, n: number): boolean {
  const p = buyPrice(id);
  if (!p) return false;
  if (st.coin < p * n) return false;
  const got = addItem(st, id, n);
  if (got <= 0) return false;
  st.coin -= p * got;
  return true;
}

// ---------- 订单 ----------
const ORDER_WHO = ['渡头茶摊', '北坡人家', '南街铺子', '过路的货郎', '镇上学塾', '河湾渔户'];
export function orderCandidates(st: GameState): string[] {
  const out: string[] = [];
  for (const c of CROPS) if (c.unlock <= st.chapter) out.push(c.id);
  if (st.chapter >= 2) out.push('flour', 'flour');
  if (st.chapter >= 3) out.push('wine', 'cloth', 'teacake', 'herb');
  return out;
}
export function maybeNewOrder(st: GameState): void {
  if (st.orders.length >= 3 || st.chapter < 1) return;
  const item = pick(st, orderCandidates(st));
  const g = GOOD_BY_ID[item];
  const n = g.kind === 'made' ? randInt(st, 2, 5) : randInt(st, 8, 20);
  const who = pick(st, ORDER_WHO);
  const reward = Math.round(n * g.price * (1.45 + hash01(st.day, n) * 0.25));
  const o: Order = { id: st.orderSeq++, who, item, n, deadline: st.day + randInt(st, 8, 14), reward, fame: g.kind === 'made' ? 3 : 1 };
  st.orders.push(o);
}
export function canFillOrder(st: GameState, o: Order): boolean { return itemCount(st, o.item) >= o.n; }
export function fillOrder(st: GameState, orderId: number): boolean {
  const i = st.orders.findIndex((o) => o.id === orderId);
  if (i < 0) return false;
  const o = st.orders[i];
  if (!canFillOrder(st, o)) return false;
  takeItem(st, o.item, o.n);
  st.coin += o.reward;
  st.fame += o.fame;
  st.stats.sold += o.reward;
  st.stats.ordersDone++;
  st.stats.ordersDoneChapter++;
  st.orders.splice(i, 1);
  addLog(st, `交付订单：${o.who} 收下 ${goodName(o.item)}×${o.n}，付 ${o.reward} 文。`);
  return true;
}

// ---------- 行商 ----------
export function updateShip(st: GameState): void {
  const sh = st.ship;
  const dockLv = buildingLevel(st, 'dock');
  if (sh.present && st.day >= sh.leaveDay) {
    sh.present = false; sh.wants = [];
    sh.nextDay = st.day + Math.max(4, 10 - dockLv) + randInt(st, 0, 2);
    addLog(st, '行商的船解缆走了。');
  }
  if (!sh.present && dockLv >= 1 && st.day >= sh.nextDay) {
    sh.present = true; sh.arriveDay = st.day; sh.leaveDay = st.day + 3;
    const pool = orderCandidates(st).filter((id) => GOOD_BY_ID[id].kind !== 'material');
    const wants: typeof sh.wants = [];
    for (let i = 0; i < 2 + (dockLv >= 3 ? 1 : 0); i++) {
      const item = pick(st, pool);
      if (!wants.find((w) => w.item === item)) wants.push({ item, mult: 1.35 + dockLv * 0.05, cap: 12 + dockLv * 6, sold: 0 });
    }
    sh.wants = wants;
    addLog(st, '一艘行商船靠了岸，船头的人喊着收货。');
  }
}
export function shipPrice(st: GameState, idx: number): number {
  const w = st.ship.wants[idx];
  return Math.round(basePrice(st, w.item) * w.mult);
}
export function sellToShip(st: GameState, idx: number, n: number): number {
  const w = st.ship.wants[idx];
  if (!w || !st.ship.present) return 0;
  n = Math.min(n, itemCount(st, w.item), w.cap - w.sold);
  if (n <= 0) return 0;
  const total = shipPrice(st, idx) * n;
  takeItem(st, w.item, n);
  w.sold += n;
  st.coin += total;
  st.stats.sold += total;
  return total;
}
void RESIDENT_BY_ID;
