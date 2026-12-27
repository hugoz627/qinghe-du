// 抠图共用库：浅灰纸底的扫描图 → 透明底 RGBA（见 cutout-people.mjs 的说明）
import sharp from 'sharp';

export async function cutout(file, { shadowFrom = 0.86 } = {}) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  // 纸底颜色：四周一圈像素的中位数
  const rim = [];
  for (let x = 0; x < W; x += 3) { rim.push(px(x), px((H - 1) * W + x)); }
  for (let y = 0; y < H; y += 3) { rim.push(px(y * W), px(y * W + W - 1)); }
  const med = (k) => { const v = rim.map((c) => c[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const bg0 = [med(0), med(1), med(2)];
  const dist = (i, b) => { const r = data[i * 3] - b[0], g = data[i * 3 + 1] - b[1], bl = data[i * 3 + 2] - b[2]; return Math.sqrt(r * r * 0.9 + g * g * 1.2 + bl * bl * 0.9); };
  // 第一遍：和全局底色接近、且与图边连通的像素
  const T1 = 20, mask = new Uint8Array(N);
  const stack = [];
  const push = (i) => { if (!mask[i] && dist(i, bg0) < T1) { mask[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  const flood = (T, ref) => {
    while (stack.length) {
      const i = stack.pop(), x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (!mask[j] && dist(j, ref(j)) < T) { mask[j] = 1; stack.push(j); }
      }
    }
  };
  flood(T1, () => bg0);
  // 局部底色场：把已确定的背景像素按 32×32 分块求平均，再双线性插值；纸底有明暗渐变时更准
  const BS = 32, BW = Math.ceil(W / BS), BH = Math.ceil(H / BS), bsum = new Float64Array(BW * BH * 3), bcnt = new Float64Array(BW * BH);
  for (let i = 0; i < N; i++) if (mask[i]) { const b = ((i / W | 0) / BS | 0) * BW + ((i % W) / BS | 0); bcnt[b]++; for (let k = 0; k < 3; k++) bsum[b * 3 + k] += data[i * 3 + k]; }
  const bavg = (bx, by) => { bx = Math.max(0, Math.min(BW - 1, bx)); by = Math.max(0, Math.min(BH - 1, by)); const b = by * BW + bx; return bcnt[b] > 20 ? [bsum[b * 3] / bcnt[b], bsum[b * 3 + 1] / bcnt[b], bsum[b * 3 + 2] / bcnt[b]] : null; };
  const bgAt = (i) => {
    const fx = (i % W) / BS - 0.5, fy = (i / W | 0) / BS - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    let r = 0, g = 0, bl = 0, w = 0;
    for (const [dx, dy, ww] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) { const c = bavg(x0 + dx, y0 + dy); if (c && ww > 0) { r += c[0] * ww; g += c[1] * ww; bl += c[2] * ww; w += ww; } }
    return w > 0.01 ? [r / w, g / w, bl / w] : bg0;
  };
  // 第二遍：用局部底色，把洪水再向内推一点（阈值稍宽，处理渐变）
  for (let i = 0; i < N; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !mask[ny * W + nx]) stack.push(i); } }
  flood(24, bgAt);
  // 脚底淡影：底部 14% 里，低饱和的灰、比底色暗但不太暗，且与背景连通
  const shadowZone = (i) => (i / W | 0) > H * shadowFrom;
  const isShadow = (i) => { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2], l = (r + g + b) / 3, bl = (bg0[0] + bg0[1] + bg0[2]) / 3; return Math.max(r, g, b) - Math.min(r, g, b) < 30 && l < bl + 4 && l > bl - 80; };
  for (let i = 0; i < N; i++) if (mask[i]) stack.push(i);
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx; if (!mask[j] && shadowZone(j) && isShadow(j)) { mask[j] = 1; stack.push(j); }
    }
  }
  // 洞：不与图边连通、但几乎就是纸底色的整块（发丝之间、锄柄与臂之间）。块要够大、颜色要几乎相同，才算背景。
  const seen = new Uint8Array(N), HOLE_T = 7, HOLE_MIN = 90;
  for (let s = 0; s < N; s++) {
    if (mask[s] || seen[s] || dist(s, bgAt(s)) >= HOLE_T) continue;
    const comp = [s]; seen[s] = 1; let h = 0, sum = 0;
    while (h < comp.length) {
      const i = comp[h++], x = i % W, y = (i / W) | 0; sum += dist(i, bgAt(i));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!mask[j] && !seen[j] && dist(j, bgAt(j)) < HOLE_T) { seen[j] = 1; comp.push(j); } }
    }
    if (comp.length >= HOLE_MIN && sum / comp.length < 4.5) for (const i of comp) mask[i] = 1;
  }
  // 残留的孤立小碎点（纸纹被误判成前景）：前景里面积很小的连通块去掉
  const fg = new Uint8Array(N), lab = new Int32Array(N); let nl = 0;
  for (let s = 0; s < N; s++) {
    if (mask[s] || lab[s]) continue; nl++; const comp = [s]; lab[s] = nl; let h = 0;
    while (h < comp.length) { const i = comp[h++], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!mask[j] && !lab[j]) { lab[j] = nl; comp.push(j); } } }
    let cy = 0, sat = 0; for (const i of comp) { cy += (i / W) | 0; sat += Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) - Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]); }
    cy /= comp.length; sat /= comp.length;
    const shadowBlob = cy > H * shadowFrom && comp.length < 6000 && sat < 38;   // 脚下残留的灰色淡影碎块
    if (comp.length > 220 && !shadowBlob) for (const i of comp) fg[i] = 1; else for (const i of comp) mask[i] = 1;
  }
  // 去纸色毛边：贴着背景的前景像素如果颜色还很像纸，就剥掉（两轮）
  for (let pass = 0; pass < 2; pass++) {
    const drop = [];
    for (let i = 0; i < N; i++) {
      if (!fg[i]) continue; const x = i % W, y = (i / W) | 0; let edge = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || !fg[ny * W + nx]) edge = true; }
      if (edge && dist(i, bgAt(i)) < 38) drop.push(i);
    }
    for (const i of drop) fg[i] = 0;
  }
  // 边缘：前景 alpha 先腐蚀 1px 去灰边，再柔化
  const a0 = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!fg[i]) continue; const x = i % W, y = (i / W) | 0; let edge = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || !fg[ny * W + nx]) edge = true; }
    a0[i] = edge ? 0 : 255;
  }
  const soft = await sharp(Buffer.from(a0), { raw: { width: W, height: H, channels: 1 } }).blur(0.9).raw().toBuffer({ resolveWithObject: true });
  const aSoft = { length: N }; const SC = soft.info.channels; for (let i = 0; i < N; i++) aSoft[i] = soft.data[i * SC];
  const rgba = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const a = fg[i] ? Math.min(255, aSoft[i] * 1.35) : 0;
    const b = bgAt(i);
    for (let k = 0; k < 3; k++) {
      let c = data[i * 3 + k];
      if (a > 0 && a < 255) { const al = a / 255; c = Math.max(0, Math.min(255, (c - (1 - al) * b[k]) / Math.max(al, 0.35))); }  // 去灰边：把混进来的纸底色减掉
      rgba[i * 4 + k] = c;
    }
    rgba[i * 4 + 3] = a;
  }
  return { rgba, W, H };
}

export function bbox(rgba, W, H, thr = 24) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rgba[(y * W + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
