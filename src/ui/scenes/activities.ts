import type { App } from '../app';
import { C, type Ui } from '../ui';

export function drawActivities(_app: App, ui: Ui, r: { x: number; y: number; w: number; h: number }): void {
  ui.para('这里会出现节庆与限时活动。', r.x + 14, r.y + 14, r.w - 28, { size: 13, color: C.ink3 });
}
