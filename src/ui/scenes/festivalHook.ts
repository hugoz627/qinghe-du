// 节庆在 UI 层的接入点（后续由节庆模块实现）。
import type { App } from '../app';
import type { Ui, Rect } from '../ui';

export interface FestivalNow { id: string; active: boolean }
export function currentFestival(_app: App): FestivalNow | null { return null; }
export function festivalDecor(_app: App, _ui: Ui, _f: FestivalNow, _rect: Rect): void { /* 稍后实现 */ }
