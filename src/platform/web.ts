import { renderBgm, renderSfx, SAMPLE_RATE, type BgmId, type SfxId } from '../audio/synth';
import type { KV } from '../core/session';
import { setCanvasFactory } from '../ui/gfx/cache';
import { setImageLoader } from '../ui/gfx/portraits';
import type { AudioOut, BgmName, Clip, Platform, PointerEvt, ScreenInfo, SfxName } from './types';

class WebStorage implements KV {
  private mem = new Map<string, string>();
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return this.mem.get(key) ?? null; }
  }
  set(key: string, value: string): void {
    try { window.localStorage.setItem(key, value); } catch { this.mem.set(key, value); }
  }
  remove(key: string): void {
    try { window.localStorage.removeItem(key); } catch { this.mem.delete(key); }
  }
}

class WebAudio implements AudioOut {
  private ctx: AudioContext | null = null;
  private sfxBuf = new Map<string, AudioBuffer>();
  private bgmBuf = new Map<string, AudioBuffer>();
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private cur: BgmName | null = null;
  private want: BgmName | null = null;
  private src: AudioBufferSourceNode | null = null;
  private mv = 0.6; private sv = 0.8;
  private building = new Set<string>();
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
    const Ctor = AC.AudioContext ?? AC.webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.musicGain = this.ctx.createGain(); this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination); this.sfxGain.connect(this.ctx.destination);
      this.setVolume(this.mv, this.sv);
      if (this.want) this.bgm(this.want);
    } catch { this.ctx = null; }
  }
  private toBuffer(samples: Float32Array): AudioBuffer {
    const b = this.ctx!.createBuffer(1, samples.length, SAMPLE_RATE);
    b.getChannelData(0).set(samples);
    return b;
  }
  sfx(name: SfxName): void {
    if (!this.ctx || !this.sfxGain || this.sv <= 0) return;
    let b = this.sfxBuf.get(name);
    if (!b) { b = this.toBuffer(renderSfx(name as SfxId)); this.sfxBuf.set(name, b); }
    const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.sfxGain); s.start();
  }
  bgm(name: BgmName | null): void {
    this.want = name;
    if (!this.ctx || !this.musicGain) return;
    if (name === this.cur) return;
    if (name === null) { this.stop(); this.cur = null; return; }
    let b = this.bgmBuf.get(name);
    if (!b) {
      if (this.building.has(name)) return;
      this.building.add(name);
      // 合成要几十毫秒，推迟到空闲时，避免卡画面
      setTimeout(() => { if (!this.ctx) return; this.bgmBuf.set(name, this.toBuffer(renderBgm(name as BgmId))); this.building.delete(name); this.bgm(this.want); }, 30);
      return;
    }
    this.stop();
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.musicGain); s.start();
    this.src = s; this.cur = name;
  }
  private stop(): void { try { this.src?.stop(); } catch { /* 已停 */ } this.src = null; }
  setVolume(music: number, sfx: number): void {
    this.mv = music; this.sv = sfx;
    if (this.musicGain) this.musicGain.gain.value = music * 0.5;
    if (this.sfxGain) this.sfxGain.gain.value = sfx * 0.8;
  }
}

class WebClip implements Clip {
  async write(text: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* 回退 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }
  async read(): Promise<string | null> {
    try { return await navigator.clipboard.readText(); } catch { return null; }
  }
}

export function createWebPlatform(canvas: HTMLCanvasElement): Platform {
  const ctx = canvas.getContext('2d')!;
  setCanvasFactory((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('图片加载失败')); im.src = src; });
  setImageLoader(loadImage);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);
  const pointerCbs: ((e: PointerEvt) => void)[] = [];
  const emit = (e: PointerEvt) => pointerCbs.forEach((cb) => cb(e));
  const pos = (ev: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  let activeId: number | null = null;
  canvas.addEventListener('pointerdown', (ev) => { activeId = ev.pointerId; try { canvas.setPointerCapture(ev.pointerId); } catch { /* 忽略 */ } emit({ type: 'down', ...pos(ev) }); ev.preventDefault(); });
  canvas.addEventListener('pointermove', (ev) => { if (activeId === null || ev.pointerId === activeId) emit({ type: 'move', ...pos(ev) }); });
  const up = (ev: PointerEvent) => { if (ev.pointerId !== activeId) return; activeId = null; emit({ type: 'up', ...pos(ev) }); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (ev) => { emit({ type: 'wheel', ...pos(ev), dy: ev.deltaY }); ev.preventDefault(); }, { passive: false });
  const vis: ((v: boolean) => void)[] = [];
  document.addEventListener('visibilitychange', () => vis.forEach((cb) => cb(!document.hidden)));
  window.addEventListener('pagehide', () => vis.forEach((cb) => cb(false)));

  const plat: Platform = {
    kind: 'web', ctx,
    screen(): ScreenInfo {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = window.innerWidth, h = window.innerHeight;
      const cs = getComputedStyle(probe);
      return { width: w, height: h, dpr, safeTop: parseFloat(cs.paddingTop) || 0, safeBottom: parseFloat(cs.paddingBottom) || 0 };
    },
    now: () => Date.now(),
    storage: new WebStorage(),
    audio: new WebAudio(),
    clipboard: new WebClip(),
    saveFile(name: string, text: string) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    pickFile() {
      return new Promise((resolve) => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.txt,text/plain';
        inp.onchange = () => { const f = inp.files?.[0]; if (!f) return resolve(null); void f.text().then(resolve); };
        inp.click();
      });
    },
    promptText: (title, initial) => Promise.resolve(window.prompt(title, initial)),
    onPointer: (cb) => { pointerCbs.push(cb); },
    onVisibility: (cb) => { vis.push(cb); },
    loadImage,
    requestFrame: (cb) => { requestAnimationFrame(cb); },
  };
  return plat;
}

/** 让画布像素尺寸跟随窗口；返回是否变化 */
export function fitCanvas(canvas: HTMLCanvasElement, plat: Platform): boolean {
  const s = plat.screen();
  const w = Math.floor(s.width * s.dpr), h = Math.floor(s.height * s.dpr);
  canvas.style.width = s.width + 'px'; canvas.style.height = s.height + 'px';
  if (canvas.width === w && canvas.height === h) return false;
  canvas.width = w; canvas.height = h;
  return true;
}
