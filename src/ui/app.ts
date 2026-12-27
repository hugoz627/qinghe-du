import { sceneryVersion } from './gfx/scenery';
import { CHAPTERS } from '../core/data/chapters';
import { canChoose } from '../core/effects';
import { finishIntro, resolveFinale, resolveOpening } from '../core/chapters';
import { resolveEvent, storyOf } from '../core/events';
import type { Choice, StoryDef } from '../core/story';
import { Session } from '../core/session';
import type { Mode } from '../core/types';
import type { Platform, SfxName } from '../platform/types';
import { C, Ui, type Rect } from './ui';
import { drawTitle } from './scenes/title';
import { drawHud, drawTabs, TABS, type TabId } from './scenes/hud';
import { drawFarm } from './scenes/farm';
import { drawTown } from './scenes/town';
import { drawPeople } from './scenes/people';
import { drawMarket } from './scenes/market';
import { drawQuest } from './scenes/quest';
import { drawMore } from './scenes/more';
import { drawStoryModal, type StoryView } from './scenes/story';
import { drawPopup, type Popup } from './scenes/popup';
import { currentFestival, festivalDecor } from './scenes/festivalHook';
import { BGM_FOR_SEASON } from './audioMap';
import { dateOf } from '../core/calendar';
import { drawBackdrop, skyGradient, weatherFx } from './gfx/ambient';
import { blit, setScreenPx, sprite } from './gfx/cache';
import { drawFarmLive, drawWideBg } from './gfx/farmscape';
import { Pen } from './gfx/pen';
import { FolkSim } from './scenes/folk';
import { setFigurePx } from './gfx/people';

/** 逻辑宽度。手机竖屏固定 390；电脑宽屏时随窗口变宽（界面按宽屏布局），旧界面仍画在 COL 宽的中间栏里。 */
export let LW = 390;
export const COL = 390;
export function setLW(v: number): void { LW = v; }
/** 宽屏时左侧导航条宽度 */
export const RAIL = 78;

export class App {
  ui = new Ui();
  plat: Platform;
  session: Session | null = null;
  scene: 'title' | 'game' = 'title';
  tab: TabId = 'farm';
  story: StoryView | null = null;
  popups: Popup[] = [];
  toasts: { text: string; until: number }[] = [];
  paused = false;
  /** 今天有节庆（场景里挂灯笼、贴春联） */
  festive = false;
  /** 电脑宽屏布局（LW 随窗口变宽） */
  wide = false;
  /** 小镇建造状态：显示可建位置 */
  buildMode = false;
  /** 春节（雪夜灯笼）画面：节庆日自动开启，也可由测试钩子强制 */
  spring = false; springForce: boolean | null = null;
  /** 当前节庆装扮（春节/清明/端午/中秋）；decorForce 供测试与截图强制指定。 */
  decor: import('./gfx/festival').Decor | null = null; decorForce: import('./gfx/festival').Decor | null | undefined = undefined;
  scale = 1; offX = 0; offY = 0; LH = 800; cssW = 390; cssH = 800; dpr = 1;
  safeTop = 0; safeBottom = 0;
  t = 0;
  lastFrame = 0;
  visible = true;
  // 各界面的临时状态
  sel = { plot: -1, tile: -1, farmAll: false, marketTab: 0, questTab: 0, resident: '' as string };
  titleMsg = '';
  /** 上一帧到这一帧的秒数 */
  dt = 0;
  /** 小镇居民的活动模拟（界面层状态，不进存档） */
  folk = new FolkSim();
  /** 固定开局种子（测试用：网页地址带 ?seed=N）。不设则按时间取种子。 */
  fixedSeed: number | undefined = undefined;
  /** 田里的飞行特效（收获飞入仓库）。由农田界面绘制。 */
  flies: import('./gfx/farmscape').Fly[] = [];
  barn: { x: number; y: number } | null = null; farmSB = 120; farmTop = 62; farmGeom = { x0: 0, y0: 0, z: 1, gx: 24, gy: 100 };
  musicVol = 0.6; sfxVol = 0.8;

  constructor(plat: Platform) {
    this.plat = plat;
    plat.onPointer((e) => {
      const lx = (e.x - this.offX) / this.scale, ly = (e.y - this.offY) / this.scale;
      this.plat.audio.unlock();
      if (e.type === 'down') this.ui.pointerDown(lx, ly);
      else if (e.type === 'move') this.ui.pointerMove(lx, ly);
      else if (e.type === 'up') this.ui.pointerUp(lx, ly);
      else if (e.type === 'wheel') { this.ui.pointer.x = lx; this.ui.pointer.y = ly; this.ui.wheelBy(e.dy ?? 0); }
    });
    plat.onVisibility((v) => this.setVisible(v));
    this.resize();
    const loop = (tMs: number) => { this.frame(tMs); plat.requestFrame(loop); };
    plat.requestFrame(loop);
  }

  resize(): void {
    const s = this.plat.screen();
    this.cssW = s.width; this.cssH = s.height; this.dpr = s.dpr;
    this.wide = s.width >= 900 && s.width / s.height >= 1.3;
    if (this.wide) {
      this.scale = Math.max(0.7, Math.min(1.6, s.height / 760));
      setLW(Math.round(s.width / this.scale));
      this.offX = 0;
    } else {
      setLW(COL);
      const colW = Math.min(s.width, s.height * 0.62);
      this.scale = Math.min(colW / COL, s.height / 640);
      this.offX = Math.floor((s.width - COL * this.scale) / 2);
    }
    this.offY = 0;
    this.LH = s.height / this.scale;
    this.safeTop = s.safeTop / this.scale; this.safeBottom = s.safeBottom / this.scale;
  }

  setVisible(v: boolean): void {
    if (v === this.visible) return;
    this.visible = v;
    const now = this.plat.now();
    if (!this.session) return;
    if (!v) { this.session.save(now); return; }
    const n = this.session.resume(now);
    if (n > 0) this.toast(`离开的这会儿，渡口过了 ${n} 日。`);
    this.lastFrame = 0;
  }

  // ---- 会话 ----
  startGame(mode: Mode, fresh: boolean): void {
    const now = this.plat.now();
    let s: Session | null = null;
    if (!fresh) s = Session.load(mode, this.plat.storage, now);
    if (!s) s = Session.create(mode, this.plat.storage, now, this.fixedSeed);
    this.session = s;
    this.scene = 'game'; this.tab = 'farm'; this.story = null; this.popups = [];
    this.sel.plot = -1; this.sel.tile = -1;
    this.paused = false;
    const resumed = s.state.day > 0;
    if (resumed && mode === 'formal') {
      // 读档时 load() 内已折算离线
    }
  }
  adopt(s: Session): void {
    this.session = s; this.scene = 'game'; this.tab = 'farm'; this.story = null; this.popups = [];
    this.sel.plot = -1; this.sel.tile = -1;
  }
  private wantTitle = false;
  /** 延后到下一帧开头执行，避免在绘制中途把会话置空 */
  toTitle(): void { this.wantTitle = true; }
  private doTitle(): void {
    this.wantTitle = false;
    this.session?.save(this.plat.now());
    this.session = null; this.scene = 'title'; this.story = null; this.popups = []; this.plat.audio.bgm('title');
  }
  toast(text: string): void { this.toasts.push({ text, until: this.t + 2.6 }); if (this.toasts.length > 3) this.toasts.shift(); }
  sfx(n: SfxName): void { this.plat.audio.sfx(n); }
  touch(): void { this.session?.touch(); }
  openPopup(p: Popup): void { this.popups.push(p); this.sfx('page'); }
  closePopup(): void { this.popups.pop(); }
  openStory(def: StoryDef, resolve: (choiceId: string) => string, opts: { pages?: string[]; onClose?: () => void; sfx?: SfxName } = {}): void {
    this.story = { def, pages: opts.pages ?? def.pages, page: 0, result: null, resolve, onClose: opts.onClose, chosen: null };
    this.sfx(opts.sfx ?? 'event');
  }

  /** 章节/事件自动弹出的叙事 */
  private autoStories(): void {
    const s = this.session;
    if (!s || this.story) return;
    const st = s.state;
    const ch = CHAPTERS[st.chapter];
    if (st.chapterStage === 'intro' && ch) {
      this.openStory({ id: ch.id + '_intro', title: ch.title, pages: ch.intro, choices: [{ id: 'go', label: '开始', effects: [], result: '' }] }, () => { finishIntro(st); s.touch(); return ''; }, { onClose: () => { this.story = null; } });
      this.story!.skipResult = true;
    } else if (st.chapterStage === 'opening' && ch?.opening) {
      this.openStory(ch.opening, (id) => { const r = resolveOpening(st, id); s.touch(); return r; });
    } else if (st.chapterStage === 'finale' && ch) {
      this.openStory(ch.finale, (id) => { const r = resolveFinale(st, id); s.touch(); return r; });
    } else if (st.events.pending.length) {
      const pe = st.events.pending[0];
      const story = storyOf(st, pe);
      this.openStory(story, (id) => { const r = resolveEvent(st, pe.uid, id); s.touch(); return r; });
      if (story.choices.length === 1 && story.choices[0].id === 'ok') this.story!.skipResult = true;
    }
  }

  /** 宽屏时，手机版界面画在中间一栏（逻辑宽度临时切回 COL） */
  private inColumn(ui: Ui, rect: Rect, fn: (r: Rect) => void, width = COL): void {
    const ctx = this.plat.ctx, cx = Math.round(rect.x + (rect.w - width) / 2), lw = LW;
    ctx.save(); ctx.translate(cx, 0);
    ui.ox += cx; setLW(width);
    fn({ x: 0, y: rect.y, w: width, h: rect.h });
    setLW(lw); ui.ox -= cx; ctx.restore();
  }

  private drawWideBackdrop(ctx: CanvasRenderingContext2D, rect: Rect, season: number): void {
    const p = new Pen(ctx), env = { season, festive: this.spring, snow: season === 3 || this.spring }, px = this.scale * this.dpr;
    ctx.save(); ctx.translate(rect.x, rect.y); ctx.beginPath(); ctx.rect(0, 0, rect.w, rect.h); ctx.clip();
    blit(ctx, sprite(`widebg:${sceneryVersion()}:${season}:${this.spring}:${Math.round(rect.w)}x${Math.round(rect.h)}`, rect.w, rect.h, 0, 0, px, (pp) => drawWideBg(pp, rect.w, rect.h, env)), 0, 0);
    drawFarmLive(p, rect.w, 200, env, this.t);
    ctx.restore();
  }

  frame(tMs: number): void {
    // 静景页（标题/小镇/农田）动画幅度小，限到约 30 帧，省电省发热；有点击或按下时立即重绘，不影响手感
    const ambient = this.scene === 'title' || (this.scene === 'game' && (this.tab === 'town' || this.tab === 'farm') && !this.story);
    if (ambient && this.lastFrame && tMs - this.lastFrame < 29 && !this.ui.taps.length && !this.ui.pointer.down) return;
    const dt = this.lastFrame ? Math.min(0.25, (tMs - this.lastFrame) / 1000) : 0;
    this.lastFrame = tMs;
    this.t += dt; this.dt = dt;
    if (this.wantTitle) this.doTitle();
    const ctx = this.plat.ctx;
    const ui = this.ui;
    const s = this.session;
    if (s && this.scene === 'game' && this.visible) {
      if (!this.paused && !this.story) s.update(dt, this.plat.now());
      this.autoStories();
    }
    // 背景
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.offX > 8) {
      ctx.scale(this.dpr, this.dpr);
      drawBackdrop(ctx, this.cssW, this.cssH, this.t);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else { ctx.fillStyle = '#2b2620'; ctx.fillRect(0, 0, this.cssW * this.dpr, this.cssH * this.dpr); }
    const k = this.scale * this.dpr;
    setFigurePx(k); setScreenPx(k);
    ctx.setTransform(k, 0, 0, k, this.offX * this.dpr, this.offY * this.dpr);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, LW, this.LH); ctx.clip();
    ui.begin(ctx, LW, this.LH, this.t);
    if (this.scene === 'title' || !s) {
      ctx.fillStyle = C.paper; ctx.fillRect(0, 0, LW, this.LH);
      drawTitle(this, ui);
    } else {
      const st = s.state;
      const d = dateOf(st.day);
      skyGradient(ctx, LW, this.LH, d.season, st.weather);
      const modalOpen = !!this.story || this.popups.length > 0;
      ui.enabled = !modalOpen;
      const fest = currentFestival(this);
      this.festive = !!fest;
      this.decor = this.decorForce !== undefined ? this.decorForce : this.springForce ? 'spring' : fest ? fest.view.def.decor : null;
      this.spring = this.decor === 'spring';
      const top = this.safeTop + 62 + (fest ? 26 : 0), bottom = this.wide ? this.LH : this.LH - this.safeBottom - 62;
      const x0 = this.wide ? RAIL : 0;
      const rect = { x: x0, y: top, w: LW - x0, h: bottom - top };
      const scene = (fn: (r: Rect) => void): void => {
        if (!(this.wide && this.tab !== 'town')) { fn(rect); return; }
        this.drawWideBackdrop(ctx, rect, d.season);
        this.inColumn(ui, rect, fn, this.tab === 'people' ? rect.w - 48 : Math.min(rect.w - 60, 820));
      };
      switch (this.tab) {
        case 'farm': drawFarm(this, ui, rect); break;
        case 'town': drawTown(this, ui, rect); break;
        case 'people': scene((r) => drawPeople(this, ui, r)); break;
        case 'market': scene((r) => drawMarket(this, ui, r)); break;
        case 'quest': scene((r) => drawQuest(this, ui, r)); break;
        case 'more': scene((r) => drawMore(this, ui, r)); break;
      }
      weatherFx(ctx, LW, this.LH, st.weather, this.t);
      if (fest) festivalDecor(this, ui, fest, rect);
      drawHud(this, ui);
      drawTabs(this, ui, TABS);
      // 弹层
      ui.enabled = true;
      for (let i = 0; i < this.popups.length; i++) {
        ui.enabled = i === this.popups.length - 1 && !this.story;
        drawPopup(this, ui, this.popups[i], i);
      }
      ui.enabled = true;
      if (this.story) drawStoryModal(this, ui, this.story);
    }
    // 轻提示
    this.toasts = this.toasts.filter((x) => x.until > this.t);
    this.toasts.forEach((tt, i) => {
      const w = Math.min(340, ui.measure(tt.text, 14, true) + 28);
      ui.rrect((LW - w) / 2, this.LH * 0.72 - i * 40, w, 32, 16, 'rgba(40,30,20,0.85)');
      ui.text(tt.text, LW / 2, this.LH * 0.72 - i * 40 + 16, { size: 14, color: '#fff', align: 'center', base: 'middle', bold: true, max: w - 16 });
    });
    ctx.restore();
    ui.end();
    // 背景乐
    if (s && this.scene === 'game') {
      const fest = currentFestival(this);
      const d = dateOf(s.state.day);
      this.plat.audio.bgm(fest && fest.active ? 'festival' : BGM_FOR_SEASON[d.season]);
    }
  }
}
void canChoose; void ((_: Choice) => 0);
