// 平台抽象：网页与微信小游戏各实现一份。核心逻辑和 UI 只依赖这里的接口。
import type { KV } from '../core/session';

export interface PointerEvt { type: 'down' | 'move' | 'up' | 'wheel'; x: number; y: number; dy?: number }
export interface ScreenInfo {
  width: number; height: number; dpr: number;
  safeTop: number; safeBottom: number;
}
export type SfxName = 'tap' | 'coin' | 'harvest' | 'plant' | 'water' | 'build' | 'event' | 'good' | 'bad' | 'festival' | 'level' | 'page';
export type BgmName = 'spring' | 'summer' | 'autumn' | 'winter' | 'festival' | 'title';

export interface AudioOut {
  /** 浏览器要求先有用户手势；第一次触摸时调用 */
  unlock(): void;
  sfx(name: SfxName): void;
  bgm(name: BgmName | null): void;
  setVolume(music: number, sfx: number): void;
}
export interface Clip {
  write(text: string): Promise<boolean>;
  read(): Promise<string | null>;
}
export interface Platform {
  kind: 'web' | 'wechat';
  ctx: CanvasRenderingContext2D;
  /** 画布像素尺寸变化时由平台调用 App.resize */
  screen(): ScreenInfo;
  now(): number;
  storage: KV;
  audio: AudioOut;
  clipboard: Clip;
  /** 网页：下载文本文件；微信：不支持则为 undefined */
  saveFile?(name: string, text: string): void;
  /** 网页：选文件读文本；微信：不支持 */
  pickFile?(): Promise<string | null>;
  /** 以文本框方式让玩家粘贴/编辑（网页 prompt）；微信：不支持则走剪贴板 */
  promptText?(title: string, initial: string): Promise<string | null>;
  onPointer(cb: (e: PointerEvt) => void): void;
  onVisibility(cb: (visible: boolean) => void): void;
  requestFrame(cb: (tMs: number) => void): void;
  /** 加载一张图片（人物插画）。网页：Image；微信：wx.createImage。 */
  loadImage(src: string): Promise<CanvasImageSource & { width: number; height: number }>;
  /** 振动/反馈等可选 */
  haptic?(): void;
}
