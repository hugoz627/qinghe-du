// 全局氛围：天色、天气、宽屏两侧背景。不使用 ellipse。
import { SEASON } from './palette';

type Ctx = CanvasRenderingContext2D;
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export function skyGradient(c: Ctx, w: number, h: number, season: number, weather: string): void {
  const g = c.createLinearGradient(0, 0, 0, h), [a, b] = SEASON[season].sky;
  const dim = weather === 'rain' || weather === 'storm' ? 0.18 : weather === 'cloudy' ? 0.08 : 0;
  g.addColorStop(0, shade(a, -dim)); g.addColorStop(1, shade(b, -dim * 0.5));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
export function weatherFx(c: Ctx, w: number, h: number, weather: string, t: number): void {
  if (weather === 'rain' || weather === 'storm') {
    c.strokeStyle = 'rgba(80,110,140,0.35)'; c.lineWidth = 1.2; c.beginPath();
    const n = weather === 'storm' ? 70 : 40;
    for (let i = 0; i < n; i++) { const x = (i * 53 + t * 220 * (weather === 'storm' ? 1.4 : 1)) % (w + 40) - 20, y = (i * 91 + t * 360) % h; c.moveTo(x, y); c.lineTo(x - 4, y + 12); }
    c.stroke();
  } else if (weather === 'snow') {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) { const x = (i * 47 + Math.sin(t + i) * 10 + t * 12) % w, y = (i * 83 + t * 40) % h; c.beginPath(); c.arc(x, y, 1.6 + (i % 3) * 0.5, 0, 6.3); c.fill(); }
  } else if (weather === 'drought') {
    c.fillStyle = 'rgba(255,170,60,0.06)'; c.fillRect(0, 0, w, h);
  }
}
/** 非游戏区（手机窄栏两侧）的背景：深色木纹 + 远山剪影 */
export function drawBackdrop(c: Ctx, w: number, h: number, t: number): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2d3a36'); g.addColorStop(0.6, '#3b4a42'); g.addColorStop(1, '#4a4636');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(180,200,185,0.10)'; c.beginPath(); c.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 40) c.lineTo(x, h * 0.62 - 50 - 60 * Math.abs(Math.sin(x * 0.004 + 1)) - 30 * Math.sin(x * 0.011));
  c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < 10; i++) { const x = ((i * 173 + t * 14) % (w + 60)) - 30, y = h * 0.86 + (i % 4) * 14; c.moveTo(x, y); c.lineTo(x + 40, y); }
  c.stroke();
}
