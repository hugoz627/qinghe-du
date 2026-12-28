// 小玩法的通用描述：摆放（把物品放进格子）、问答（选择题）。
// 节庆玩法和限时活动都用它，界面层只实现一次。
import type { StoryDef } from './story';
import type { GameState } from './types';

export interface PlayOption { id: string; name: string; note?: string; have?: number }
export interface PlayResult { text: string; score: number; max: number }

export interface AssignSpec {
  kind: 'assign';
  title: string;
  intro: string;
  submitLabel?: string;
  slots: { id: string; label: string; hint: string }[];
  options(st: GameState, slotId: string, picks: Record<string, string>): PlayOption[];
  /** 预览：当前摆放的得分与说明；ok=false 时不允许提交 */
  preview(st: GameState, picks: Record<string, string>): { lines: string[]; ok: boolean; score: number; max: number };
  submit(st: GameState, picks: Record<string, string>): PlayResult;
}
export interface QuizRound { q: string; options: string[]; answer: number; explain: string }
export interface QuizSpec {
  kind: 'quiz';
  title: string;
  intro: string;
  rounds: QuizRound[];
  submit(st: GameState, correct: number, total: number): PlayResult;
}
export interface StoryPlay { kind: 'story'; story: StoryDef; done(st: GameState, choiceId: string): PlayResult }
export type PlaySpec = AssignSpec | QuizSpec | StoryPlay;
