export interface ArtFile { data: Buffer; bytes: number; raw: number; role: string; mime: string }
export interface ArtResult { kind: string; manifest: unknown | null; files: Map<string, ArtFile>; rawBytes: number; bytes: number; warnings: string[]; dir: string }
export function prepareArt(root: string, opts?: { kind?: 'people' | 'scenery'; quiet?: boolean }): Promise<ArtResult>;
export function prepareAll(root: string, opts?: { quiet?: boolean }): Promise<{ people: ArtResult; scenery: ArtResult }>;
export const MAX_SIZE: Record<string, [number, number]>;
export const MIME: Record<string, string>;
