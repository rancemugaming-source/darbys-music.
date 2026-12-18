import { LyricLine } from '@/src/types/music';

const LRC_TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

export function parseLrc(lrcText: string | null | undefined): LyricLine[] {
  if (!lrcText) return [];

  const lines: LyricLine[] = [];
  const rawLines = lrcText.split(/\r?\n/);

  for (const raw of rawLines) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    LRC_TIMESTAMP_RE.lastIndex = 0;

    while ((match = LRC_TIMESTAMP_RE.exec(raw)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fracStr = match[3] ?? '0';
      const frac = Number(fracStr.padEnd(3, '0')) / 1000;
      timestamps.push(minutes * 60 + seconds + frac);
    }

    if (timestamps.length === 0) continue;

    const text = raw.replace(LRC_TIMESTAMP_RE, '').trim();
    if (!text) continue;

    for (const timeSec of timestamps) {
      lines.push({ timeSec, text });
    }
  }

  return lines.sort((a, b) => a.timeSec - b.timeSec);
}

export function getActiveLyricIndex(lines: LyricLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeSec <= currentTimeSec + 0.18) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
