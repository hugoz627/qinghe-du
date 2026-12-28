import { SAVE_MAGIC } from './brand';
import { fromBase64, toBase64 } from './base64';
import { STATE_VERSION, FARM_PLOTS, TOWN_TILES } from './state';
import type { GameState, Mode } from './types';

export const SLOT_KEYS: Record<Mode, string> = { formal: 'qinghe:save:formal', trial: 'qinghe:save:trial' };

export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

interface Envelope { magic: string; version: number; mode: Mode; checksum: string; payload: string }

/** 存档 → 文本。网页/微信共用同一份，平台层只管读写字符串。 */
export function exportSave(st: GameState): string {
  const payload = JSON.stringify(st);
  const env: Envelope = { magic: SAVE_MAGIC, version: st.version, mode: st.mode, checksum: checksum(payload), payload };
  return SAVE_MAGIC + ':' + toBase64(JSON.stringify(env));
}

export class SaveError extends Error {}

export function importSave(text: string): GameState {
  const t = text.trim();
  if (!t.startsWith(SAVE_MAGIC + ':')) throw new SaveError('这不是青禾渡的存档文本');
  let env: Envelope;
  try { env = JSON.parse(fromBase64(t.slice(SAVE_MAGIC.length + 1))); } catch { throw new SaveError('存档文本已损坏'); }
  if (env.magic !== SAVE_MAGIC || typeof env.payload !== 'string') throw new SaveError('存档格式不对');
  if (checksum(env.payload) !== env.checksum) throw new SaveError('存档校验失败，文件可能被改动或截断');
  let st: GameState;
  try { st = JSON.parse(env.payload); } catch { throw new SaveError('存档内容无法解析'); }
  return migrate(validate(st, env.mode));
}

export function validate(st: GameState, envMode?: Mode): GameState {
  if (!st || typeof st !== 'object') throw new SaveError('存档内容为空');
  if (st.mode !== 'formal' && st.mode !== 'trial') throw new SaveError('存档缺少模式标记');
  if (envMode && envMode !== st.mode) throw new SaveError('存档模式标记不一致');
  if (st.mode === 'formal' && st.trial) throw new SaveError('正式存档里不应有体验数据');
  if (st.mode === 'trial' && !st.trial) throw new SaveError('体验存档缺少体验数据');
  if (!Array.isArray(st.plots) || st.plots.length !== FARM_PLOTS) throw new SaveError('田地数据不对');
  if (!Array.isArray(st.buildings) || st.buildings.length !== TOWN_TILES) throw new SaveError('建筑数据不对');
  if (typeof st.day !== 'number' || typeof st.coin !== 'number') throw new SaveError('存档数值不对');
  return st;
}

/** 按版本逐级升级。目前只有 v1。 */
export function migrate(st: GameState): GameState {
  if (typeof st.version !== 'number' || st.version > STATE_VERSION) throw new SaveError('存档来自更新的版本，请先更新游戏');
  // 将来：if (st.version < 2) { ...; st.version = 2 }
  const fresh = st as GameState;
  fresh.festival ??= { done: {}, collection: {}, years: {}, play: {} };
  fresh.activityNext ??= {};
  return fresh;
}

/** 写入对应模式的槽位；导入的存档按其自身模式落槽，体验存档不可能进入正式槽 */
export function slotKeyFor(st: GameState): string { return SLOT_KEYS[st.mode]; }
