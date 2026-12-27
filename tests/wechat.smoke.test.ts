// 微信端冒烟测试：在 Node 里用模拟的 wx 与假 Canvas 运行真正打包出来的 game.js。
// 注意：这不是真实微信环境，不能代替开发者工具/真机验证。
import { describe, it, expect, beforeAll } from 'vitest';
import { build } from 'esbuild';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { importSave } from '../src/core/save';

const root = fileURLToPath(new URL('..', import.meta.url));
let code = '';
beforeAll(async () => {
  const r = await build({ entryPoints: [join(root, 'src/wechat/game.ts')], bundle: true, format: 'iife', platform: 'neutral', target: 'es2017', write: false, minify: true, charset: 'utf8' });
  code = r.outputFiles[0].text;
});

function fakeCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop() { /* 空 */ } };
  const state: Record<string, unknown> = { font: '12px sans-serif' };
  const calls = { fillText: 0, total: 0 };
  const target: Record<string, unknown> = {
    measureText: (s: string) => ({ width: String(s).length * 9 }),
    createLinearGradient: () => grad, createRadialGradient: () => grad,
  };
  const p = new Proxy(target, {
    get(t, k: string) {
      if (k in t) return t[k];
      if (k in state) return state[k];
      // 微信 Canvas 2D 里不一定有的接口：调用即报错，逼着代码用自己的实现
      if (k === 'ellipse' || k === 'roundRect' || k === 'resetTransform' || k === 'createConicGradient' || k === 'filter') return undefined;
      if (k === '__calls') return calls;
      return (..._a: unknown[]) => { calls.total++; if (k === 'fillText') calls.fillText++; };
    },
    set(_t, k: string, v) { state[k] = v; return true; },
  });
  return p as unknown as CanvasRenderingContext2D;
}

function env() {
  const storage = new Map<string, string>();
  const handlers: Record<string, ((e: unknown) => void)[]> = { start: [], move: [], end: [], cancel: [], show: [], hide: [] };
  const frames: ((t: number) => void)[] = [];
  const written: string[] = [];
  const imgs: string[] = [], pkgs: string[] = [];
  const clip = { text: '' };
  const ctx = fakeCtx();
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const wx = {
    createCanvas: () => canvas,
    createImage: () => { const im: Record<string, unknown> = { width: 100, height: 160 }; Object.defineProperty(im, 'src', { set(v: string) { imgs.push(v); (im.onload as () => void)?.(); } }); return im; },
    loadSubpackage: (o: { name: string; success?: () => void }) => { pkgs.push(o.name); o.success?.(); return {}; },
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3, safeArea: { top: 47, bottom: 810, left: 0, right: 390, height: 763 } }),
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3 }),
    getMenuButtonBoundingClientRect: () => ({ top: 48, bottom: 80, left: 300, right: 387, width: 87, height: 32 }),
    onTouchStart: (cb: (e: unknown) => void) => handlers.start.push(cb),
    onTouchMove: (cb: (e: unknown) => void) => handlers.move.push(cb),
    onTouchEnd: (cb: (e: unknown) => void) => handlers.end.push(cb),
    onTouchCancel: (cb: (e: unknown) => void) => handlers.cancel.push(cb),
    onShow: (cb: (e: unknown) => void) => handlers.show.push(cb),
    onHide: (cb: (e: unknown) => void) => handlers.hide.push(cb),
    getStorageSync: (k: string) => storage.get(k) ?? '',
    setStorageSync: (k: string, v: string) => { storage.set(k, v); },
    removeStorageSync: (k: string) => { storage.delete(k); },
    setClipboardData: (o: { data: string; success?: () => void }) => { clip.text = o.data; o.success?.(); },
    getClipboardData: (o: { success?: (r: { data: string }) => void }) => o.success?.({ data: clip.text }),
    createInnerAudioContext: () => ({ src: '', loop: false, volume: 1, play() { /* 空 */ }, pause() { /* 空 */ }, stop() { /* 空 */ }, seek() { /* 空 */ }, destroy() { /* 空 */ }, onError() { /* 空 */ } }),
    getFileSystemManager: () => ({ writeFile: (o: { filePath: string; data: ArrayBuffer; success?: () => void }) => { written.push(o.filePath); expect(o.data.byteLength).toBeGreaterThan(44); o.success?.(); } }),
    env: { USER_DATA_PATH: 'wxfile://usr' },
  };
  const g: Record<string, unknown> = {};
  const sandbox: Record<string, unknown> = {
    wx, GameGlobal: g, requestAnimationFrame: (cb: (t: number) => void) => { frames.push(cb); return frames.length; },
    setTimeout: (cb: () => void) => { cb(); return 1; }, clearTimeout: () => undefined, Date, Math, JSON, console, Promise, Map, Set, WeakMap, Uint8Array, Float32Array, ArrayBuffer, DataView, Object, Array, String, Number, Error, RangeError, TypeError, Symbol, parseFloat, parseInt, isNaN, Infinity, NaN, undefined,
  };
  sandbox.globalThis = sandbox;
  return { sandbox, g, storage, handlers, frames, written, clip, ctx, imgs, pkgs };
}

describe('微信小游戏冒烟（模拟 wx）', () => {
  it('打包出的 game.js 能启动、响应触摸、遍历各界面、存读档、前后台切换', async () => {
    const e = env();
    vm.createContext(e.sandbox);
    vm.runInContext(code, e.sandbox);
    let now = 0;
    const tick = (n = 3) => { for (let i = 0; i < n; i++) { now += 33; const f = e.frames.splice(0); for (const cb of f) cb(now); } };
    tick();
    const q = e.g.__qinghe as { buttons(): { id: string; label: string; cx: number; cy: number }[]; state(): { mode: string; chapter: number; plots: { cleared: boolean }[]; coin: number } | null; scene(): string; advance(n: number): void };
    const tap = (key: string) => {
      const b = q.buttons().find((x) => x.id === key || x.label === key);
      if (!b) throw new Error(`没有按钮 ${key}：${q.buttons().map((x) => x.label).join('|')}`);
      const t = { clientX: b.cx, clientY: b.cy, identifier: 0 };
      e.handlers.start.forEach((h) => h({ touches: [t], changedTouches: [t] }));
      tick(1);
      e.handlers.end.forEach((h) => h({ touches: [], changedTouches: [t] }));
      tick(2);
    };
    expect(q.scene()).toBe('title');
    expect(q.buttons().some((b) => b.id === 'title:new-formal')).toBe(true);
    tap('title:new-formal');
    expect(q.scene()).toBe('game');
    for (let i = 0; i < 4; i++) { if (q.buttons().some((b) => b.id === 'story:next')) tap('story:next'); }
    tap('choice:go');
    tap('plot:0'); tap('farm:reclaim');
    expect(q.state()!.plots[0].cleared).toBe(true);
    // 顶栏让开了右上角的胶囊按钮：任何 HUD 按钮都在胶囊下方
    const hud = q.buttons().find((b) => b.id === 'hud:pause')!;
    expect(hud.cy).toBeGreaterThan(80);
    for (const tab of ['tab:town', 'tab:people', 'tab:market', 'tab:quest', 'tab:more', 'tab:farm']) tap(tab);
    // 全面扫一遍：14 种建筑 × 各等级、四季 × 春节/清明/端午/中秋、各页；再换成宽屏扫一遍
    {
      const app = (e.g.__qinghe as unknown as { app: any }).app, st = app.session.state;
      const ids = ['house', 'granary', 'canal', 'shed', 'weir', 'market', 'dock', 'mill', 'brewery', 'loom', 'teahouse', 'apothecary', 'school', 'temple'];
      const keep = { chapter: st.chapter, stage: st.chapterStage };
      st.chapter = 4; st.chapterStage = 'play'; st.events.pending.length = 0; app.story = null;
      const sweep = () => {
        ids.forEach((id, i) => { st.buildings[i] = { id, level: (i % 5) + 1, recipe: 0, progress: 0 }; });
        for (const season of [0, 1, 2, 3]) for (const decor of [null, 'spring', 'qingming', 'duanwu', 'zhongqiu']) {
          st.day = season * 24 + 6; app.decorForce = decor;
          for (const tab of ['town', 'farm', 'people', 'market', 'quest', 'more']) { app.tab = tab; tick(1); }
        }
        app.decorForce = undefined; app.tab = 'farm';
      };
      sweep();
      (e.sandbox.wx as { getWindowInfo: () => unknown }).getWindowInfo = () => ({ windowWidth: 1280, windowHeight: 800, pixelRatio: 1, safeArea: { top: 0, bottom: 800, left: 0, right: 1280, height: 800 } });
      app.resize(); expect(app.wide).toBe(true);
      sweep();
      (e.sandbox.wx as { getWindowInfo: () => unknown }).getWindowInfo = () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3, safeArea: { top: 47, bottom: 810, left: 0, right: 390, height: 763 } });
      app.resize(); st.day = 0; for (const b of ids.keys()) st.buildings[b] = null;
      st.chapter = keep.chapter; st.chapterStage = keep.stage; st.events.pending.length = 0; app.story = null; app.popups = []; tick(2);
    }
    tap('tab:quest'); tap('qtab:1'); tap('qtab:2'); tap('qtab:0');
    tap('tab:more'); tap('more:save');
    const saved = [...e.storage.entries()].find(([k]) => k === 'qinghe:save:formal');
    expect(saved?.[1].startsWith('QHD1:')).toBe(true);
    tap('more:export');
    await Promise.resolve();
    expect(e.clip.text.startsWith('QHD1:')).toBe(true);
    // 前后台
    e.handlers.hide.forEach((h) => h({}));
    const before = [...e.storage.values()].length;
    e.handlers.show.forEach((h) => h({}));
    tick(5);
    expect(before).toBeGreaterThan(0);
    // 体验模式：独立槽位，面板可用
    tap('more:title'); tick(2);
    tap('title:new-trial');
    for (let i = 0; i < 4; i++) { if (q.buttons().some((b) => b.id === 'story:next')) tap('story:next'); }
    tap('choice:go');
    expect(q.state()!.mode).toBe('trial');
    tap('tab:more'); tap('more:trial'); tap('trial:all');
    expect(q.state()!.coin).toBeGreaterThan(1e6);
    expect(e.storage.has('qinghe:save:trial')).toBe(true);
    expect(importSave(e.storage.get('qinghe:save:formal')!).mode).toBe('formal'); // 体验局不动正式槽
    expect(importSave(e.storage.get('qinghe:save:formal')!).coin).toBe(importSave(saved![1]).coin);
    // 绘制确实发生了
    expect((e.ctx as unknown as { __calls: { fillText: number } }).__calls.fillText).toBeGreaterThan(100);
    // 音频文件被写出（WAV）
    expect(e.written.length).toBeGreaterThan(0);
    expect(e.written.every((p) => p.startsWith('wxfile://usr/qh_'))).toBe(true);
  });
  it('带插画的微信包：先加载分包再加载图，图路径带分包根目录；缺图时不加载', async () => {
    const sceneManifest = { buildings: { house: { tiers: [{ file: 'building/house-1.png', w: 100, h: 80 }, { file: 'building/house-2.png', w: 100, h: 80 }, { file: 'building/house-3.png', w: 100, h: 80 }] } }, bg: { title: 'bg/title.jpg' } };
    const manifest = { people: { tianbo: { full: 'tianbo/full.png', bust: 'tianbo/bust.png', map: { idle: ['tianbo/map-idle.png'], walk: ['tianbo/w1.png', 'tianbo/w2.png'] } } } };
    const r = await build({ entryPoints: [join(root, 'src/wechat/game.ts')], bundle: true, format: 'iife', platform: 'neutral', target: 'es2017', write: false, minify: true, charset: 'utf8', define: { __QH_ART__: JSON.stringify({ people: { manifest, root: 'art/people/' }, scenery: { manifest: sceneManifest, root: 'art/scenery/' }, pkg: 'art' }) } });
    const e = env();
    vm.createContext(e.sandbox); vm.runInContext(r.outputFiles[0].text, e.sandbox);
    let now = 0; const tick = (n = 3) => { for (let i = 0; i < n; i++) { now += 33; for (const cb of e.frames.splice(0)) cb(now); } };
    const q = e.g.__qinghe as { buttons(): { id: string; cx: number; cy: number }[] };
    tick();
    const tap = (key: string) => { const b = q.buttons().find((x) => x.id === key)!; const t = { clientX: b.cx, clientY: b.cy, identifier: 0 }; e.handlers.start.forEach((h) => h({ touches: [t], changedTouches: [t] })); tick(1); e.handlers.end.forEach((h) => h({ touches: [], changedTouches: [t] })); tick(2); };
    tap('title:new-formal');
    for (let i = 0; i < 4; i++) if (q.buttons().some((b) => b.id === 'story:next')) tap('story:next');
    tap('choice:go'); tap('tab:town'); tick(6);
    for (let i = 0; i < 4; i++) { await new Promise((res) => setImmediate(res)); tick(4); }   // 图是异步加载的：让出事件循环再画
    expect(e.pkgs).toEqual(['art']);
    expect(e.imgs.length).toBeGreaterThan(0);
    expect(e.imgs.some((p) => p.startsWith('art/people/tianbo/'))).toBe(true);
    expect(e.imgs.some((p) => p.startsWith('art/scenery/building/house-'))).toBe(true);       // 场景图也走分包路径
    expect(e.imgs.some((p) => p.includes('tianbo') === false && p.startsWith('art/people/'))).toBe(false);   // 清单里只有田伯；别人缺图不去加载
    expect(new Set(e.imgs).size).toBe(e.imgs.length);                        // 每张图只加载一次
  });
  it('主包体积远小于官方 4MB 限制', () => {
    expect(code.length).toBeLessThan(2 * 1024 * 1024);
  });
  it('打包产物里没有 DOM 依赖', () => {
    expect(code).not.toMatch(/document\.|window\.|localStorage/);
  });
});
