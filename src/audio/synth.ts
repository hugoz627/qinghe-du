// 程序合成的音效与背景乐：纯函数，输出单声道 Float32 采样。不依赖任何平台 API。
export const SAMPLE_RATE = 22050;

export type SfxId = 'tap' | 'coin' | 'harvest' | 'plant' | 'water' | 'build' | 'event' | 'good' | 'bad' | 'festival' | 'level' | 'page';
export type BgmId = 'spring' | 'summer' | 'autumn' | 'winter' | 'festival' | 'title';

const TAU = Math.PI * 2;
// 宫商角徵羽（五声音阶）相对主音的半音数
const PENTA = [0, 2, 4, 7, 9];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function rng32(seed: number): () => number {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Voice = 'pluck' | 'flute' | 'bell' | 'drum' | 'bass' | 'gong';

function addNote(buf: Float32Array, start: number, freq: number, dur: number, vol: number, voice: Voice, wrap = false): void {
  const n = Math.floor(dur * SAMPLE_RATE);
  const s0 = Math.floor(start * SAMPLE_RATE);
  const len = buf.length;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    switch (voice) {
      case 'pluck': {
        const env = Math.exp(-t * 5.5) * Math.min(1, t * 400);
        v = (Math.sin(TAU * freq * t) + 0.45 * Math.sin(TAU * freq * 2 * t) * Math.exp(-t * 9) + 0.2 * Math.sin(TAU * freq * 3 * t) * Math.exp(-t * 14)) * env;
        break;
      }
      case 'flute': {
        const att = Math.min(1, t / 0.08), rel = Math.min(1, (dur - t) / 0.12);
        const vib = 1 + 0.004 * Math.sin(TAU * 5.2 * t);
        phase += (TAU * freq * vib) / SAMPLE_RATE;
        v = (Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.05 * Math.sin(phase * 3)) * att * Math.max(0, rel);
        break;
      }
      case 'bell': {
        const env = Math.exp(-t * 3.2);
        v = (Math.sin(TAU * freq * t) + 0.5 * Math.sin(TAU * freq * 2.76 * t) * Math.exp(-t * 2) + 0.25 * Math.sin(TAU * freq * 5.4 * t) * Math.exp(-t * 5)) * env;
        break;
      }
      case 'bass': {
        const env = Math.exp(-t * 3) * Math.min(1, t * 200);
        v = (Math.sin(TAU * freq * t) + 0.3 * Math.sin(TAU * freq * 2 * t)) * env;
        break;
      }
      case 'gong': {
        const env = Math.exp(-t * 1.6);
        v = (Math.sin(TAU * freq * t) + 0.6 * Math.sin(TAU * freq * 1.52 * t + Math.sin(t * 9)) + 0.4 * Math.sin(TAU * freq * 2.3 * t)) * env;
        break;
      }
      case 'drum': {
        const env = Math.exp(-t * 14);
        const f = freq * (1 + 1.2 * Math.exp(-t * 30));
        phase += (TAU * f) / SAMPLE_RATE;
        v = (Math.sin(phase) * 0.9 + (((i * 1103515245 + 12345) >>> 8) % 1000 / 1000 - 0.5) * 0.35 * Math.exp(-t * 40)) * env;
        break;
      }
    }
    const idx = s0 + i;
    const k = wrap ? idx % len : idx;
    if (k < len) buf[k] += v * vol;
  }
}
function noise(buf: Float32Array, start: number, dur: number, vol: number, cutoff: number, seed: number): void {
  const r = rng32(seed);
  const s0 = Math.floor(start * SAMPLE_RATE), n = Math.floor(dur * SAMPLE_RATE);
  let lp = 0;
  const a = Math.min(1, (TAU * cutoff) / SAMPLE_RATE);
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    lp += a * ((r() * 2 - 1) - lp);
    const env = Math.exp(-(i / n) * 4);
    buf[s0 + i] += lp * env * vol;
  }
}
function finish(buf: Float32Array): Float32Array {
  let peak = 0.0001;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  const g = Math.min(1, 0.85 / peak);
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

export function renderSfx(id: SfxId): Float32Array {
  const dur: Record<SfxId, number> = { tap: 0.12, coin: 0.5, harvest: 0.6, plant: 0.3, water: 0.5, build: 0.6, event: 1.8, good: 0.7, bad: 0.7, festival: 1.4, level: 0.8, page: 0.1 };
  const buf = new Float32Array(Math.floor(dur[id] * SAMPLE_RATE));
  switch (id) {
    case 'tap': addNote(buf, 0, 880, 0.1, 0.5, 'pluck'); break;
    case 'page': noise(buf, 0, 0.08, 0.5, 2500, 7); break;
    case 'coin': addNote(buf, 0, midi(88), 0.4, 0.5, 'bell'); addNote(buf, 0.07, midi(93), 0.4, 0.5, 'bell'); break;
    case 'harvest': [72, 76, 79, 84].forEach((n, i) => addNote(buf, i * 0.08, midi(n), 0.3, 0.5, 'pluck')); break;
    case 'plant': addNote(buf, 0, 130, 0.25, 0.9, 'drum'); noise(buf, 0.02, 0.2, 0.3, 800, 3); break;
    case 'water': for (let i = 0; i < 5; i++) addNote(buf, i * 0.07, midi(84 + (i % 3) * 2), 0.12, 0.25, 'pluck'); noise(buf, 0, 0.45, 0.25, 1800, 5); break;
    case 'build': for (let i = 0; i < 3; i++) { addNote(buf, i * 0.17, 200, 0.12, 0.7, 'drum'); noise(buf, i * 0.17, 0.08, 0.4, 3000, 11 + i); } break;
    case 'event': addNote(buf, 0, 110, 1.7, 0.7, 'gong'); addNote(buf, 0.25, midi(69), 1.2, 0.3, 'bell'); break;
    case 'good': [67, 71, 74].forEach((n, i) => addNote(buf, i * 0.1, midi(n), 0.4, 0.5, 'pluck')); break;
    case 'bad': [67, 63, 58].forEach((n, i) => addNote(buf, i * 0.14, midi(n), 0.4, 0.5, 'bass')); break;
    case 'level': [62, 66, 69, 74, 78].forEach((n, i) => addNote(buf, i * 0.07, midi(n), 0.35, 0.45, 'pluck')); break;
    case 'festival': for (let i = 0; i < 4; i++) addNote(buf, i * 0.12, 90, 0.2, 0.8, 'drum'); addNote(buf, 0.5, midi(86), 0.9, 0.5, 'bell'); addNote(buf, 0.62, midi(91), 0.8, 0.4, 'bell'); noise(buf, 0.45, 0.6, 0.15, 4000, 21); break;
  }
  return finish(buf);
}

interface BgmSpec { tonic: number; bpm: number; bars: number; melody: Voice; density: number; bass: boolean; drums: boolean; bells: boolean; seed: number; octave: number }
const BGM: Record<BgmId, BgmSpec> = {
  title: { tonic: 62, bpm: 64, bars: 8, melody: 'flute', density: 0.55, bass: true, drums: false, bells: true, seed: 11, octave: 12 },
  spring: { tonic: 67, bpm: 84, bars: 8, melody: 'flute', density: 0.7, bass: true, drums: false, bells: false, seed: 21, octave: 12 },
  summer: { tonic: 69, bpm: 96, bars: 8, melody: 'pluck', density: 0.85, bass: true, drums: false, bells: false, seed: 33, octave: 12 },
  autumn: { tonic: 62, bpm: 72, bars: 8, melody: 'flute', density: 0.6, bass: true, drums: false, bells: true, seed: 45, octave: 12 },
  winter: { tonic: 64, bpm: 58, bars: 8, melody: 'bell', density: 0.4, bass: true, drums: false, bells: true, seed: 57, octave: 12 },
  festival: { tonic: 67, bpm: 128, bars: 8, melody: 'pluck', density: 0.95, bass: true, drums: true, bells: true, seed: 69, octave: 12 },
};

/** 循环背景乐（首尾相接，无缝）。约 20–30 秒。 */
export function renderBgm(id: BgmId): Float32Array {
  const sp = BGM[id];
  const beat = 60 / sp.bpm;
  const total = sp.bars * 4 * beat;
  const buf = new Float32Array(Math.floor(total * SAMPLE_RATE));
  const r = rng32(sp.seed);
  // 旋律：五声音阶上的随机游走，每小节首拍回到和弦音
  let deg = 2;
  const roots = [0, 0, 3, 4 % 5, 0, 2, 3, 0]; // 和弦根在音阶中的度数
  for (let bar = 0; bar < sp.bars; bar++) {
    const rootDeg = roots[bar % roots.length];
    for (let b = 0; b < 8; b++) { // 八分音符
      const t = (bar * 4 + b / 2) * beat;
      if (b === 0) deg = rootDeg + (r() < 0.5 ? 0 : 2);
      else if (r() < sp.density) deg += [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)];
      else continue;
      deg = Math.max(-2, Math.min(9, deg));
      const oct = Math.floor(deg / 5), idx = ((deg % 5) + 5) % 5;
      const note = sp.tonic + sp.octave + oct * 12 + PENTA[idx];
      const len = sp.melody === 'flute' ? beat * (b % 2 === 0 ? 1.4 : 0.9) : beat * 1.2;
      addNote(buf, t, midi(note), len, sp.melody === 'flute' ? 0.2 : 0.3, sp.melody, true);
    }
    if (sp.bass) {
      const bn = sp.tonic - 12 + PENTA[rootDeg % 5];
      addNote(buf, bar * 4 * beat, midi(bn), beat * 2, 0.35, 'bass', true);
      addNote(buf, (bar * 4 + 2) * beat, midi(bn + 7), beat * 1.6, 0.25, 'bass', true);
    }
    if (sp.bells && bar % 2 === 0) addNote(buf, bar * 4 * beat, midi(sp.tonic + 24 + PENTA[rootDeg % 5]), beat * 3, 0.12, 'bell', true);
    if (sp.drums) for (let k = 0; k < 4; k++) addNote(buf, (bar * 4 + k) * beat, k % 2 === 0 ? 85 : 120, 0.18, k % 2 === 0 ? 0.5 : 0.3, 'drum', true);
  }
  // 极简混响：延迟叠加，使其不那么干
  const d1 = Math.floor(0.19 * SAMPLE_RATE), d2 = Math.floor(0.31 * SAMPLE_RATE);
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] + 0.28 * buf[(i - d1 + buf.length) % buf.length] + 0.18 * buf[(i - d2 + buf.length) % buf.length];
  return finish(out);
}

/** 16-bit PCM WAV（供微信 InnerAudioContext 播放） */
export function toWav(samples: Float32Array, rate = SAMPLE_RATE): Uint8Array {
  const n = samples.length;
  const out = new Uint8Array(44 + n * 2);
  const dv = new DataView(out.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, samples[i])); dv.setInt16(44 + i * 2, Math.round(v * 32767), true); }
  return out;
}
