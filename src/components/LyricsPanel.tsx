import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, FileText, Loader2, RefreshCw, Save, X } from 'lucide-react';
import { getActiveLyricIndex, parseLrc } from '@/src/lib/lrcParser';
import { Track } from '@/src/types/music';

interface LyricsPanelProps {
  track: Track | null;
  currentTimeSec: number;
  onSeek: (timeSec: number) => void;
  onUpdateLyrics: (trackId: string, syncedLyrics: string | null, plainLyrics: string | null) => Promise<void>;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  track,
  currentTimeSec,
  onSeek,
  onUpdateLyrics,
}) => {
  const [fetching, setFetching] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftLrc, setDraftLrc] = useState('');
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const autoFetchedTrackIds = useRef<Set<string>>(new Set());

  const parsedLines = useMemo(() => parseLrc(track?.syncedLyrics), [track?.syncedLyrics]);
  const activeIdx = useMemo(
    () => getActiveLyricIndex(parsedLines, currentTimeSec),
    [parsedLines, currentTimeSec]
  );

  // Smoothly center the active lyric line during playback
  useEffect(() => {
    if (!activeLineRef.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeLineRef.current.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [activeIdx]);

  const handleFetchLyrics = async (targetTrack: Track, silent = false) => {
    if (!navigator.onLine) {
      if (!silent) setFetchStatus('Offline — cached lyrics only.');
      return;
    }

    setFetching(true);
    if (!silent) setFetchStatus(null);
    try {
      const params = new URLSearchParams({
        title: targetTrack.title,
        artist: targetTrack.artist,
      });
      const resp = await fetch(`/api/lyrics?${params.toString()}`);
      if (!resp.ok) throw new Error('Lyrics service unavailable');
      const data = (await resp.json()) as {
        syncedLyrics?: string | null;
        plainLyrics?: string | null;
      };

      if (data.syncedLyrics || data.plainLyrics) {
        await onUpdateLyrics(targetTrack.id, data.syncedLyrics ?? null, data.plainLyrics ?? null);
        setFetchStatus(data.syncedLyrics ? 'Synced lyrics cached offline.' : 'Plain lyrics cached offline.');
      } else if (!silent) {
        setFetchStatus('No lyrics found online. You can paste custom LRC lines.');
      }
    } catch {
      if (!silent) setFetchStatus('Could not reach lyrics lookup.');
    } finally {
      setFetching(false);
    }
  };

  // Auto-fetch lyrics once when playing a track that has no lyrics yet
  useEffect(() => {
    if (!track) return;
    setEditing(false);
    setFetchStatus(null);

    if (
      !track.syncedLyrics &&
      !track.plainLyrics &&
      !autoFetchedTrackIds.current.has(track.id) &&
      navigator.onLine
    ) {
      autoFetchedTrackIds.current.add(track.id);
      void handleFetchLyrics(track, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

  if (!track) {
    return (
      <div className="py-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Select a track to view time-synced lyrics.
      </div>
    );
  }

  const openEditor = () => {
    setDraftLrc(track.syncedLyrics || track.plainLyrics || '[00:00.00] ');
    setEditing(true);
  };

  const saveEditor = async () => {
    const trimmed = draftLrc.trim();
    const isLrc = /\[\d{1,3}:\d{2}/.test(trimmed);
    await onUpdateLyrics(track.id, isLrc ? trimmed : null, !isLrc && trimmed ? trimmed : null);
    setEditing(false);
    setFetchStatus('Lyrics saved offline.');
  };

  return (
    <div className="flex flex-col space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
          <span className="font-display text-sm font-bold">Auto Lyrics</span>
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            · {parsedLines.length > 0 ? 'Time-Synced' : track.plainLyrics ? 'Plain Text' : 'Empty'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={fetching}
            onClick={() => handleFetchLyrics(track, false)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {fetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Auto Fetch</span>
          </button>

          <button
            type="button"
            onClick={openEditor}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {fetchStatus && (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {fetchStatus}
        </p>
      )}

      {editing ? (
        <div className="space-y-2.5">
          <textarea
            value={draftLrc}
            onChange={(e) => setDraftLrc(e.target.value)}
            rows={7}
            placeholder="[00:05.00] Paste LRC timestamps or plain lyrics..."
            className="w-full rounded-2xl border p-3 font-mono-num text-xs leading-relaxed focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={saveEditor}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--skin-accent)',
                color: 'var(--skin-accent-fg)',
              }}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Offline</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="h-56 overflow-y-auto rounded-2xl border px-4 py-4 space-y-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {parsedLines.length > 0 ? (
            parsedLines.map((line, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={`${line.timeSec}-${idx}`}
                  ref={isActive ? activeLineRef : undefined}
                  type="button"
                  onClick={() => onSeek(line.timeSec)}
                  className="block w-full text-left rounded-lg px-2 py-1.5 transition-all duration-200"
                  style={{
                    color: isActive ? 'var(--skin-accent)' : 'var(--text-secondary)',
                    opacity: isActive ? 1 : idx < activeIdx ? 0.55 : 0.78,
                    fontWeight: isActive ? 700 : 400,
                    fontSize: isActive ? '1rem' : '0.875rem',
                  }}
                >
                  {line.text}
                </button>
              );
            })
          ) : track.plainLyrics ? (
            <div
              className="whitespace-pre-wrap text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {track.plainLyrics}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center gap-2">
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                {fetching ? 'Searching synced lyrics…' : 'No lyrics cached for this track yet.'}
              </p>
              <p className="text-xs max-w-xs" style={{ color: 'var(--text-muted)' }}>
                Tap Auto Fetch to pull time-synced LRC lines, or paste your own via Edit.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
