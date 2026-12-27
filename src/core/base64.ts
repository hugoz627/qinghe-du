// 自带的 UTF-8 + Base64，不依赖 btoa/atob/Buffer（小程序环境不一定有）。
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function utf8Encode(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
export function utf8Decode(b: number[]): string {
  let s = '';
  for (let i = 0; i < b.length;) {
    const c = b[i++];
    let cp: number;
    if (c < 0x80) cp = c;
    else if (c < 0xe0) cp = ((c & 31) << 6) | (b[i++] & 63);
    else if (c < 0xf0) { cp = ((c & 15) << 12) | ((b[i] & 63) << 6) | (b[i + 1] & 63); i += 2; }
    else { cp = ((c & 7) << 18) | ((b[i] & 63) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63); i += 3; }
    if (cp >= 0x10000) { cp -= 0x10000; s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023)); }
    else s += String.fromCharCode(cp);
  }
  return s;
}
export function toBase64(text: string): string {
  const b = utf8Encode(text);
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += CH[(n >> 18) & 63] + CH[(n >> 12) & 63] + (i + 1 < b.length ? CH[(n >> 6) & 63] : '=') + (i + 2 < b.length ? CH[n & 63] : '=');
  }
  return out;
}
export function fromBase64(s: string): string {
  const clean = s.replace(/[\s]/g, '');
  const b: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = CH.indexOf(clean[i]), c = CH.indexOf(clean[i + 1]);
    const d = clean[i + 2] === '=' ? -1 : CH.indexOf(clean[i + 2]);
    const e = clean[i + 3] === '=' || clean[i + 3] === undefined ? -1 : CH.indexOf(clean[i + 3]);
    if (a < 0 || c < 0 || (d < 0 && clean[i + 2] !== '=') || (e < 0 && clean[i + 3] !== '=' && clean[i + 3] !== undefined)) throw new Error('存档文本不是合法的 Base64');
    const n = (a << 18) | (c << 12) | ((d < 0 ? 0 : d) << 6) | (e < 0 ? 0 : e);
    b.push((n >> 16) & 255);
    if (d >= 0) b.push((n >> 8) & 255);
    if (e >= 0) b.push(n & 255);
  }
  return utf8Decode(b);
}
