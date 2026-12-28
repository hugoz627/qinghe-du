import { describe, it, expect } from 'vitest';
import { normalizeManifest, manifestFiles, pickExpr, framesFor, walkPhase } from '../src/ui/gfx/artManifest';
import { normalizeScenery, sceneryRoles, seasonSetFor, tierIndex } from '../src/ui/gfx/sceneryManifest';
import { readFileSync } from 'node:fs';
import { tileGeom, MAP_W, MAP_H, sampleRoad, mainRoadPts, fogY } from '../src/ui/gfx/townmap';
import { sampleDense } from '../src/ui/gfx/groundroad';
import { festActorWants, festActors } from '../src/ui/scenes/festtown';
import { neighbors } from '../src/core/state';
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

describe('场景插画清单', () => {
  const raw = {
    buildings: { house: { tiers: [{ file: 'b/h1.png', w: 100, h: 70 }, { file: 'b/h2.png', w: 110, h: 80, door: [0.2, 0.9, 0.4], couplets: true }, { file: 'b/h3.png', w: 120, h: 100 }] }, bad: { tiers: [{ w: 1 }] } },
    props: { base: { camphor: { file: 'p/c.png', w: 50, h: 60 } }, winter: { pine: { file: 'p/w.png', w: 40, h: 60 } } },
    bg: { title: 'bg/t.jpg', brewery: 'bg/b.jpg', junk: 5 }, ground: { grass: 'g/g.jpg', nope: 'x' },
    crops: { su: [1, 2, 3, 4].map((i) => ({ file: `c/su${i}.png` })), dao: [{ file: 'c/d1.png' }] }, soil: { wet: 's/w.png' }, fest: { lantern: { file: 'f/l.png' } },
  };
  it('不合格的项被忽略；合格的补默认值', () => {
    const m = normalizeScenery(raw);
    expect(Object.keys(m.buildings)).toEqual(['house']);
    expect(m.buildings.house.tiers[0].door).toEqual([0.3, 0.88, 0.36]); expect(m.buildings.house.tiers[0].couplets).toBe(false); expect(m.buildings.house.tiers[1].couplets).toBe(true);
    expect(m.bg).toEqual({ title: 'bg/t.jpg', brewery: 'bg/b.jpg' }); expect(m.ground).toEqual({ grass: 'g/g.jpg' });
    expect(Object.keys(m.crops)).toEqual(['su']);   // 作物必须 4 个阶段
    expect(m.soil.wet).toBe('s/w.png'); expect(m.fest.lantern.file).toBe('f/l.png');
    expect(normalizeScenery(null).buildings).toEqual({});
  });
  it('每个文件都有用途；等级对应档', () => {
    const roles = sceneryRoles(normalizeScenery(raw));
    expect(roles.get('b/h2.png')).toBe('bld'); expect(roles.get('bg/t.jpg')).toBe('bg'); expect(roles.get('p/c.png')).toBe('prop'); expect(roles.get('g/g.jpg')).toBe('tex'); expect(roles.get('c/su3.png')).toBe('crop');
    expect([1, 2, 3, 4, 5, 6].map(tierIndex)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it('树木取哪一套：有对应套用它，没有就用春夏套并标记需要叠色', () => {
    const m = normalizeScenery(raw);
    expect(seasonSetFor(m, 0, false)).toEqual({ set: 'base', native: true });
    expect(seasonSetFor(m, 3, false)).toEqual({ set: 'winter', native: true });
    expect(seasonSetFor(m, 1, true)).toEqual({ set: 'winter', native: true });          // 春节用冬套
    expect(seasonSetFor(m, 2, false)).toEqual({ set: 'base', native: false });          // 没有秋套：春夏套叠秋色
  });
});

describe('小镇布局：聚落式摆放，地块规则不变', () => {
  const gx0 = 0, g = (i: number) => tileGeom(i, gx0);
  it('30 块地全在地图里，不重叠，上下左右的邻居离得不远（相邻加成在画面上看得懂）', () => {
    const all = [...Array(30).keys()].map(g);
    for (const a of all) { expect(a.cx).toBeGreaterThan(20); expect(a.cx).toBeLessThan(MAP_W - 20); expect(a.base).toBeGreaterThan(150); expect(a.base).toBeLessThan(MAP_H); }
    for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) expect(Math.hypot(g(i).cx - g(j).cx, g(i).base - g(j).base)).toBeGreaterThan(48);
    for (let i = 0; i < 30; i++) for (const j of neighbors(i)) { const d = Math.hypot(g(i).cx - g(j).cx, g(i).base - g(j).base); expect(d).toBeGreaterThan(54); expect(d).toBeLessThan(150); }
  });
  it('不是整齐的行列：同一行的落脚高度各不相同，同一列的 x 也在晃', () => {
    for (let r = 0; r < 6; r++) { const ys = new Set([0, 1, 2, 3, 4].map((c) => g(r * 5 + c).base)); expect(ys.size).toBeGreaterThanOrEqual(4); }
    for (let c = 0; c < 5; c++) { const xs = new Set([0, 1, 2, 3, 4, 5].map((r) => Math.round(g(r * 5 + c).cx))); expect(xs.size).toBeGreaterThanOrEqual(4); }
  });
  it('行的开放顺序不变：靠前的行在上、靠后的在下，雾线在第 rows 行之上', () => {
    for (let r = 0; r < 5; r++) { const top = Math.min(...[0, 1, 2, 3, 4].map((c) => g((r + 1) * 5 + c).base)), bot = Math.max(...[0, 1, 2, 3, 4].map((c) => g(r * 5 + c).base)); expect(top).toBeGreaterThan(bot - 40); }
    for (let rows = 1; rows < 6; rows++) expect(fogY(rows)).toBeLessThan(Math.min(...[0, 1, 2, 3, 4].map((c) => g(rows * 5 + c).base)));
  });
  it('主街采样点沿路连续、从港湾一路到底', () => {
    const pts = sampleRoad(mainRoadPts(0, 76, MAP_H));
    expect(pts[0][1]).toBeLessThan(160); expect(pts[pts.length - 1][1]).toBeGreaterThan(MAP_H - 40);
    for (let i = 1; i < pts.length; i++) expect(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])).toBeLessThan(14);
  });
  it('sampleDense 两端落在端点上', () => { const s = sampleDense([[0, 0], [50, 0], [50, 50]], 4); expect(s[0]).toEqual([0, 0]); expect(s[s.length - 1]).toEqual([50, 50]); });
});

describe('逐座标定的门（春联、灯笼、人站的位置）', () => {
  const doors = JSON.parse(readFileSync('art/scenery/doors.json', 'utf8')) as Record<string, number[][]>;
  const man = JSON.parse(readFileSync('art/scenery/manifest.json', 'utf8')) as { buildings: Record<string, { tiers: { door: number[]; couplets: boolean }[] }> };
  const IDS = ['house', 'granary', 'canal', 'shed', 'weir', 'market', 'dock', 'mill', 'brewery', 'loom', 'teahouse', 'apothecary', 'school', 'temple'];
  it('14 种建筑 × 三档都标定过，数值合理，清单里的门与标定表一致，且都贴春联（堤堰一档除外）', () => {
    for (const id of IDS) {
      expect(doors[id], id).toHaveLength(3);
      doors[id].forEach((d, i) => { expect(d[0]).toBeGreaterThan(0.1); expect(d[0]).toBeLessThan(0.9); expect(d[1]).toBeGreaterThan(0.25); expect(d[1]).toBeLessThan(0.9); expect(d[2]).toBeGreaterThan(0.06); expect(d[2]).toBeLessThan(0.4); expect(man.buildings[id].tiers[i].door, `${id}-${i}`).toEqual(d); expect(man.buildings[id].tiers[i].couplets).toBe(!(id === 'weir' && i === 0)); });   // 堤堰一档的草屋太小，只挂灯笼
    }
  });
});

describe('春节街上的人', () => {
  const door = { i: 0, x: 100, y: 200, w: 80, id: 'house', L: 3 };
  it('有人贴春联、有人放鞭炮、有人提着红盒子走亲戚', () => {
    const w = festActorWants(['tianbo', 'ashi', 'liu', 'qin', 'guanshi'], [door], 28, 200, 350);
    const kinds = [...festActors().values()];
    expect(kinds).toContain('paste'); expect(kinds).toContain('cracker'); expect(kinds).toContain('gift');
    expect(festActors().get('guanshi')).toBe('paste'); expect(festActors().get('ashi')).toBe('cracker');
    expect(w.get('ashi')?.role).toBe('stand'); expect(w.get('guanshi')?.role).toBe('work');
    expect(festActors().get('tianbo')).toBe('gift'); expect(festActors().get('liu')).toBe('gift');
  });
  it('没有这些人的时候不报错、不乱派', () => { const w = festActorWants(['hantie'], [], 28, 200, 350); expect(w.size).toBe(0); expect(festActors().get('hantie')).toBe('gift'); });
});
