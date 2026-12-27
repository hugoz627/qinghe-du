import { CHAPTERS } from '../core/data/chapters';
import { canChoose } from '../core/effects';
import { finishIntro, resolveFinale, resolveOpening } from '../core/chapters';
import { resolveEvent, storyOf } from '../core/events';
import type { Choice, StoryDef } from '../core/story';
import { Session } from '../core/session';
import type { Mode } from '../core/types';
import type { Platform, SfxName } from '../platform/types';
import { C, Ui } from './ui';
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
import { drawBackdrop, skyGradient, weatherFx } from './art';

export const LW = 390;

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
  scale = 1; offX = 0; offY = 0; LH = 800; cssW = 390; cssH = 800; dpr = 1;
  safeTop = 0; safeBottom = 0;
  t = 0;
  lastFrame = 0;
  visible = true;
  // 各界面的临时状态
  sel = { plot: -1, tile: -1, farmAll: false, marketTab: 0, questTab: 0, resident: '' as string };
  titleMsg = '';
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
    const colW = Math.min(s.width, s.height * 0.62);
    this.scale = Math.min(colW / LW, s.height / 640);
    const w = LW * this.scale;
    this.offX = Math.floor((s.width - w) / 2);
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
    if (!s) s = Session.create(mode, this.plat.storage, now);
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

  frame(tMs: number): void {
    const dt = this.lastFrame ? Math.min(0.25, (tMs - this.lastFrame) / 1000) : 0;
    this.lastFrame = tMs;
    this.t += dt;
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
      const top = this.safeTop + 62 + (fest ? 26 : 0), bottom = this.LH - this.safeBottom - 62;
      const rect = { x: 0, y: top, w: LW, h: bottom - top };
      switch (this.tab) {
        case 'farm': drawFarm(this, ui, rect); break;
        case 'town': drawTown(this, ui, rect); break;
        case 'people': drawPeople(this, ui, rect); break;
        case 'market': drawMarket(this, ui, rect); break;
        case 'quest': drawQuest(this, ui, rect); break;
        case 'more': drawMore(this, ui, rect); break;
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
