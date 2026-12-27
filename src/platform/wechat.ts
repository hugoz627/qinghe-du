import { renderBgm, renderSfx, toWav, type BgmId, type SfxId } from '../audio/synth';
import type { KV } from '../core/session';
import { setCanvasFactory } from '../ui/gfx/cache';
import { setImageLoader } from '../ui/gfx/portraits';
import type { AudioOut, BgmName, Clip, Platform, PointerEvt, ScreenInfo, SfxName } from './types';

class WxStorage implements KV {
  get(key: string): string | null {
    try { const v = wx.getStorageSync(key); return typeof v === 'string' && v ? v : null; } catch { return null; }
  }
  set(key: string, value: string): void { try { wx.setStorageSync(key, value); } catch { /* 存储满等情况：忽略，下次再试 */ } }
  remove(key: string): void { try { wx.removeStorageSync(key); } catch { /* 忽略 */ } }
}

/** 音频：把程序合成的采样写成 WAV 文件，再用 InnerAudioContext 播放（兼容性最好）。 */
class WxAudio implements AudioOut {
  private files = new Map<string, string>();
  private pending = new Set<string>();
  private sfxCtx = new Map<string, WxInnerAudio>();
  private bgmCtx: WxInnerAudio | null = null;
  private cur: BgmName | null = null;
  private want: BgmName | null = null;
  private mv = 0.6; private sv = 0.8;
  private unlocked = false;
  unlock(): void { this.unlocked = true; }
  private ensure(key: string, make: () => Float32Array, then: (path: string) => void): void {
    const hit = this.files.get(key);
    if (hit) { then(hit); return; }
    if (this.pending.has(key)) return;
    this.pending.add(key);
    // 合成在下一个宏任务里做，避免卡住当前帧
    setTimeout(() => {
      try {
        const wav = toWav(make());
        const path = `${wx.env.USER_DATA_PATH}/qh_${key}.wav`;
        const buf = wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer;
        wx.getFileSystemManager().writeFile({ filePath: path, data: buf, success: () => { this.files.set(key, path); this.pending.delete(key); then(path); }, fail: () => { this.pending.delete(key); } });
      } catch { this.pending.delete(key); }
    }, 20);
  }
  sfx(name: SfxName): void {
    if (!this.unlocked || this.sv <= 0) return;
    this.ensure('s_' + name, () => renderSfx(name as SfxId), (path) => {
      let c = this.sfxCtx.get(name);
      if (!c) { c = wx.createInnerAudioContext(); c.src = path; c.onError(() => { /* 忽略 */ }); this.sfxCtx.set(name, c); }
      c.volume = this.sv; c.seek(0); c.play();
    });
  }
  bgm(name: BgmName | null): void {
    this.want = name;
    if (!this.unlocked || name === this.cur) return;
    if (name === null) { this.bgmCtx?.stop(); this.cur = null; return; }
    this.ensure('b_' + name, () => renderBgm(name as BgmId), (path) => {
      if (this.want !== name) return;
      this.bgmCtx?.stop();
      if (!this.bgmCtx) { this.bgmCtx = wx.createInnerAudioContext(); this.bgmCtx.loop = true; this.bgmCtx.onError(() => { /* 忽略 */ }); }
      this.bgmCtx.src = path; this.bgmCtx.volume = this.mv * 0.5; this.bgmCtx.play();
      this.cur = name;
    });
  }
  setVolume(music: number, sfx: number): void {
    this.mv = music; this.sv = sfx;
    if (this.bgmCtx) this.bgmCtx.volume = music * 0.5;
  }
}

class WxClip implements Clip {
  write(text: string): Promise<boolean> {
    return new Promise((resolve) => wx.setClipboardData({ data: text, success: () => resolve(true), fail: () => resolve(false) }));
  }
  read(): Promise<string | null> {
    return new Promise((resolve) => wx.getClipboardData({ success: (r) => resolve(r.data || null), fail: () => resolve(null) }));
  }
}

export function createWechatPlatform(): Platform {
  const canvas = wx.createCanvas();
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  // 离屏缓存用的画布：微信里每次 wx.createCanvas() 都是一张离屏画布
  setCanvasFactory((w, h) => { const c = wx.createCanvas(); c.width = w; c.height = h; return c as unknown as HTMLCanvasElement; });
  const loadImage = (src: string) => new Promise<CanvasImageSource & { width: number; height: number }>((res, rej) => { const im = wx.createImage(); im.onload = () => res(im as unknown as HTMLImageElement); im.onerror = () => rej(new Error('图片加载失败')); im.src = src; });
  setImageLoader(loadImage);
  const info = () => (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync());
  const cbs: ((e: PointerEvt) => void)[] = [];
  const emit = (e: PointerEvt) => cbs.forEach((cb) => cb(e));
  wx.onTouchStart((e) => { const t = e.touches[0]; if (t) emit({ type: 'down', x: t.clientX, y: t.clientY }); });
  wx.onTouchMove((e) => { const t = e.touches[0]; if (t) emit({ type: 'move', x: t.clientX, y: t.clientY }); });
  wx.onTouchEnd((e) => { const t = e.changedTouches[0]; if (t) emit({ type: 'up', x: t.clientX, y: t.clientY }); });
  wx.onTouchCancel((e) => { const t = e.changedTouches[0]; if (t) emit({ type: 'up', x: t.clientX, y: t.clientY }); });
  const vis: ((v: boolean) => void)[] = [];
  wx.onShow(() => vis.forEach((cb) => cb(true)));
  wx.onHide(() => vis.forEach((cb) => cb(false)));
  const plat: Platform = {
    kind: 'wechat', ctx,
    screen(): ScreenInfo {
      const s = info();
      const dpr = Math.min(s.pixelRatio || 2, 3);
      canvas.width = Math.floor(s.windowWidth * dpr); canvas.height = Math.floor(s.windowHeight * dpr);
      // 胶囊按钮占据右上角：顶栏让到它的下面
      let safeTop = s.safeArea?.top ?? s.statusBarHeight ?? 0;
      try { const m = wx.getMenuButtonBoundingClientRect?.(); if (m && m.bottom) safeTop = Math.max(safeTop, m.bottom + 2); } catch { /* 忽略 */ }
      const safeBottom = s.safeArea ? Math.max(0, s.windowHeight - s.safeArea.bottom) : 0;
      return { width: s.windowWidth, height: s.windowHeight, dpr, safeTop, safeBottom };
    },
    now: () => Date.now(),
    storage: new WxStorage(),
    audio: new WxAudio(),
    clipboard: new WxClip(),
    loadImage,
    onPointer: (cb) => { cbs.push(cb); },
    onVisibility: (cb) => { vis.push(cb); },
    requestFrame: (cb) => { requestAnimationFrame(cb); },
  };
  return plat;
}
