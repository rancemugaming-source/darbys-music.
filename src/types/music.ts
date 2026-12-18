export type TrackSourceType = 'studio' | 'local' | 'preview' | 'spotify-preview';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  durationSec: number;
  sourceType: TrackSourceType;
  previewUrl?: string;
  sourceUrl?: string;
  offlineCached: boolean;
  sizeBytes?: number;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  addedAt: number;
  synthProfile?: 'lofi' | 'horizon' | 'jazz' | 'ambient' | 'subbass' | 'acoustic';
}

export interface LyricLine {
  timeSec: number;
  text: string;
}

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;

export type SoundModeId = 'hires' | 'ldac' | 'aptx-hd' | 'spatial' | 'tube' | 'aac';

export interface SoundModeProfile {
  id: SoundModeId;
  name: string;
  subtitle: string;
  bitrateLabel: string;
  stereoWidth: number; // 1.0 = normal, 1.45 = wide
  tubeDrive: number; // 0 = clean, 0.25 = warm harmonics
  airShelfDb: number; // high-end shimmer
  warmthDb: number; // low-mid body
}

export interface EqSettings {
  enabled: boolean;
  presetId: string;
  soundMode: SoundModeId;
  gains: number[]; // length 10, -12 to +12 dB
  preampDb: number; // -12 to +12 dB
  bassBoostDb: number; // 0 to +12 dB
  trebleBoostDb: number; // 0 to +12 dB
  limiterEnabled: boolean;
}

export interface EqPreset {
  id: string;
  name: string;
  gains: number[];
  bassBoostDb: number;
  trebleBoostDb: number;
}

export type SkinPresetId = 'obsidian' | 'tube' | 'nordic' | 'paper' | 'walkman';
export type ArtDisplayStyle = 'sleeve' | 'vinyl' | 'spectrum';
export type BackdropStyle = 'matte' | 'ambient' | 'grain';

export interface SkinConfig {
  presetId: SkinPresetId;
  accentColor: string;
  artStyle: ArtDisplayStyle;
  backdropStyle: BackdropStyle;
}

export interface SkinPresetDefinition {
  id: SkinPresetId;
  name: string;
  description: string;
  isLight: boolean;
  defaultAccent: string;
  previewColors: [string, string, string];
}
