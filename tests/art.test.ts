import { describe, it, expect } from 'vitest';
import { normalizeManifest, manifestFiles, pickExpr, framesFor, walkPhase } from '../src/ui/gfx/artManifest';
import { FolkSim, makeRoad, roadAt, type Want } from '../src/ui/scenes/folk';

describe('人物插画清单', () => {
  it('不合格的项被忽略，缺图不报错', () => {
    expect(normalizeManifest(null)).toEqual({});
    expect(normalizeManifest({ people: { a: 3, b: {}, c: { full: '' } } })).toEqual({});
  });
  it('字符串与表情表都能读；默认朝向与脚底', () => {
    const m = normalizeManifest({ people: { tianbo: { full: 't/full.png', bust: { calm: 't/b.png', smile: 't/bs.png' }, map: { walk: ['w1.png', 'w2.png'], idle: 'i.png' } } } });
    const a = m.tianbo;
    expect(a.full).toEqual({ calm: 't/full.png' });
    expect(pickExpr(a.bust, 'smile')).toBe('t/bs.png');
    expect(pickExpr(a.bust, 'sad')).toBe('t/b.png');            // 没有这个表情就退到 calm
    expect(a.faces).toBe('right'); expect(a.foot).toEqual([0.5, 0.97]);
    expect(framesFor(a, 'work')).toEqual(['i.png']);            // 没有 work 就退到 idle
    expect(manifestFiles(m).sort()).toEqual(['i.png', 't/b.png', 't/bs.png', 't/full.png', 'w1.png', 'w2.png']);
  });
});

describe('小镇居民活动', () => {
  const road = makeRoad([[0, 0], [100, 0], [100, 100]]);
  it('roadAt 沿折线取点', () => {
    expect(roadAt(road, 50)).toMatchObject({ x: 50, y: 0 });
    expect(roadAt(road, 150)).toMatchObject({ x: 100, y: 50 });
  });
  it('确定性：同样的输入得到同样的轨迹', () => {
    const w: Want[] = [{ id: 'a', role: 'walk' }, { id: 'b', role: 'walk' }];
    const run = () => { const s = new FolkSim(); let o = s.step(0.05, 0, w, road); for (let i = 1; i < 400; i++) o = s.step(0.05, i * 0.05, w, road); return o.map((f) => [f.x.toFixed(2), f.y.toFixed(2), f.pose]); };
    expect(run()).toEqual(run());
  });
  it('做工的人走到站位后才开始干活；改派后会再走过去', () => {
    const s = new FolkSim(); let t = 0;
    const at = (w: Want) => { let o = s.step(0.05, t, [w], road); for (let i = 0; i < 600; i++) { t += 0.05; o = s.step(0.05, t, [w], road); } return o[0]; };
    const first = s.step(0.05, 0, [{ id: 'a', role: 'work', sx: 40, sy: 30, sdir: -1 }], road)[0];
    expect(first.x).toBe(40);                                    // 第一次出现直接站在站位
    const moved = at({ id: 'a', role: 'rest', sx: 90, sy: 60, sdir: 1 });
    expect(moved.pose).toBe('rest'); expect(moved.x).toBe(90);
  });
  it('两人对向走来会停下互相面对并出现气泡；之后继续走', () => {
    const s = new FolkSim(); const w: Want[] = [{ id: 'a', role: 'walk' }, { id: 'b', role: 'walk' }];
    let bubbled = false, faced = false, moved = false, t = 0;
    for (let i = 0; i < 30000 && !moved; i++) {
      t += 0.05; const [a, b] = s.step(0.05, t, w, road);
      if (a.bubble || b.bubble) {
        bubbled = true;
        expect(a.pose).toBe('idle'); expect(b.pose).toBe('idle');                 // 说话时都站住
        if (Math.sign(a.facing) !== Math.sign(b.facing) && Math.abs(a.x - b.x) < 30) faced = true;   // 互相面对
      }
      if (bubbled && (a.pose === 'walk' || b.pose === 'walk')) moved = true;
    }
    expect(bubbled).toBe(true); expect(faced).toBe(true); expect(moved).toBe(true);
  });
  it('转身是渐变的：朝向值连续经过 0', () => {
    const s = new FolkSim(); const w: Want[] = [{ id: 'z', role: 'walk' }];
    let prev = s.step(0.05, 0, w, road)[0].facing, maxJump = 0, crossed = false, t = 0;
    for (let i = 0; i < 6000; i++) { t += 0.05; const f = s.step(0.05, t, w, road)[0].facing; maxJump = Math.max(maxJump, Math.abs(f - prev)); if (Math.sign(f) !== Math.sign(prev)) crossed = true; prev = f; }
    expect(crossed).toBe(true); expect(maxJump).toBeLessThan(0.5);
  });
});

describe('走路不滑步', () => {
  it('每走 0.2 倍身高换一帧；站着不动不换', () => {
    const h = 40;
    expect(walkPhase(0, h, 2)).toEqual({ idx: 0, frac: 0 });
    expect(walkPhase(7.9, h, 2).idx).toBe(0);
    expect(walkPhase(8.1, h, 2).idx).toBe(1);
    expect(walkPhase(16.1, h, 2).idx).toBe(0);
    // 沿路程匀速走：相邻两次换帧之间的路程恒为 0.2h
    let last = 0, prev = 0; const gaps: number[] = [];
    for (let d = 0; d < 100; d += 0.05) { const i = walkPhase(d, h, 2).idx; if (i !== prev) { gaps.push(d - last); last = d; prev = i; } }
    for (const g of gaps.slice(1)) expect(g).toBeCloseTo(8, 0);
  });
  it('FolkSim 的 odo 等于实际走过的路程', () => {
    const road = makeRoad([[0, 0], [400, 0]]); const s = new FolkSim(); let t = 0, dist = 0, px = 0, py = 0, first = true, o0 = 0;
    for (let i = 0; i < 300; i++) { t += 0.05; const o = s.step(0.05, t, [{ id: 'q', role: 'walk' }], road)[0]; if (first) { first = false; o0 = o.odo; } else dist += Math.hypot(o.x - px, o.y - py); px = o.x; py = o.y; if (i === 299) expect(o.odo - o0).toBeCloseTo(dist, 3); }
  });
});
