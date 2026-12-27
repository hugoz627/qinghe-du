// 全部美术由代码绘制：统一的淡彩水墨风，低饱和、暖纸底。
import { C } from './ui';
import type { CropDef, ResidentDef } from '../core/types';

type Ctx = CanvasRenderingContext2D;

export const SEASON_SKY: string[][] = [
  ['#cfe4d8', '#f4ecd8'], ['#bfe0e8', '#f6efd6'], ['#e8d2a8', '#f4e6c8'], ['#cfd8e0', '#eef0ec'],
];
export const SEASON_GROUND = ['#a9c58a', '#8fbb6a', '#c9a86a', '#d8dcd8'];

export function skyGradient(c: Ctx, w: number, h: number, season: number, weather: string): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  const [a, b] = SEASON_SKY[season];
  const dim = weather === 'rain' || weather === 'storm' ? 0.18 : weather === 'cloudy' ? 0.08 : 0;
  g.addColorStop(0, shade(a, -dim)); g.addColorStop(1, shade(b, -dim * 0.5));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  r = f(r); g = f(g); b = f(b);
  return `rgb(${r},${g},${b})`;
}
export function weatherFx(c: Ctx, w: number, h: number, weather: string, t: number): void {
  if (weather === 'rain' || weather === 'storm') {
    c.strokeStyle = 'rgba(80,110,140,0.35)'; c.lineWidth = 1; c.beginPath();
    const n = weather === 'storm' ? 70 : 40;
    for (let i = 0; i < n; i++) {
      const x = (i * 53 + t * 220 * (weather === 'storm' ? 1.4 : 1)) % (w + 40) - 20, y = (i * 91 + t * 360) % h;
      c.moveTo(x, y); c.lineTo(x - 4, y + 12);
    }
    c.stroke();
  } else if (weather === 'snow') {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 47 + Math.sin(t + i) * 10 + t * 12) % w, y = (i * 83 + t * 40) % h;
      c.beginPath(); c.arc(x, y, 1.6 + (i % 3) * 0.5, 0, 6.3); c.fill();
    }
  }
}

export function drawCrop(c: Ctx, cx: number, cy: number, s: number, def: CropDef, prog: number, ripe: boolean, t: number): void {
  // 阶段：0 种子/嫩芽(<0.25)  1 幼苗(<0.55)  2 长成(<1)  3 成熟
  const stage = ripe ? 3 : prog < 0.25 ? 0 : prog < 0.55 ? 1 : 2;
  const k = s / 40;
  const sway = Math.sin(t * 2 + cx * 0.1) * (stage === 3 ? 1.4 : 0.6);
  const leaf = def.color, gold = def.ripe;
  c.save(); c.translate(cx, cy + 6 * k); c.lineCap = 'round';
  const stem = (dx: number, h: number, w: number, col: string, bend = 1) => {
    c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.moveTo(dx * k, 0); c.quadraticCurveTo(dx * k + sway * 0.4, -h * 0.5 * k, dx * k + sway * bend + (dx > 0 ? 1.5 : dx < 0 ? -1.5 : 0) * k, -h * k); c.stroke();
  };
  const fam = def.family;
  if (stage === 0) {
    c.fillStyle = '#6b4a30'; c.beginPath(); c.ellipse(0, 1 * k, 3 * k, 1.6 * k, 0, 0, 6.3); c.fill();
    c.strokeStyle = leaf; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -4 * k); c.stroke();
    c.fillStyle = leaf; c.beginPath(); c.ellipse(-2.4 * k, -5 * k, 2.6 * k, 1.3 * k, -0.5, 0, 6.3); c.ellipse(2.4 * k, -5 * k, 2.6 * k, 1.3 * k, 0.5, 0, 6.3); c.fill();
  } else if (fam === 'grain') {
    const n = stage === 1 ? 3 : 5, h = stage === 1 ? 12 : stage === 2 ? 20 : 24;
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * 5.5;
      stem(dx, h + (i % 2) * 2, 1.7, stage === 3 ? '#b8a850' : leaf);
      if (stage >= 2) {
        c.fillStyle = stage === 3 ? gold : '#8fb060';
        c.beginPath(); c.ellipse(dx * k + sway * 1.2, -(h + (i % 2) * 2 + 3) * k, 1.9 * k, (stage === 3 ? 5.5 : 4) * k, 0.15, 0, 6.3); c.fill();
        if (stage === 3) { c.strokeStyle = gold; c.lineWidth = 0.7 * k; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(dx * k + sway * 1.2, -(h + 4) * k + j * 2 * k); c.lineTo(dx * k + sway * 1.2 + 3 * k, -(h + 8) * k + j * 2 * k); c.stroke(); } }
      } else { c.fillStyle = leaf; c.beginPath(); c.ellipse(dx * k - 2 * k, -h * 0.5 * k, 3 * k, 1.2 * k, -0.6, 0, 6.3); c.fill(); }
    }
  } else if (fam === 'veg') {
    const r = stage === 1 ? 6 : stage === 2 ? 9 : 11;
    for (let i = 0; i < (stage === 1 ? 4 : 7); i++) {
      const a = (i / (stage === 1 ? 4 : 7)) * 6.283 + 0.3;
      c.fillStyle = i % 2 ? leaf : gold; c.beginPath(); c.ellipse(Math.cos(a) * r * 0.45 * k, -r * 0.55 * k + Math.sin(a) * r * 0.25 * k, r * 0.5 * k, r * 0.28 * k, a, 0, 6.3); c.fill();
    }
    if (def.id === 'luo' && stage >= 2) { c.fillStyle = '#efe6d4'; c.beginPath(); c.ellipse(0, 3 * k, 3.5 * k, stage === 3 ? 6 * k : 4 * k, 0, 0, 6.3); c.fill(); }
  } else if (fam === 'legume') {
    for (let i = -1; i <= 1; i++) { stem(i * 7, stage === 1 ? 10 : 18, 1.6, leaf); c.fillStyle = leaf; c.beginPath(); c.ellipse(i * 7 * k - 2 * k, -(stage === 1 ? 6 : 12) * k, 3 * k, 1.5 * k, -0.5, 0, 6.3); c.fill(); }
    if (stage >= 2) for (let i = -1; i <= 1; i++) { c.fillStyle = stage === 3 ? '#c8d878' : '#7aa050'; c.beginPath(); c.ellipse(i * 7 * k + 2 * k, -9 * k, 1.5 * k, (stage === 3 ? 5 : 3.5) * k, 0.4, 0, 6.3); c.fill(); }
  } else if (fam === 'melon') {
    c.strokeStyle = leaf; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(-14 * k, 4 * k); c.bezierCurveTo(-6 * k, -6 * k, 4 * k, 8 * k, 14 * k, -2 * k); c.stroke();
    c.fillStyle = leaf; for (let i = 0; i < (stage === 1 ? 2 : 4); i++) { c.beginPath(); c.ellipse((-10 + i * 7) * k, (-2 + (i % 2) * 5) * k, 4 * k, 2.4 * k, 0.4, 0, 6.3); c.fill(); }
    if (stage >= 2) { const r = stage === 3 ? 8 : 5; c.fillStyle = stage === 3 ? '#86c056' : '#4f8a3f'; c.beginPath(); c.ellipse(2 * k, 4 * k, r * k, r * 0.78 * k, 0, 0, 6.3); c.fill(); c.strokeStyle = stage === 3 ? '#4a7a32' : '#3a6a2a'; c.lineWidth = 0.9 * k; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo((2 + i * 3) * k, (4 - r * 0.7) * k); c.lineTo((2 + i * 3) * k, (4 + r * 0.7) * k); c.stroke(); } }
  } else if (fam === 'leaf') { // 茶
    c.fillStyle = '#6a4e34'; c.fillRect(-1 * k, -4 * k, 2 * k, 6 * k);
    const r = stage === 1 ? 8 : 12;
    c.fillStyle = stage === 3 ? '#6bab52' : leaf; c.beginPath(); c.ellipse(0, -(r * 0.7) * k, r * k, r * 0.7 * k, 0, 0, 6.3); c.fill();
    if (stage >= 2) { c.fillStyle = stage === 3 ? '#b8e070' : '#9ac860'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse((-7 + i * 3) * k, (-14 + (i % 3) * 3) * k, 1.7 * k, 3 * k, 0.4, 0, 6.3); c.fill(); } }
  } else { // 麻、艾：直立多叶
    const h = stage === 1 ? 12 : stage === 2 ? 20 : 26;
    for (let i = -1; i <= 1; i++) { stem(i * 6, h - Math.abs(i) * 3, 1.6, stage === 3 ? '#9aaa60' : leaf); }
    c.fillStyle = stage === 3 ? gold : leaf;
    for (let i = -1; i <= 1; i++) for (let j = 0; j < (stage === 1 ? 2 : 4); j++) { c.beginPath(); c.ellipse(i * 6 * k + (j % 2 ? 3 : -3) * k, -(4 + j * 5) * k, 3.2 * k, 1.3 * k, j % 2 ? 0.6 : -0.6, 0, 6.3); c.fill(); }
  }
  if (stage === 3) { c.globalAlpha = 0.07 + 0.05 * Math.sin(t * 3 + cx); c.fillStyle = "#fff2a0"; c.beginPath(); c.arc(0, -10 * k, 14 * k, 0, 6.3); c.fill(); c.globalAlpha = 1; }
  c.restore();
}

export function drawSoil(c: Ctx, x: number, y: number, w: number, h: number, fert: number, wet: boolean, cleared: boolean, season: number): void {
  if (!cleared) {
    c.fillStyle = shade(SEASON_GROUND[season], -0.12); c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(80,70,40,0.35)'; c.lineWidth = 1.2; c.beginPath();
    for (let i = 0; i < 4; i++) { const px = x + 6 + (i * 13) % (w - 10), py = y + 8 + (i * 17) % (h - 12); c.moveTo(px, py + 6); c.lineTo(px + 2, py); c.moveTo(px + 4, py + 6); c.lineTo(px + 6, py + 1); }
    c.stroke();
    return;
  }
  c.fillStyle = wet ? C.soilW : C.soil; c.fillRect(x, y, w, h);
  c.strokeStyle = wet ? 'rgba(30,20,10,0.25)' : 'rgba(255,255,255,0.12)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 1; i < 4; i++) { c.moveTo(x + 3, y + (h * i) / 4); c.lineTo(x + w - 3, y + (h * i) / 4); }
  c.stroke();
  // 肥力小条
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 4, y + h - 5, w - 8, 3);
  c.fillStyle = fert > 60 ? '#8ac060' : fert > 30 ? '#d8c050' : '#c06040'; c.fillRect(x + 4, y + h - 5, (w - 8) * fert / 100, 3);
}

export function drawDrop(c: Ctx, x: number, y: number, s: number, col = C.water): void {
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x + s * 0.9, y + s * 0.2, x, y + s * 0.8); c.quadraticCurveTo(x - s * 0.9, y + s * 0.2, x, y - s); c.fill();
}

export function drawBuilding(c: Ctx, x: number, y: number, s: number, id: string, level: number, color: string, t: number, ruin = false): void {
  c.save(); c.translate(x + s / 2, y + s * 0.74);
  const k = s / 64;
  // 地基影
  c.fillStyle = 'rgba(60,45,30,0.18)'; c.beginPath(); c.ellipse(0, 2 * k, 26 * k, 6 * k, 0, 0, 6.3); c.fill();
  if (ruin) {
    c.fillStyle = '#9a8f80'; for (let i = 0; i < 5; i++) { c.fillRect((-18 + i * 8) * k, (-6 - (i % 3) * 4) * k, 7 * k, (6 + (i % 3) * 4) * k); }
    c.restore(); return;
  }
  const wall = shade(color, 0.35), roof = shade(color, -0.35);
  const floors = Math.min(2, 1 + Math.floor((level - 1) / 3));
  const bw = (34 + Math.min(level, 5) * 2) * k;
  const fh = 15 * k;
  const drawHouse = (cx: number, base: number, w: number) => {
    c.fillStyle = wall; c.fillRect(cx - w / 2, base - fh, w, fh);
    c.fillStyle = 'rgba(60,40,20,0.5)'; c.fillRect(cx - 3 * k, base - 9 * k, 6 * k, 9 * k);
    c.fillStyle = roof;
    c.beginPath(); c.moveTo(cx - w / 2 - 6 * k, base - fh); c.quadraticCurveTo(cx, base - fh - 5 * k, cx + w / 2 + 6 * k, base - fh);
    c.lineTo(cx + w / 2 + 2 * k, base - fh - 8 * k); c.lineTo(cx - w / 2 - 2 * k, base - fh - 8 * k); c.closePath(); c.fill();
  };
  switch (id) {
    case 'canal': {
      c.fillStyle = C.water; c.fillRect(-26 * k, -8 * k, 52 * k, 8 * k);
      c.strokeStyle = '#fff'; c.lineWidth = k; c.beginPath(); for (let i = 0; i < 3; i++) { const o = ((t * 14 + i * 16) % 48) - 24; c.moveTo(o * k, -5 * k); c.lineTo((o + 6) * k, -5 * k); } c.stroke();
      c.fillStyle = '#8a7a60'; c.fillRect(-28 * k, -10 * k, 6 * k, 12 * k); c.fillRect(22 * k, -10 * k, 6 * k, 12 * k);
      if (level >= 3) { c.strokeStyle = '#6a5a40'; c.lineWidth = 2 * k; c.beginPath(); c.arc(0, -16 * k, 10 * k, 0, 6.3); c.stroke(); for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.047; c.beginPath(); c.moveTo(0, -16 * k); c.lineTo(Math.cos(a) * 10 * k, -16 * k + Math.sin(a) * 10 * k); c.stroke(); } }
      break;
    }
    case 'weir': {
      c.fillStyle = '#8c969a'; c.fillRect(-28 * k, -12 * k, 56 * k, 12 * k);
      c.fillStyle = '#6b7478'; for (let i = 0; i < 6; i++) c.fillRect((-26 + i * 9) * k, -12 * k + (i % 2) * 5 * k, 8 * k, 5 * k);
      c.fillStyle = C.water; c.fillRect(-28 * k, 0, 56 * k, 4 * k);
      break;
    }
    case 'dock': {
      c.fillStyle = '#8a6a48'; c.fillRect(-26 * k, -4 * k, 52 * k, 5 * k);
      c.fillStyle = '#6a4e34'; for (let i = 0; i < 5; i++) c.fillRect((-24 + i * 12) * k, -4 * k, 3 * k, 12 * k);
      const bob = Math.sin(t * 2) * 1.5 * k;
      if (level >= 2) { c.fillStyle = '#5a4a38'; c.beginPath(); c.moveTo(-16 * k, -10 * k + bob); c.lineTo(16 * k, -10 * k + bob); c.lineTo(11 * k, -2 * k + bob); c.lineTo(-11 * k, -2 * k + bob); c.fill(); c.fillStyle = '#e8dcc0'; c.fillRect(-1 * k, -26 * k + bob, 2 * k, 16 * k); c.fillRect(1 * k, -26 * k + bob, 11 * k, 9 * k); }
      break;
    }
    case 'temple': {
      drawHouse(0, 0, bw + 6 * k);
      c.fillStyle = C.red; c.fillRect(-bw / 2 - 3 * k, -fh, 3 * k, fh); c.fillRect(bw / 2, -fh, 3 * k, fh);
      c.fillStyle = C.gold; c.beginPath(); c.arc(0, -fh - 12 * k, 3 * k, 0, 6.3); c.fill();
      break;
    }
    case 'granary': {
      c.fillStyle = shade(color, 0.2); c.fillRect(-14 * k, -22 * k, 28 * k, 22 * k);
      c.fillStyle = roof; c.beginPath(); c.moveTo(-20 * k, -22 * k); c.lineTo(0, -38 * k); c.lineTo(20 * k, -22 * k); c.closePath(); c.fill();
      c.fillStyle = '#5a4a36'; c.fillRect(-4 * k, -12 * k, 8 * k, 12 * k);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 3; i++) c.fillRect(-14 * k, (-18 + i * 6) * k, 28 * k, k);
      break;
    }
    case 'market': {
      c.fillStyle = '#6a4e34'; c.fillRect(-24 * k, -22 * k, 3 * k, 22 * k); c.fillRect(21 * k, -22 * k, 3 * k, 22 * k);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#f0e4cc' : C.red; c.beginPath(); c.moveTo((-27 + i * 9) * k, -22 * k); c.lineTo((-18 + i * 9) * k, -22 * k); c.lineTo((-18 + i * 9) * k, -32 * k); c.lineTo((-27 + i * 9) * k, -32 * k); c.fill(); }
      c.fillStyle = '#c9a46a'; c.fillRect(-20 * k, -8 * k, 40 * k, 8 * k);
      break;
    }
    case 'school': {
      drawHouse(0, 0, bw + 8 * k);
      c.fillStyle = '#fff8e8'; c.fillRect(-7 * k, -fh - 4 * k, 14 * k, 5 * k);
      c.fillStyle = C.ink; c.font = `${5 * k}px sans-serif`; c.textAlign = 'center'; c.fillText('学', 0, -fh); break;
    }
    case 'mill': {
      drawHouse(0, 0, bw);
      c.strokeStyle = '#6a5a40'; c.lineWidth = 2 * k; for (let i = 0; i < 4; i++) { const a = t + i * 1.5708; c.beginPath(); c.moveTo(bw / 2 + 4 * k, -18 * k); c.lineTo(bw / 2 + 4 * k + Math.cos(a) * 12 * k, -18 * k + Math.sin(a) * 12 * k); c.stroke(); }
      break;
    }
    case 'brewery': case 'loom': case 'teahouse': case 'apothecary': case 'shed': {
      drawHouse(0, 0, bw);
      if (id === 'brewery') { c.fillStyle = '#8a5a3a'; c.beginPath(); c.ellipse(bw / 2 + 5 * k, -5 * k, 5 * k, 6 * k, 0, 0, 6.3); c.fill(); }
      if (id === 'loom') { c.strokeStyle = '#b090c0'; c.lineWidth = k; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo((-10 + i * 5) * k, -fh - 14 * k); c.lineTo((-10 + i * 5) * k, -fh - 4 * k); c.stroke(); } }
      if (id === 'teahouse') { c.fillStyle = '#e8e0cc'; c.fillRect(-2 * k, -fh - 12 * k, 4 * k, 6 * k); c.strokeStyle = 'rgba(120,120,120,0.5)'; c.beginPath(); c.moveTo(0, -fh - 14 * k); c.quadraticCurveTo(4 * k, -fh - 20 * k + Math.sin(t * 3) * 2, 0, -fh - 26 * k); c.stroke(); }
      if (id === 'apothecary') { c.fillStyle = '#e8e0cc'; c.fillRect(-5 * k, -fh - 12 * k, 10 * k, 5 * k); c.fillStyle = C.red; c.fillRect(-1 * k, -fh - 12 * k, 2 * k, 5 * k); c.fillRect(-4 * k, -fh - 10.5 * k, 8 * k, 2 * k); }
      if (id === 'shed') { c.fillStyle = '#8a6a48'; for (let i = 0; i < 3; i++) c.fillRect((bw / 2 + 2 * k), (-4 - i * 3) * k, 10 * k, 2.5 * k); }
      break;
    }
    default: {
      for (let f = 0; f < floors; f++) drawHouse(0, -f * (fh + 6 * k), bw - f * 6 * k);
      if (level >= 4) { c.fillStyle = C.red; c.beginPath(); c.arc(bw / 2 - 2 * k, -fh + 2 * k, 2.5 * k, 0, 6.3); c.fill(); }
    }
  }
  c.restore();
}

export function drawPortrait(c: Ctx, x: number, y: number, size: number, look: ResidentDef['look'], name = ''): void {
  const k = size / 60;
  c.save(); c.translate(x + size / 2, y + size / 2);
  c.fillStyle = shade(look.robe, 0.5); c.beginPath(); c.arc(0, 0, size / 2, 0, 6.3); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, size / 2, 0, 6.3); c.clip();
  // 身
  c.fillStyle = look.robe; c.beginPath(); c.ellipse(0, 28 * k, 26 * k, 20 * k, 0, 0, 6.3); c.fill();
  c.fillStyle = look.accent; c.fillRect(-3 * k, 14 * k, 6 * k, 18 * k);
  // 脖与脸
  c.fillStyle = look.skin; c.fillRect(-4 * k, 8 * k, 8 * k, 8 * k);
  c.beginPath(); c.ellipse(0, -2 * k, 13 * k, 15 * k, 0, 0, 6.3); c.fill();
  // 发型
  c.fillStyle = look.hair;
  switch (look.style) {
    case 0: c.beginPath(); c.ellipse(0, -10 * k, 14 * k, 9 * k, 0, Math.PI, 0); c.fill(); c.fillRect(-14 * k, -10 * k, 4 * k, 12 * k); c.fillRect(10 * k, -10 * k, 4 * k, 12 * k); break; // 老者
    case 1: c.beginPath(); c.ellipse(0, -8 * k, 14 * k, 11 * k, 0, Math.PI, 0); c.fill(); c.beginPath(); c.arc(-11 * k, -8 * k, 5 * k, 0, 6.3); c.arc(11 * k, -8 * k, 5 * k, 0, 6.3); c.fill(); break; // 双丫髻
    case 2: c.beginPath(); c.ellipse(0, -9 * k, 14 * k, 8 * k, 0, Math.PI, 0); c.fill(); c.fillRect(-14 * k, -12 * k, 28 * k, 4 * k); c.fillStyle = look.accent; c.fillRect(-14 * k, -10 * k, 28 * k, 2.5 * k); break; // 头巾
    case 3: c.beginPath(); c.ellipse(0, -9 * k, 14 * k, 9 * k, 0, Math.PI, 0); c.fill(); c.fillStyle = '#b8a070'; c.beginPath(); c.ellipse(0, -14 * k, 20 * k, 5 * k, 0, 0, 6.3); c.fill(); break; // 斗笠
    case 4: c.beginPath(); c.ellipse(0, -8 * k, 14 * k, 11 * k, 0, Math.PI, 0); c.fill(); c.beginPath(); c.arc(0, -19 * k, 6 * k, 0, 6.3); c.fill(); c.fillStyle = look.accent; c.fillRect(-1 * k, -22 * k, 2 * k, 8 * k); break; // 盘髻
    case 5: c.beginPath(); c.ellipse(0, -8 * k, 14 * k, 10 * k, 0, Math.PI, 0); c.fill(); c.fillRect(10 * k, -8 * k, 5 * k, 24 * k); break; // 长辫
    default: c.beginPath(); c.ellipse(0, -9 * k, 14 * k, 9 * k, 0, Math.PI, 0); c.fill(); c.fillStyle = look.accent; c.fillRect(-6 * k, -22 * k, 12 * k, 6 * k); break; // 方巾
  }
  // 眉眼
  c.fillStyle = '#2a2018'; c.fillRect(-7 * k, -3 * k, 3 * k, 2.5 * k); c.fillRect(4 * k, -3 * k, 3 * k, 2.5 * k);
  c.strokeStyle = '#7a4a3a'; c.lineWidth = 1.2 * k; c.beginPath(); c.arc(0, 4 * k, 3 * k, 0.2, Math.PI - 0.2); c.stroke();
  if (look.style === 0 || look.style === 3) { c.fillStyle = 'rgba(230,230,225,0.9)'; c.beginPath(); c.moveTo(-3 * k, 7 * k); c.lineTo(3 * k, 7 * k); c.lineTo(0, 17 * k); c.fill(); }
  c.restore();
  c.strokeStyle = 'rgba(60,45,30,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, size / 2, 0, 6.3); c.stroke();
  c.restore();
  void name;
}

export function drawIcon(c: Ctx, kind: string, x: number, y: number, s = 14): void {
  c.save(); c.translate(x + s / 2, y + s / 2);
  const k = s / 14;
  switch (kind) {
    case 'coin': c.fillStyle = C.gold; c.beginPath(); c.arc(0, 0, 6.5 * k, 0, 6.3); c.fill(); c.fillStyle = '#f4ecd8'; c.fillRect(-2 * k, -2 * k, 4 * k, 4 * k); break;
    case 'wood': c.fillStyle = '#8a6a48'; c.fillRect(-6 * k, -3 * k, 12 * k, 6 * k); c.fillStyle = '#c9a070'; c.beginPath(); c.ellipse(-6 * k, 0, 2 * k, 3 * k, 0, 0, 6.3); c.fill(); break;
    case 'stone': c.fillStyle = '#9a9a98'; c.beginPath(); c.moveTo(-6 * k, 4 * k); c.lineTo(-4 * k, -4 * k); c.lineTo(3 * k, -5 * k); c.lineTo(6 * k, 4 * k); c.closePath(); c.fill(); break;
    case 'heart': c.fillStyle = C.red; c.beginPath(); c.moveTo(0, 5 * k); c.bezierCurveTo(-8 * k, -1 * k, -5 * k, -7 * k, 0, -3 * k); c.bezierCurveTo(5 * k, -7 * k, 8 * k, -1 * k, 0, 5 * k); c.fill(); break;
    case 'people': c.fillStyle = '#7a6a58'; c.beginPath(); c.arc(0, -3 * k, 3 * k, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(0, 4 * k, 5 * k, 3.5 * k, 0, 0, 6.3); c.fill(); break;
    case 'fame': c.fillStyle = C.red; c.fillRect(-5 * k, -6 * k, 2 * k, 12 * k); c.beginPath(); c.moveTo(-3 * k, -6 * k); c.lineTo(6 * k, -3 * k); c.lineTo(-3 * k, 0); c.fill(); break;
    case 'book': c.fillStyle = '#5a6a7e'; c.fillRect(-5 * k, -6 * k, 10 * k, 12 * k); c.fillStyle = '#e8e0cc'; c.fillRect(-3 * k, -5 * k, 7 * k, 10 * k); break;
    case 'food': c.fillStyle = '#d8b050'; c.beginPath(); c.ellipse(0, 1 * k, 6 * k, 4 * k, 0, 0, 6.3); c.fill(); c.fillStyle = '#e8d080'; c.fillRect(-4 * k, -4 * k, 8 * k, 4 * k); break;
    case 'fert': c.fillStyle = '#7a5a3a'; c.beginPath(); c.arc(0, 1 * k, 5 * k, 0, 6.3); c.fill(); c.fillStyle = '#8ac060'; c.fillRect(-1 * k, -6 * k, 2 * k, 5 * k); break;
    case 'sun': c.fillStyle = '#f0c040'; c.beginPath(); c.arc(0, 0, 4 * k, 0, 6.3); c.fill(); c.strokeStyle = '#f0c040'; c.lineWidth = k; for (let i = 0; i < 8; i++) { const a = i * 0.785; c.beginPath(); c.moveTo(Math.cos(a) * 5.5 * k, Math.sin(a) * 5.5 * k); c.lineTo(Math.cos(a) * 7 * k, Math.sin(a) * 7 * k); c.stroke(); } break;
    case 'cloud': c.fillStyle = '#b8c0c8'; c.beginPath(); c.arc(-2 * k, 0, 4 * k, 0, 6.3); c.arc(3 * k, 1 * k, 3.5 * k, 0, 6.3); c.fill(); break;
    case 'rain': c.fillStyle = '#9aa8b8'; c.beginPath(); c.arc(-1 * k, -2 * k, 4 * k, 0, 6.3); c.arc(3 * k, -1 * k, 3 * k, 0, 6.3); c.fill(); c.strokeStyle = C.waterD; c.lineWidth = k; c.beginPath(); c.moveTo(-3 * k, 3 * k); c.lineTo(-4 * k, 6 * k); c.moveTo(1 * k, 3 * k); c.lineTo(0, 6 * k); c.moveTo(5 * k, 3 * k); c.lineTo(4 * k, 6 * k); c.stroke(); break;
    case 'snow': c.strokeStyle = '#8aa0b8'; c.lineWidth = k; for (let i = 0; i < 3; i++) { const a = i * 1.047; c.beginPath(); c.moveTo(Math.cos(a) * 6 * k, Math.sin(a) * 6 * k); c.lineTo(-Math.cos(a) * 6 * k, -Math.sin(a) * 6 * k); c.stroke(); } break;
    case 'drought': c.fillStyle = '#e08030'; c.beginPath(); c.arc(0, 0, 5 * k, 0, 6.3); c.fill(); break;
    default: c.fillStyle = C.ink3; c.beginPath(); c.arc(0, 0, 4 * k, 0, 6.3); c.fill();
  }
  c.restore();
}

export function drawLantern(c: Ctx, x: number, y: number, s: number, t: number, col = '#c8382c'): void {
  const sw = Math.sin(t * 1.6 + x * 0.05) * 2;
  c.save(); c.translate(x + sw * 0.5, y);
  c.strokeStyle = '#6a4a2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s * 0.9); c.lineTo(0, -s * 0.5); c.stroke();
  const g = c.createRadialGradient(0, 0, 1, 0, 0, s * 0.8);
  g.addColorStop(0, '#ffe8a0'); g.addColorStop(0.4, col); g.addColorStop(1, shade(col, -0.3));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, s * 0.45, s * 0.5, 0, 0, 6.3); c.fill();
  c.fillStyle = '#d4a040'; c.fillRect(-s * 0.2, -s * 0.55, s * 0.4, s * 0.1); c.fillRect(-s * 0.2, s * 0.45, s * 0.4, s * 0.1);
  c.strokeStyle = '#d4a040'; c.beginPath(); c.moveTo(0, s * 0.55); c.lineTo(sw * 0.6, s * 0.95); c.stroke();
  c.restore();
}
export function drawFirework(c: Ctx, x: number, y: number, t: number, seed: number): void {
  const ph = (t * 0.5 + seed * 0.37) % 1;
  const r = 6 + ph * 34, a = 1 - ph;
  const cols = ['#ffd24a', '#ff7a5a', '#ffb0d0', '#8ad0ff'];
  c.fillStyle = cols[seed % 4]; c.globalAlpha = Math.max(0, a);
  for (let i = 0; i < 14; i++) { const ang = (i / 14) * 6.283; c.beginPath(); c.arc(x + Math.cos(ang) * r, y + Math.sin(ang) * r + ph * 8, 1.8, 0, 6.3); c.fill(); }
  c.globalAlpha = 1;
}

// ====================== 场景与季节 ======================
export const TREE_COL: string[][] = [
  ['#7fb069', '#f2b8c6'], // 春：新绿 + 花
  ['#4f8a45', '#6aa356'], // 夏：浓绿
  ['#d98c3a', '#c0602a'], // 秋：橙黄
  ['#8a7a68', '#f4f4f0'], // 冬：枯枝 + 雪
];
export function drawTree(c: Ctx, x: number, y: number, s: number, season: number, seed: number, t: number): void {
  const k = s / 40, sway = Math.sin(t * 1.2 + seed) * 0.8;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(60,45,30,0.15)'; c.beginPath(); c.ellipse(0, 1, 12 * k, 3 * k, 0, 0, 6.3); c.fill();
  c.fillStyle = '#6a4e34'; c.fillRect(-2 * k, -14 * k, 4 * k, 15 * k);
  const [a, b] = TREE_COL[season];
  if (season === 3) {
    c.strokeStyle = a; c.lineWidth = 2 * k; c.lineCap = 'round';
    for (const [dx, dy] of [[-10, -26], [0, -32], [10, -25], [-5, -20], [6, -20]]) { c.beginPath(); c.moveTo(0, -12 * k); c.lineTo(dx * k + sway, dy * k); c.stroke(); }
    c.fillStyle = b; for (const [dx, dy] of [[-10, -27], [0, -33], [10, -26]]) { c.beginPath(); c.ellipse(dx * k + sway, dy * k, 5 * k, 2.5 * k, 0, 0, 6.3); c.fill(); }
  } else {
    c.fillStyle = a;
    for (const [dx, dy, r] of [[0, -26, 13], [-9, -19, 9], [9, -19, 9]]) { c.beginPath(); c.arc(dx * k + sway, dy * k, r * k, 0, 6.3); c.fill(); }
    c.fillStyle = b; c.globalAlpha = 0.85;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((-8 + ((i * 7) % 17)) * k + sway, (-30 + ((i * 5) % 14)) * k, (season === 0 ? 2.2 : 3) * k, 0, 6.3); c.fill(); }
    c.globalAlpha = 1;
  }
  c.restore();
}
export function drawHills(c: Ctx, x: number, y: number, w: number, h: number, season: number): void {
  const far = ['#b9cfb8', '#a5c4a0', '#d0b890', '#c8d0d4'][season], near = ['#9dbd8f', '#82ae78', '#c2a070', '#b4bec2'][season];
  c.fillStyle = far; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + h * 0.5);
  c.quadraticCurveTo(x + w * 0.15, y + h * 0.05, x + w * 0.32, y + h * 0.45); c.quadraticCurveTo(x + w * 0.5, y + h * 0.1, x + w * 0.7, y + h * 0.5); c.quadraticCurveTo(x + w * 0.88, y + h * 0.2, x + w, y + h * 0.45);
  c.lineTo(x + w, y + h); c.fill();
  c.fillStyle = near; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + h * 0.75);
  c.quadraticCurveTo(x + w * 0.25, y + h * 0.4, x + w * 0.5, y + h * 0.75); c.quadraticCurveTo(x + w * 0.75, y + h * 0.5, x + w, y + h * 0.7); c.lineTo(x + w, y + h); c.fill();
  if (season === 3) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(x + w * 0.24, y + h * 0.2); c.quadraticCurveTo(x + w * 0.32, y + h * 0.1, x + w * 0.4, y + h * 0.28); c.lineTo(x + w * 0.24, y + h * 0.3); c.fill(); }
}
/** 小人：头 + 衣身 + 摆动的腿，朝向 dir(±1) */
export function drawWalker(c: Ctx, x: number, y: number, s: number, look: ResidentDef['look'], t: number, dir: number, working = false): void {
  const k = s / 16;
  const step = Math.sin(t * 8 + x * 0.3);
  c.save(); c.translate(x, y); c.scale(dir, 1);
  c.fillStyle = 'rgba(50,40,30,0.18)'; c.beginPath(); c.ellipse(0, 1, 5 * k, 1.8 * k, 0, 0, 6.3); c.fill();
  c.strokeStyle = '#4a3a2e'; c.lineWidth = 1.6 * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-1 * k, -4 * k); c.lineTo(-1 * k + step * 2 * k, 0); c.moveTo(1 * k, -4 * k); c.lineTo(1 * k - step * 2 * k, 0); c.stroke();
  c.fillStyle = look.robe; c.beginPath(); c.moveTo(-3.5 * k, -4 * k); c.lineTo(-2.5 * k, -11 * k); c.lineTo(2.5 * k, -11 * k); c.lineTo(3.5 * k, -4 * k); c.fill();
  c.fillStyle = look.skin; c.beginPath(); c.arc(0, -13.5 * k, 3 * k, 0, 6.3); c.fill();
  c.fillStyle = look.hair; c.beginPath(); c.arc(0, -14.5 * k, 3.1 * k, Math.PI, 0); c.fill();
  if (look.style === 3) { c.fillStyle = '#b8a070'; c.beginPath(); c.ellipse(0, -15.5 * k, 5 * k, 1.4 * k, 0, 0, 6.3); c.fill(); }
  if (working) { c.strokeStyle = '#6a4e34'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(3 * k, -9 * k); c.lineTo(7 * k, -3 * k + step * k); c.stroke(); }
  c.restore();
}
export function drawFence(c: Ctx, x: number, y: number, w: number, col = '#8a6a48'): void {
  c.strokeStyle = col; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + w, y - 5); c.moveTo(x, y - 2); c.lineTo(x + w, y - 2); c.stroke();
  for (let px = x; px <= x + w; px += 12) { c.beginPath(); c.moveTo(px, y - 8); c.lineTo(px, y + 1); c.stroke(); }
}
export function drawGrassTuft(c: Ctx, x: number, y: number, season: number, seed: number): void {
  c.strokeStyle = ['#7fa860', '#5f9a48', '#b09050', '#c0c4c0'][season]; c.lineWidth = 1.2; c.beginPath();
  for (let i = 0; i < 3; i++) { const dx = (i - 1) * 3 + ((seed * 7) % 3); c.moveTo(x + dx, y); c.lineTo(x + dx - 1, y - 5 - (i % 2) * 2); }
  c.stroke();
}
export function drawFlowers(c: Ctx, x: number, y: number, season: number, seed: number): void {
  if (season === 3) return;
  const col = season === 0 ? ['#f2a0b8', '#f8e070', '#fff'] : season === 1 ? ['#f8d060', '#e88060', '#fff'] : ['#e8a040', '#c85030', '#f0d070'];
  for (let i = 0; i < 3; i++) { c.fillStyle = col[(seed + i) % 3]; c.beginPath(); c.arc(x + i * 5 - 4, y + ((seed + i * 3) % 4), 1.6, 0, 6.3); c.fill(); }
}

// ====================== 底栏图标（原创线条图标）======================
export function drawTabIcon(c: Ctx, id: string, cx: number, cy: number, s: number, col: string, accent: string): void {
  const k = s / 24;
  c.save(); c.translate(cx, cy); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2 * k;
  switch (id) {
    case 'farm': // 田垄 + 嫩芽
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-11 * k, (3 + i * 5) * k); c.lineTo(11 * k, (3 + i * 5) * k); c.stroke(); }
      c.strokeStyle = accent; c.beginPath(); c.moveTo(0, 1 * k); c.lineTo(0, -8 * k); c.stroke();
      c.fillStyle = accent; c.beginPath(); c.ellipse(-4 * k, -8 * k, 4 * k, 2 * k, -0.6, 0, 6.3); c.ellipse(4 * k, -10 * k, 4 * k, 2 * k, 0.6, 0, 6.3); c.fill();
      break;
    case 'town': // 小屋
      c.beginPath(); c.moveTo(-10 * k, -1 * k); c.lineTo(0, -10 * k); c.lineTo(10 * k, -1 * k); c.stroke();
      c.beginPath(); c.rect(-7 * k, -1 * k, 14 * k, 11 * k); c.stroke();
      c.fillStyle = accent; c.fillRect(-2 * k, 3 * k, 4 * k, 7 * k);
      break;
    case 'people': // 两个人
      c.beginPath(); c.arc(-4 * k, -5 * k, 3.6 * k, 0, 6.3); c.stroke();
      c.beginPath(); c.moveTo(-11 * k, 10 * k); c.quadraticCurveTo(-4 * k, -1 * k, 3 * k, 10 * k); c.stroke();
      c.strokeStyle = accent; c.beginPath(); c.arc(6 * k, -3 * k, 3 * k, 0, 6.3); c.stroke();
      c.beginPath(); c.moveTo(1 * k, 10 * k); c.quadraticCurveTo(6 * k, 2 * k, 11 * k, 10 * k); c.stroke();
      break;
    case 'market': // 带遮阳篷的摊
      for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? col : accent; c.beginPath(); c.moveTo((-11 + i * 5.5) * k, -9 * k); c.lineTo((-5.5 + i * 5.5) * k, -9 * k); c.lineTo((-5.5 + i * 5.5) * k, -2 * k); c.lineTo((-11 + i * 5.5) * k, -2 * k); c.fill(); }
      c.strokeStyle = col; c.beginPath(); c.moveTo(-9 * k, -2 * k); c.lineTo(-9 * k, 10 * k); c.moveTo(9 * k, -2 * k); c.lineTo(9 * k, 10 * k); c.moveTo(-10 * k, 4 * k); c.lineTo(10 * k, 4 * k); c.stroke();
      break;
    case 'quest': // 卷轴
      c.beginPath(); c.rect(-7 * k, -9 * k, 14 * k, 18 * k); c.stroke();
      c.strokeStyle = accent; c.lineWidth = 1.6 * k; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-4 * k, (-4 + i * 4.5) * k); c.lineTo(4 * k, (-4 + i * 4.5) * k); c.stroke(); }
      c.strokeStyle = col; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(-9 * k, -9 * k); c.lineTo(9 * k, -9 * k); c.moveTo(-9 * k, 9 * k); c.lineTo(9 * k, 9 * k); c.stroke();
      break;
    default: // 更多：灯笼
      c.beginPath(); c.ellipse(0, 0, 7 * k, 8 * k, 0, 0, 6.3); c.stroke();
      c.beginPath(); c.moveTo(-3 * k, -8 * k); c.lineTo(3 * k, -8 * k); c.moveTo(-3 * k, 8 * k); c.lineTo(3 * k, 8 * k); c.moveTo(0, -8 * k); c.lineTo(0, -11 * k); c.stroke();
      c.strokeStyle = accent; c.beginPath(); c.moveTo(-3 * k, -7 * k); c.quadraticCurveTo(-5 * k, 0, -3 * k, 7 * k); c.moveTo(3 * k, -7 * k); c.quadraticCurveTo(5 * k, 0, 3 * k, 7 * k); c.stroke();
  }
  c.restore();
}

/** 电脑宽屏时两侧的水墨背景（屏幕坐标，不随游戏缩放） */
export function drawBackdrop(c: Ctx, w: number, h: number, t: number): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2d3a36'); g.addColorStop(0.6, '#3b4a42'); g.addColorStop(1, '#4a4636');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(180,200,185,0.10)'; c.beginPath(); c.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 40) c.lineTo(x, h * 0.62 - 50 - 60 * Math.abs(Math.sin(x * 0.004 + 1)) - 30 * Math.sin(x * 0.011));
  c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.fillStyle = 'rgba(140,175,160,0.14)'; c.beginPath(); c.moveTo(0, h * 0.75);
  for (let x = 0; x <= w; x += 40) c.lineTo(x, h * 0.75 - 30 * Math.abs(Math.sin(x * 0.006 + 2)) - 12 * Math.sin(x * 0.02));
  c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < 10; i++) { const x = ((i * 173 + t * 14) % (w + 60)) - 30, y = h * 0.86 + (i % 4) * 14; c.moveTo(x, y); c.lineTo(x + 40, y); }
  c.stroke();
}
