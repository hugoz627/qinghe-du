// 场景插画抠图：浅底/纸底上的建筑、树木、小品 → 透明底 RGBA。
// mode 'bld'（建筑）：先从图边洪水填充纸底（墙面是白灰色，不能整图按颜色抠，否则白墙会被抠穿），
//   再只在紧贴外轮廓的一圈里按"离纸底有多远"做柔边，去掉茅草、篱笆、屋檐边上的纸色毛边；被墨线围住、几乎等于纸底的大块（门洞缝隙）也算背景。
// mode 'prop'（树、竹、草垛、井）：整图按颜色柔性抠（纸色→透明，叶片→不透明），叶缝、竹叶缝里的纸色一并去掉；
//   再丢掉面积很小的孤立碎点（纸纹）。
// 两种都按纸底色反推去白边/灰边。
import sharp from 'sharp';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function cutoutScenery(file, mode, { lo = 10, hi = 34, band = 4, minArea = 60, floodT = 18 } = {}) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const rim = [];
  for (let x = 0; x < W; x += 3) { rim.push(3 * x, 3 * ((H - 1) * W + x)); }
  for (let y = 0; y < H; y += 3) { rim.push(3 * (y * W), 3 * (y * W + W - 1)); }
  const med = (k) => { const v = rim.map((o) => data[o + k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const bg0 = [med(0), med(1), med(2)];
  const dist = (i, b) => { const r = data[i * 3] - b[0], g = data[i * 3 + 1] - b[1], bl = data[i * 3 + 2] - b[2]; return Math.sqrt(r * r * 0.9 + g * g * 1.2 + bl * bl * 0.9); };
  const mask = new Uint8Array(N), stack = [];
  const flood = (T, ref) => {
    while (stack.length) {
      const i = stack.pop(), x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (!mask[j] && dist(j, ref(j)) < T) { mask[j] = 1; stack.push(j); }
      }
    }
  };
  const seed = (T, ref) => { for (let x = 0; x < W; x++) for (const i of [x, (H - 1) * W + x]) if (!mask[i] && dist(i, ref(i)) < T) { mask[i] = 1; stack.push(i); } for (let y = 0; y < H; y++) for (const i of [y * W, y * W + W - 1]) if (!mask[i] && dist(i, ref(i)) < T) { mask[i] = 1; stack.push(i); } };
  seed(floodT, () => bg0); flood(floodT, () => bg0);
  // 局部纸底色场：32×32 分块平均 + 双线性
  const BS = 32, BW = Math.ceil(W / BS), BH = Math.ceil(H / BS), bsum = new Float64Array(BW * BH * 3), bcnt = new Float64Array(BW * BH);
  for (let i = 0; i < N; i++) if (mask[i]) { const b = ((i / W | 0) / BS | 0) * BW + ((i % W) / BS | 0); bcnt[b]++; for (let k = 0; k < 3; k++) bsum[b * 3 + k] += data[i * 3 + k]; }
  const bavg = (bx, by) => { bx = Math.max(0, Math.min(BW - 1, bx)); by = Math.max(0, Math.min(BH - 1, by)); const b = by * BW + bx; return bcnt[b] > 20 ? [bsum[b * 3] / bcnt[b], bsum[b * 3 + 1] / bcnt[b], bsum[b * 3 + 2] / bcnt[b]] : null; };
  const bgAt = (i) => {
    const fx = (i % W) / BS - 0.5, fy = (i / W | 0) / BS - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    let r = 0, g = 0, bl = 0, w = 0;
    for (const [dx, dy, ww] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) { const c = bavg(x0 + dx, y0 + dy); if (c && ww > 0) { r += c[0] * ww; g += c[1] * ww; bl += c[2] * ww; w += ww; } }
    return w > 0.01 ? [r / w, g / w, bl / w] : bg0;
  };
  // 用局部底色再推一遍
  for (let i = 0; i < N; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !mask[ny * W + nx]) { stack.push(i); break; } } }
  flood(floodT + 6, bgAt);
  const bgc = new Float32Array(N * 3), d = new Float32Array(N);
  for (let i = 0; i < N; i++) { const b = bgAt(i); bgc[i * 3] = b[0]; bgc[i * 3 + 1] = b[1]; bgc[i * 3 + 2] = b[2]; d[i] = dist(i, b); }
  let alpha = new Float32Array(N);
  if (mode === 'prop') {
    for (let i = 0; i < N; i++) alpha[i] = mask[i] ? 0 : ss(lo, hi, d[i]);
  } else {
    // 注意：不做"整块像纸的洞"判断——白灰墙面本来就近乎纸色，会被抠穿。
    // 紧贴轮廓的一圈：按颜色距离做柔边
    const dd = new Int16Array(N).fill(-1), q = [];
    for (let i = 0; i < N; i++) if (mask[i]) { dd[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h]; if (dd[i] >= band) continue; const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (dd[j] < 0) { dd[j] = dd[i] + 1; q.push(j); } } }
    for (let i = 0; i < N; i++) alpha[i] = mask[i] ? 0 : dd[i] >= 0 ? Math.min(1, ss(lo, hi, d[i]) + (dd[i] > 2 ? 0.0 : 0)) : 1;
  }
  // 图边 10px 内一律不要（纸边的暗角、扫描边会被误当成前景）
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 10 || y < 10 || x >= W - 10 || y >= H - 10) alpha[y * W + x] = 0;
  // 孤立碎点
  const lab = new Int32Array(N); let nl = 0;
  for (let s = 0; s < N; s++) {
    if (alpha[s] <= 0.35 || lab[s]) continue; nl++; const comp = [s]; lab[s] = nl; let h = 0;
    while (h < comp.length) { const i = comp[h++], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (alpha[j] > 0.35 && !lab[j]) { lab[j] = nl; comp.push(j); } } }
    let bx0 = W, bx1 = 0, by0 = H, by1 = 0; for (const i of comp) { const x = i % W, y = (i / W) | 0; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    const thin = Math.min(bx1 - bx0, by1 - by0) < 5 && comp.length < 900;   // 细长的碎线（纸纹、邻格的残边）
    if (comp.length < minArea || thin) for (const i of comp) alpha[i] = 0;
  }
  // 半透明的零星碎点（纸纹被柔性抠出来的一点点 alpha）：连通块太小的一律去掉，免得撑大外框
  const lab2 = new Int32Array(N); let n2 = 0;
  for (let s0 = 0; s0 < N; s0++) {
    if (alpha[s0] <= 0.06 || lab2[s0]) continue; n2++; const comp = [s0]; lab2[s0] = n2; let h = 0;
    while (h < comp.length) { const i = comp[h++], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (alpha[j] > 0.06 && !lab2[j]) { lab2[j] = n2; comp.push(j); } } }
    if (comp.length < Math.max(minArea, 80)) for (const i of comp) alpha[i] = 0;
  }
  const rgba = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const a = alpha[i];
    for (let k = 0; k < 3; k++) {
      let c = data[i * 3 + k];
      if (a > 0 && a < 1) c = Math.max(0, Math.min(255, (c - (1 - a) * bgc[i * 3 + k]) / Math.max(a, 0.3)));
      rgba[i * 4 + k] = c;
    }
    rgba[i * 4 + 3] = Math.round(a * 255);
  }
  return { rgba, W, H };
}

/** 把透明底的横排图切成 n 列：取 n-1 个最宽的"整列透明"空隙作分界 */
export function splitColumns(rgba, W, H, n) {
  for (const m of [14, 40, 90, 160]) { try { return splitColumns1(rgba, W, H, n, m); } catch (e) { if (m === 160) throw e; } }
}
function splitColumns1(rgba, W, H, n, minOcc) {
  const occ = new Uint32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rgba[(y * W + x) * 4 + 3] > 40) occ[x]++;
  const gaps = []; let x = 0;
  while (x < W && occ[x] < minOcc) x++;
  for (; x < W; x++) { if (occ[x] >= minOcc) continue; let e = x; while (e < W && occ[e] < minOcc) e++; if (e < W) gaps.push({ at: x, w: e - x }); x = e; }
  gaps.sort((a, b) => b.w - a.w);
  const cuts = gaps.slice(0, n - 1).map((g) => g.at + (g.w >> 1)).sort((a, b) => a - b);
  if (cuts.length !== n - 1) throw new Error(`只找到 ${cuts.length + 1} 个物体，应为 ${n}`);
  const bounds = [0, ...cuts, W];
  return bounds.slice(0, -1).map((b, i) => [b, bounds[i + 1]]);
}
export function bboxOf(rgba, W, H, c0 = 0, c1 = W, thr = 40) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = c0; x < c1; x++) if (rgba[(y * W + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
