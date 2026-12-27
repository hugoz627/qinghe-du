import { shortDayText } from '../../core/calendar';
import { BUY_PRICE, GOOD_BY_ID, GOODS, goodName, sellable } from '../../core/data/goods';
import { basePrice, buyItem, canFillOrder, fillOrder, sellItem, sellPrice, sellToShip, shipPrice } from '../../core/economy';
import { goodsCount, storageCap } from '../../core/state';
import type { App } from '../app';
import { LW } from '../app';
import { C, type Rect, type Ui } from '../ui';
import { goodIcon } from '../gfx/icons';
import { blit, sprite } from '../gfx/cache';
import { CROP_BOX, drawCropStatic } from '../gfx/crops';

function icon(app: App, ui: Ui, id: string, x: number, y: number, s = 34): void {
  goodIcon(ui.ctx, id, x, y, s, () => blit(ui.ctx, sprite(`crop:${id}:3:0`, CROP_BOX.w, CROP_BOX.h, CROP_BOX.ox, CROP_BOX.oy, app.scale * app.dpr * 0.5, (pp) => drawCropStatic(pp, id, 3)), x + s / 2, y + s - 2, s / 64 * 1.15));
}

const TABS = ['出售', '订单', '行商', '买入'];

export function drawMarket(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const tw = (LW - 20) / TABS.length;
  TABS.forEach((t, i) => {
    const on = app.sel.marketTab === i;
    if (ui.button('mtab:' + i, t, 10 + i * tw, r.y + 6, tw - 4, 32, { fill: on ? C.green : 'rgba(244,236,216,0.9)', text: on ? '#fff' : C.ink2, size: 14, stroke: on ? undefined : C.line })) app.sel.marketTab = i;
  });
  const y0 = r.y + 44, h = r.h - 44;
  const cap = storageCap(st);
  ui.rrect(8, y0, LW - 16, h, 12, 'rgba(244,236,216,0.93)', C.line);
  const tab = app.sel.marketTab;
  if (tab === 0) {
    const ids = Object.keys(st.items).filter((id) => sellable(id) && (st.items[id] ?? 0) > 0);
    ui.text(`仓容 ${goodsCount(st)}/${cap > 1e8 ? '∞' : cap}  ·  同一样货当日卖得越多，价越低`, 18, y0 + 8, { size: 12, color: C.ink2 });
    const rowH = 54;
    ui.scrollArea('market0', 8, y0 + 28, LW - 16, h - 32, Math.max(60, ids.length * rowH + 10), () => {
      if (!ids.length) { ui.para('仓里没有能卖的货。种点粮食，或让作坊开工。', 18, y0 + 36, LW - 40, { size: 13, color: C.ink3 }); return; }
      ids.forEach((id, k) => {
        const y = y0 + 32 + k * rowH;
        const n = st.items[id] ?? 0;
        const p = sellPrice(st, id);
        const base = GOOD_BY_ID[id].price;
        icon(app, ui, id, 16, y + 4);
        ui.text(goodName(id), 56, y + 4, { size: 16, bold: true });
        ui.text(`存 ${n}`, 56, y + 28, { size: 12, color: C.ink2 });
        const rel = p / base;
        ui.text(`${p} 文`, 112, y + 4, { size: 15, bold: true, color: rel >= 1.05 ? C.greenD : rel < 0.9 ? C.red : C.ink });
        ui.text(rel >= 1.05 ? '行情好' : rel < 0.9 ? '行情低' : '平价', 112, y + 28, { size: 11, color: C.ink3 });
        const bx = LW - 8 - 14 - 3 * 58 - 8;
        if (ui.button('sell1:' + id, '卖1', bx, y + 6, 54, 34, { fill: C.gold, size: 13 })) { sellItem(st, id, 1); app.sfx('coin'); app.touch(); }
        if (ui.button('sell10:' + id, '卖10', bx + 58, y + 6, 54, 34, { fill: C.gold, size: 13, disabled: n < 2 })) { sellItem(st, id, 10); app.sfx('coin'); app.touch(); }
        if (ui.button('sellall:' + id, '全卖', bx + 116, y + 6, 54, 34, { fill: '#b8862e', size: 13 })) { const g = sellItem(st, id, n); app.toast(`卖得 ${g} 文`); app.sfx('coin'); app.touch(); }
        ui.rect(14, y + rowH - 2, LW - 44, 1, 'rgba(120,100,70,0.15)');
      });
    });
  } else if (tab === 1) {
    ui.scrollArea('market1', 8, y0, LW - 16, h, Math.max(80, st.orders.length * 90 + 40), () => {
      if (!st.orders.length) { ui.para(st.chapter < 1 ? '渡口刚有起色，还没有人下订单。第一章过后会有。' : '暂时没有订单。过几日再来看。', 18, y0 + 14, LW - 40, { size: 13, color: C.ink3 }); return; }
      st.orders.forEach((o, k) => {
        const y = y0 + 8 + k * 90;
        const ok = canFillOrder(st, o);
        ui.rrect(14, y, LW - 28, 82, 10, '#fffaf0', C.line);
        ui.text(o.who, 24, y + 8, { size: 13, color: C.ink2 });
        ui.text(`要 ${goodName(o.item)} × ${o.n}`, 24, y + 28, { size: 16, bold: true });
        ui.text(`酬 ${o.reward} 文 · 声望 +${o.fame}`, 24, y + 54, { size: 12, color: C.greenD });
        ui.text(`限 ${Math.max(0, o.deadline - st.day)} 日  存 ${st.items[o.item] ?? 0}`, LW - 28 - 88, y + 8, { size: 11, color: C.ink3, align: 'left' });
        if (ui.button('order:' + o.id, '交付', LW - 28 - 74, y + 34, 74, 38, { fill: ok ? C.green : '#c9bfa4', disabled: !ok })) { if (fillOrder(st, o.id)) { app.sfx('coin'); app.toast(`收到 ${o.reward} 文`); app.touch(); } }
      });
    });
  } else if (tab === 2) {
    const sh = st.ship;
    if (!sh.present) {
      const hasDock = st.buildings.some((b) => b && b.id === 'dock' && b.level > 0);
      ui.para(hasDock ? `行商的船还没来。约 ${shortDayText(sh.nextDay)} 前后靠岸。码头越高，船来得越勤、收的货越多。` : '渡口还没有修好，行商不会靠岸。先去镇上修复码头。', 18, y0 + 14, LW - 40, { size: 13, color: C.ink2 });
    } else {
      ui.text(`行商船在岸，${Math.max(0, sh.leaveDay - st.day)} 日后启程。出价高于集市。`, 18, y0 + 10, { size: 13, bold: true });
      sh.wants.forEach((w, k) => {
        const y = y0 + 40 + k * 86;
        const n = st.items[w.item] ?? 0;
        ui.rrect(14, y, LW - 28, 78, 10, '#fffaf0', C.line);
        ui.text(`收 ${goodName(w.item)}`, 24, y + 8, { size: 16, bold: true });
        ui.text(`${shipPrice(st, k)} 文/件（集市 ${Math.round(basePrice(st, w.item))}）`, 24, y + 32, { size: 12, color: C.greenD });
        ui.text(`还收 ${w.cap - w.sold} 件 · 存 ${n}`, 24, y + 52, { size: 12, color: C.ink2 });
        const can = n > 0 && w.sold < w.cap;
        if (ui.button('ship:' + k, '全卖', LW - 28 - 74, y + 20, 74, 38, { fill: can ? C.gold : '#c9bfa4', disabled: !can })) { const g = sellToShip(st, k, n); app.toast(`卖得 ${g} 文`); app.sfx('coin'); app.touch(); }
      });
    }
  } else {
    ui.text('集市的价高于行商，急用才买。', 18, y0 + 10, { size: 12, color: C.ink2 });
    const ids = Object.keys(BUY_PRICE);
    ids.forEach((id, k) => {
      const y = y0 + 34 + k * 56;
      ui.text(goodName(id), 18, y + 8, { size: 16, bold: true });
      ui.text(`${BUY_PRICE[id]} 文`, 100, y + 8, { size: 15, bold: true, color: C.gold });
      ui.text(`存 ${st.items[id] ?? 0}`, 100, y + 30, { size: 12, color: C.ink2 });
      if (ui.button('buy1:' + id, '买1', LW - 8 - 14 - 2 * 62, y + 6, 58, 36, { fill: C.ink2, disabled: st.coin < BUY_PRICE[id] })) { buyItem(st, id, 1); app.sfx('coin'); app.touch(); }
      if (ui.button('buy10:' + id, '买10', LW - 8 - 14 - 62, y + 6, 58, 36, { fill: C.ink2, disabled: st.coin < BUY_PRICE[id] * 10 })) { buyItem(st, id, 10); app.sfx('coin'); app.touch(); }
    });
    void GOODS;
  }
}
