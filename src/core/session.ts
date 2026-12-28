import './modules';
import { checkChapter, enterChapter } from './chapters';
import { exportSave, importSave, slotKeyFor, SLOT_KEYS } from './save';
import { newGame } from './state';
import { catchUp, tickClock } from './tick';
import { trialAfterAction, trialMaintain, trialInstant } from './trial';
import type { GameState, Mode } from './types';

export interface KV { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void }

/** 一局游戏的运行时：持有状态、驱动时间、负责存取。UI 只和它打交道。 */
export class Session {
  state: GameState;
  private store: KV;
  private saveAcc = 0;
  version = 0; // 每次状态变化递增，UI 据此判断是否需要重新计算缓存
  constructor(state: GameState, store: KV) { this.state = state; this.store = store; }

  static create(mode: Mode, store: KV, nowMs: number, seed?: number): Session {
    const s = new Session(newGame(mode, seed ?? (nowMs ^ 0x2f6e2b1) | 0, nowMs), store);
    enterChapter(s.state);
    if (mode === 'trial') { trialMaintain(s.state); }
    s.save(nowMs);
    return s;
  }
  static load(mode: Mode, store: KV, nowMs: number): Session | null {
    const text = store.get(SLOT_KEYS[mode]);
    if (!text) return null;
    try {
      const st = importSave(text);
      if (st.mode !== mode) return null;
      const s = new Session(st, store);
      s.resume(nowMs);
      return s;
    } catch { return null; }
  }
  static hasSave(mode: Mode, store: KV): boolean { return !!store.get(SLOT_KEYS[mode]); }

  /** 返回前台/重新打开：折算离线收益（有上限） */
  resume(nowMs: number): number {
    const st = this.state;
    const elapsed = st.realTime > 0 ? Math.max(0, (nowMs - st.realTime) / 1000) : 0;
    // 体验模式不折算离线（想快进有倍速）
    const n = st.mode === 'formal' ? catchUp(st, elapsed) : 0;
    st.realTime = nowMs;
    this.touch();
    return n;
  }
  touch(): void {
    const st = this.state;
    if (st.mode === 'trial') trialAfterAction(st);
    checkChapter(st);
    this.version++;
  }
  update(dtSec: number, nowMs: number): number {
    const st = this.state;
    const speed = st.mode === 'trial' ? st.trial!.speed : st.flags['speed2'] ? 2 : 1;
    const n = tickClock(st, Math.min(dtSec, 1), speed);
    if (n > 0) { if (st.mode === 'trial') { trialMaintain(st); trialInstant(st); } this.version++; }
    this.saveAcc += dtSec;
    if (this.saveAcc >= 10) { this.saveAcc = 0; this.save(nowMs); }
    return n;
  }
  save(nowMs: number): void {
    this.state.realTime = nowMs;
    this.store.set(slotKeyFor(this.state), exportSave(this.state));
  }
  exportText(): string { return exportSave(this.state); }
  /** 导入：按存档自身模式落槽，返回新会话 */
  static importText(text: string, store: KV, nowMs: number): Session {
    const st = importSave(text);
    st.realTime = nowMs; // 导入不补离线
    const s = new Session(st, store);
    s.save(nowMs);
    return s;
  }
}
