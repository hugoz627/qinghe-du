// 小镇居民的活动模拟：走路、转身、停一停、干活、歇着、两人碰面说话。
// 只在界面层用，状态存在 App 上；不进存档，不影响核心规则。随机用确定性的哈希，不用 Math.random()。
import type { Pose } from '../gfx/people';

export type Role = 'work' | 'rest' | 'walk' | 'stand';
export interface Want { id: string; role: Role; sx?: number; sy?: number; sdir?: number }
export interface Road { x: number[]; y: number[]; cum: number[]; len: number }
export interface FolkOut { id: string; x: number; y: number; facing: number; dir: number; pose: Pose; /** 走过的总路程：按它换步，脚不滑 */ odo: number; bubble?: { text: string; who: string } }

interface St {
  id: string; role: Role; x: number; y: number; s: number; dir: number; hx: number;
  facing: number; mode: 'walk' | 'pause' | 'talk'; until: number; nextPause: number; cool: number;
  partner?: string; line: [string, string]; attached: boolean; moving: boolean; odo: number; px: number; py: number;
}
const hash = (id: string, n: number): number => { let h = 2166136261 ^ n; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const LINES: [string, string][] = [['可好？', '托福。'], ['收成呢？', '尚可。'], ['天阴了…', '要落雨。'], ['去哪儿？', '码头。'], ['歇会儿？', '不了。']];

export function makeRoad(pts: [number, number][]): Road {
  const x: number[] = [], y: number[] = [], cum: number[] = [];
  let len = 0;
  pts.forEach((q, i) => { if (i) len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); x.push(q[0]); y.push(q[1]); cum.push(len); });
  return { x, y, cum, len };
}
export function roadAt(r: Road, s: number): { x: number; y: number; tx: number } {
  const d = Math.max(0, Math.min(r.len, s)); let k = 1;
  while (k < r.cum.length - 1 && r.cum[k] < d) k++;
  const f = (d - r.cum[k - 1]) / Math.max(0.001, r.cum[k] - r.cum[k - 1]);
  return { x: r.x[k - 1] + (r.x[k] - r.x[k - 1]) * f, y: r.y[k - 1] + (r.y[k] - r.y[k - 1]) * f, tx: r.x[k] - r.x[k - 1] };
}

export class FolkSim {
  m = new Map<string, St>();
  step(dt: number, t: number, wants: Want[], road: Road): FolkOut[] {
    dt = Math.min(dt, 0.1);
    const live = new Set(wants.map((w) => w.id));
    for (const id of [...this.m.keys()]) if (!live.has(id)) this.m.delete(id);
    for (const w of wants) {
      let s = this.m.get(w.id);
      if (!s) {
        const s0 = hash(w.id, 1) * road.len, p = roadAt(road, s0);
        s = { id: w.id, role: w.role, x: p.x, y: p.y, s: s0, dir: hash(w.id, 2) < 0.5 ? 1 : -1, hx: 1, facing: 1, mode: 'walk', until: 0, nextPause: t + 3 + hash(w.id, 3) * 8, cool: 0, line: LINES[0], attached: true, moving: true, odo: 0, px: p.x, py: p.y };
        if (w.role !== 'walk') { s.x = w.sx ?? s.x; s.y = w.sy ?? s.y; s.facing = w.sdir ?? 1; }
        this.m.set(w.id, s);
      }
      if (s.role !== w.role) { s.role = w.role; s.px = s.x; s.py = s.y; s.attached = false; s.mode = 'walk'; s.partner = undefined; }
    }
    const walkers = wants.filter((w) => w.role === 'walk').map((w) => this.m.get(w.id)!);
    // 碰面：对向走来、距离够近、都没在说话
    for (let i = 0; i < walkers.length; i++) for (let j = i + 1; j < walkers.length; j++) {
      const a = walkers[i], b = walkers[j];
      if (a.mode !== 'walk' || b.mode !== 'walk' || !a.attached || !b.attached || t < a.cool || t < b.cool) continue;
      const approaching = (a.s < b.s && a.dir > 0 && b.dir < 0) || (a.s > b.s && a.dir < 0 && b.dir > 0);
      if (approaching && Math.abs(a.s - b.s) < 16 && Math.abs(a.y - b.y) < 12) {
        const L = LINES[Math.floor(hash(a.id + b.id, Math.floor(t / 20)) * LINES.length)];
        for (const [p, q, ln] of [[a, b, L], [b, a, L]] as const) { p.mode = 'talk'; p.partner = q.id; p.until = t + 3.4; p.line = ln; }
      }
    }
    const out: FolkOut[] = [];
    for (const w of wants) {
      const s = this.m.get(w.id)!;
      let pose: Pose = 'idle', tx = s.x, ty = s.y, targetFace = s.hx, bubble: FolkOut['bubble'];
      if (w.role === 'walk') {
        if (s.mode === 'talk' && t >= s.until) { s.mode = 'walk'; s.partner = undefined; s.cool = t + 14; s.nextPause = t + 5 + hash(s.id, Math.floor(t)) * 9; }
        if (s.mode === 'pause' && t >= s.until) { s.mode = 'walk'; s.nextPause = t + 6 + hash(s.id, Math.floor(t)) * 12; }
        if (s.mode === 'walk' && s.attached && t >= s.nextPause) { s.mode = 'pause'; s.until = t + 1.4 + hash(s.id, Math.floor(t) + 7) * 2; }
        if (s.mode === 'walk') {
          if (!s.attached) {
            const p = roadAt(road, s.s), dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
            if (d < 2) s.attached = true; else { s.x += (dx / d) * Math.min(d, 34 * dt); s.y += (dy / d) * Math.min(d, 34 * dt); s.hx = dx >= 0 ? 1 : -1; pose = 'walk'; }
          } else {
            const speed = 20 + hash(s.id, 4) * 8;
            s.s += s.dir * speed * dt;
            if (s.s <= 0) { s.s = 0; s.dir = 1; } else if (s.s >= road.len) { s.s = road.len; s.dir = -1; }
            const p = roadAt(road, s.s); s.x = p.x + (hash(s.id, 5) < 0.5 ? 6 : -6); s.y = p.y + 2;
            if (Math.abs(p.tx) > 0.05) s.hx = Math.sign(p.tx) * s.dir;
            pose = 'walk';
          }
          targetFace = s.hx;
        } else if (s.mode === 'pause') { targetFace = s.hx; }
        else { // talk：面向对方，站开一点；两人轮流说
          const o = this.m.get(s.partner ?? '');
          if (o) { targetFace = o.x >= s.x ? 1 : -1; if (Math.abs(o.x - s.x) < 17) s.x += (s.x <= o.x ? -1 : 1) * 12 * dt; }
          const u = 1 - (s.until - t) / 3.4, first = s.id < (s.partner ?? '');
          const mine = first ? u < 0.5 : u >= 0.5, idx = (first ? 0 : 1);
          if (u > 0.05 && u < 0.95) bubble = { text: mine ? s.line[idx === 0 ? 0 : 1] : '', who: s.id };
          if (bubble && !bubble.text) bubble = undefined;
        }
      } else {
        tx = w.sx ?? s.x; ty = w.sy ?? s.y;
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
        if (d > 1.2) { s.x += (dx / d) * Math.min(d, 34 * dt); s.y += (dy / d) * Math.min(d, 34 * dt); s.hx = Math.abs(dx) > 0.3 ? (dx >= 0 ? 1 : -1) : s.hx; pose = 'walk'; targetFace = s.hx; }
        else { s.x = tx; s.y = ty; pose = w.role === 'work' ? 'work' : w.role === 'stand' ? 'idle' : 'rest'; targetFace = w.sdir ?? 1; s.attached = true; }
      }
      // 转身：朝向连续变化，经过 0 时人被压扁，看起来是"转过去"
      const dv = targetFace - s.facing, step = 5.5 * dt;
      s.facing += Math.abs(dv) <= step ? dv : Math.sign(dv) * step;
      s.odo += Math.hypot(s.x - s.px, s.y - s.py); s.px = s.x; s.py = s.y;
      out.push({ id: s.id, x: s.x, y: s.y, facing: s.facing, dir: s.facing >= 0 ? 1 : -1, pose, odo: s.odo, bubble });
    }
    return out;
  }
}
