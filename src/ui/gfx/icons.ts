// 图标：同一套画风（深褐描边 + 渐变 + 高光）。药丸里的小图标与底栏/导航图标共用。
import { INK, Pen, tone } from './pen';
import { GOLD, RED, STONE, WOOD } from './palette';

type Ctx = CanvasRenderingContext2D;
/** (x,y) 为左上角，s 为边长；内部按 20×20 设计 */
export function drawIcon(c: Ctx, kind: string, x: number, y: number, s = 14): void {
  const p = new Pen(c), k = s / 20;
  p.at(x, y, k, () => {
    const L = 1.7 / Math.max(0.7, k) * (k < 0.8 ? 0.85 : 1);   // 小尺寸时描边按屏幕像素补偿
    switch (kind) {
      case 'coin': p.circle(10, 10, 8.4, p.radial(7, 7, 12, '#fff0a8', GOLD.mid, GOLD.lo), INK, L); p.rect(7.4, 7.4, 5.2, 5.2, 1, '#8a6226', INK, L * 0.7); p.circle(10, 10, 6, undefined, 'rgba(255,255,255,0.5)', 1); break;
      case 'wood': p.rect(2, 4, 15, 6, 3, p.vgrad(4, 6, WOOD.hi, WOOD.lo), INK, L); p.rect(4, 10, 15, 6, 3, p.vgrad(10, 6, WOOD.hi, WOOD.lo), INK, L); p.oval(17, 7, 2.2, 3, '#ecc890', INK, L * 0.7); p.oval(18, 13, 2.2, 3, '#ecc890', INK, L * 0.7); break;
      case 'stone': p.path('M2 16 L4 8 L9 4 L14 6 L18 16 Z', p.vgrad(4, 12, STONE.hi, STONE.lo), INK, L); p.seg(6, 9, 11, 7, 'rgba(255,255,255,0.7)', 1.6); p.path('M10 16 L13 11 L18 16', undefined, 'rgba(70,48,42,0.5)', 1.2); break;
      case 'heart': p.path('M10 17.5 C0 11 2 3 7 3.6 C8.8 3.8 9.8 5 10 6 C10.2 5 11.2 3.8 13 3.6 C18 3 20 11 10 17.5 Z', p.vgrad(3, 15, '#ff8a70', RED.mid, RED.lo), INK, L); p.oval(6.4, 7, 1.8, 1.2, 'rgba(255,255,255,0.7)', undefined, 0, -0.5); break;
      case 'people': p.circle(10, 6.4, 3.8, p.vgrad(2, 8, '#f6d8b8', '#d8aa82'), INK, L); p.path('M3 18 Q3 11 10 11 Q17 11 17 18 Z', p.vgrad(11, 7, '#8fb0c8', '#58789a'), INK, L); break;
      case 'food': p.path('M2.4 10 H17.6 Q17 17.6 10 17.6 Q3 17.6 2.4 10 Z', p.vgrad(10, 8, '#d9a068', '#9a5a30'), INK, L); p.path('M4 10 Q5 3 10 3 Q15 3 16 10 Z', p.vgrad(3, 7, '#ffffff', '#ece0c0'), INK, L); for (const [a, b] of [[8, 6], [11, 5.4], [12.6, 8]] as const) p.seg(a, b, a + 1.4, b + 0.6, '#c8b078', 1); break;
      case 'fame': p.seg(5, 3, 5, 18, INK, 3.6); p.seg(5, 3, 5, 18, WOOD.mid, 1.6); p.path('M5 3 L16 5.6 L5 9.6 Z', p.vgrad(3, 7, '#ff8a70', RED.lo), INK, L); break;
      case 'book': p.rect(3.4, 2.6, 13, 15, 1.6, p.vgrad(3, 15, '#7a98b8', '#46688a'), INK, L); p.rect(5.4, 4.4, 9.4, 11.4, 0.8, '#f3e8c8'); p.seg(7, 8, 13, 8, '#8a7a5a', 1); p.seg(7, 11, 13, 11, '#8a7a5a', 1); break;
      case 'fert': p.path('M4 17 Q2 9 10 9 Q18 9 16 17 Z', p.vgrad(9, 8, '#a07a52', '#6a4628'), INK, L); p.path('M10 9 Q9 3 13 2 Q13 7 10 9', '#8fd05a', INK, L * 0.7); break;
      case 'sun': p.circle(10, 10, 4.8, p.radial(9, 9, 7, '#fff4a0', '#f6c040', '#e8982a'), INK, L); for (let i = 0; i < 8; i++) { const a = i * 0.785; p.seg(10 + Math.cos(a) * 7, 10 + Math.sin(a) * 7, 10 + Math.cos(a) * 9.4, 10 + Math.sin(a) * 9.4, '#e8a838', 1.9); } break;
      case 'cloud': p.path('M4 15 Q1 15 1.6 11.6 Q2.4 8.6 5.4 9 Q6 4.6 10.4 4.8 Q14 5 14.6 8.6 Q18.6 8.4 18.4 12.4 Q18.2 15 15.4 15 Z', p.vgrad(4, 11, '#ffffff', '#b8c6d4'), INK, L); break;
      case 'rain': p.path('M4 11 Q1 11 1.6 8 Q2.4 5.4 5.4 5.8 Q6 2 10 2.2 Q13.4 2.4 14 5.6 Q18 5.6 17.8 9 Q17.6 11 15.2 11 Z', p.vgrad(2, 9, '#d8e2ec', '#8a9cb0'), INK, L); for (const x of [5, 9.4, 13.8]) p.seg(x, 13.4, x - 1.4, 18, '#4f9ad0', 2); break;
      case 'snow': for (let i = 0; i < 3; i++) { const a = i * 1.047; p.seg(10 + Math.cos(a) * 8.4, 10 + Math.sin(a) * 8.4, 10 - Math.cos(a) * 8.4, 10 - Math.sin(a) * 8.4, INK, 3.2); p.seg(10 + Math.cos(a) * 8.4, 10 + Math.sin(a) * 8.4, 10 - Math.cos(a) * 8.4, 10 - Math.sin(a) * 8.4, '#cfe6f6', 1.4); } break;
      case 'drought': p.circle(10, 9, 5.6, p.radial(9, 8, 8, '#ffd070', '#e8742a', '#c84a1a'), INK, L); p.path('M2 17 q3 -2 6 0 t6 0 t4 0', undefined, '#c84a1a', 1.8); break;
      default: p.circle(10, 10, 5, tone('#9a8a74', 0.2), INK, L);
    }
  });
}

/** 底栏/侧栏图标：(cx,cy) 为中心，s 为边长；on 为当前页。 */
export function drawTabIcon(c: Ctx, id: string, cx: number, cy: number, s: number, on: boolean): void {
  const p = new Pen(c), k = s / 26;
  const body = on ? ['#fff2c8', '#f0cf84'] : ['#fff3d6', '#e0c590'], lineC = INK;
  p.at(cx, cy, k, () => {
    switch (id) {
      case 'farm': // 田垄 + 嫩芽
        p.rect(-12, 2, 24, 9, 3, p.vgrad(2, 9, '#b98b58', '#7a5230'), lineC, 2); p.seg(-9, 6, 9, 6, 'rgba(255,230,180,0.55)', 1.6);
        p.seg(0, 3, 0, -8, lineC, 4.4); p.seg(0, 3, 0, -8, '#5aa045', 2); p.path('M0 -4 Q-9 -6 -9 -12 Q-1 -11 0 -4 Z', p.vgrad(-12, 8, '#b8e86e', '#4f9f45'), lineC, 1.8); p.path('M0 -7 Q9 -9 10 -15 Q1 -14 0 -7 Z', p.vgrad(-15, 8, '#c8f090', '#4f9f45'), lineC, 1.8); break;
      case 'town': // 小屋
        p.rect(-9, -2, 18, 13, 1.4, p.vgrad(-2, 13, body[0], body[1]), lineC, 2); p.path('M-13 -1 L0 -12 L13 -1 Z', p.vgrad(-12, 11, '#6ab0b8', '#2f6e80'), lineC, 2); p.rect(-2.6, 3, 5.2, 8, 1.4, WOOD.mid, lineC, 1.6); p.rect(4, 1.6, 3.4, 3.4, 0.6, '#6f8798', lineC, 1.2); break;
      case 'people': // 两个人
        p.circle(-4.6, -6, 4.2, p.vgrad(-10, 8, '#f6d8b8', '#d8aa82'), lineC, 1.8); p.path('M-12 11 Q-12 1 -4.6 1 Q2 1 3 11 Z', p.vgrad(1, 10, '#e8a0a8', '#b86478'), lineC, 1.8);
        p.circle(6, -3, 3.6, p.vgrad(-7, 7, '#f6d8b8', '#d8aa82'), lineC, 1.8); p.path('M-0.5 11 Q-0.5 3 6 3 Q12.4 3 12.4 11 Z', p.vgrad(3, 8, '#8fb0c8', '#58789a'), lineC, 1.8); break;
      case 'market': // 带遮阳篷的摊
        for (let i = 0; i < 4; i++) p.path(`M${-12 + i * 6} -9 H${-6 + i * 6} V-2 Q${-9 + i * 6} 1 ${-12 + i * 6} -2 Z`, i % 2 ? '#fff6e0' : RED.mid, lineC, 1.6);
        p.rect(-10, -2, 2.6, 13, 0.8, WOOD.mid, lineC, 1.4); p.rect(7.4, -2, 2.6, 13, 0.8, WOOD.mid, lineC, 1.4); p.rect(-11, 5, 22, 3.6, 1, p.vgrad(5, 4, WOOD.hi, WOOD.mid), lineC, 1.6); p.circle(-4, 3, 2.4, '#f2994a', lineC, 1); p.circle(2, 3, 2.4, '#8fd05a', lineC, 1); break;
      case 'quest': // 卷轴
        p.rect(-7, -9, 14, 18, 2, p.vgrad(-9, 18, '#fff6dc', '#e6d4a4'), lineC, 2); for (let i = 0; i < 3; i++) p.seg(-4, -4 + i * 4.6, 4, -4 + i * 4.6, '#8a7a5a', 1.6);
        p.rect(-10, -11, 20, 4, 2, p.vgrad(-11, 4, WOOD.hi, WOOD.lo), lineC, 1.8); p.rect(-10, 7, 20, 4, 2, p.vgrad(7, 4, WOOD.hi, WOOD.lo), lineC, 1.8); break;
      default: // 更多：灯笼
        p.seg(0, -13, 0, -9, lineC, 2); p.oval(0, 0, 8, 9.4, p.radial(-1, -2, 11, '#ffe9a0', '#e8553a', '#a82c20'), lineC, 2); p.seg(-4.4, -8, 4.4, -8, GOLD.mid, 2.4); p.seg(-4.4, 8, 4.4, 8, GOLD.mid, 2.4); p.seg(0, 9.6, 0, 14, RED.hi, 1.8); p.path('M-3 -7 Q-5 0 -3 7 M3 -7 Q5 0 3 7', undefined, 'rgba(255,255,255,0.4)', 1.2);
    }
  });
}

/** 货物图标：作物用成熟的样子，加工品各画一个。 */
export function goodIcon(c: Ctx, id: string, x: number, y: number, s: number, cropSprite?: () => void): void {
  const p = new Pen(c), k = s / 20;
  if (cropSprite && ['su', 'cai', 'dou', 'dao', 'mai', 'luo', 'gua', 'ma', 'cha', 'ai'].includes(id)) { cropSprite(); return; }
  p.at(x, y, k, () => {
    switch (id) {
      case 'flour': p.path('M4 18 Q1 9 6 5 L14 5 Q19 9 16 18 Z', p.vgrad(5, 13, '#fffaf0', '#dccb9c'), INK, 1.8); p.seg(6, 6, 14, 6, '#b0905a', 1.8); p.text('面', 10, 12.4, 6.6, '#8a6a3a', undefined, 0, 'center', 900); break;
      case 'wine': p.path('M5 18 Q1 10 6 6 L14 6 Q19 10 15 18 Z', p.hgrad(1, 18, '#d9a068', '#b97a44', '#8a5230'), INK, 1.8); p.rect(5.6, 2.4, 8.8, 4.4, 1.6, RED.mid, INK, 1.5); break;
      case 'cloth': p.rect(3, 5, 14, 11, 2, p.vgrad(5, 11, '#7aa0d0', '#46688a'), INK, 1.8); p.oval(3, 10.5, 2.4, 5.5, '#f0e4c8', INK, 1.5); p.seg(7, 8, 15, 8, 'rgba(255,255,255,0.5)', 1.2); break;
      case 'teacake': p.oval(10, 11, 8, 6.4, p.vgrad(5, 12, '#a8905a', '#6e5a30'), INK, 1.8); p.oval(10, 10, 5.4, 4, undefined, 'rgba(230,210,150,0.8)', 1.2); p.circle(10, 10, 1.2, '#d8c288'); break;
      case 'herb': p.rect(4, 6, 12, 11, 2, p.vgrad(6, 11, '#fff6dc', '#d9c690'), INK, 1.8); p.seg(4, 11, 16, 11, '#c8402e', 1.6); p.path('M10 6 q-4 -4 -6 -3 M10 6 q4 -4 6 -3', undefined, '#4f9f45', 1.8); break;
      case 'fert': drawIcon(c, 'fert', x, y, s); break;
      case 'wood': case 'stone': drawIcon(c, id, x, y, s); break;
      default: p.circle(10, 10, 6, p.vgrad(4, 12, '#f6e6b0', '#d8b860'), INK, 1.8);
    }
  });
}
