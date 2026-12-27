export interface ArtFile { data: Buffer; bytes: number; raw: number; role: 'full' | 'bust' | 'map' }
export interface ArtResult { manifest: unknown | null; files: Map<string, ArtFile>; rawBytes: number; bytes: number; warnings: string[]; dir: string }
export function prepareArt(root: string, opts?: { quiet?: boolean }): Promise<ArtResult>;
export const MAX_SIZE: Record<'full' | 'bust' | 'map', [number, number]>;
