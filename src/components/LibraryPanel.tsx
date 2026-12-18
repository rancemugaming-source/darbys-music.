import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit2,
  FolderPlus,
  HardDrive,
  Loader2,
  Music,
  Trash2,
} from 'lucide-react';
import { Track } from '@/src/types/music';

interface LibraryPanelProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  downloadingIds: Set<string>;
  offlineBytes: number;
  onSelectTrack: (track: Track) => void;
  onDownloadOffline: (track: Track) => Promise<void>;
  onImportFiles: (files: FileList) => Promise<void>;
  onEditTrack: (track: Track) => void;
  onDeleteTrack: (trackId: string) => Promise<void>;
  onExportTrack: (track: Track) => Promise<void>;
  onClearCache: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb < 0.1 ? `${Math.round(bytes / 1024)} KB` : `${mb.toFixed(1)} MB`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  downloadingIds,
  offlineBytes,
  onSelectTrack,
  onDownloadOffline,
  onImportFiles,
  onEditTrack,
  onDeleteTrack,
  onExportTrack,
  onClearCache,
}) => {
  const [filter, setFilter] = useState<'all' | 'offline' | 'local'>('all');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = tracks.filter((t) => {
    if (filter === 'offline') return t.offlineCached;
    if (filter === 'local') return t.sourceType === 'local';
    return true;
  });

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-4">
      {/* Offline Storage Summary & Local File Import */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className="rounded-2xl border p-4 transition-colors"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: dragOver ? 'var(--skin-accent)' : 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDrive className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
            <div className="min-w-0">
              <div className="text-xs font-semibold">Offline Vault</div>
              <div className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {formatBytes(offlineBytes)} cached · {tracks.filter((t) => t.offlineCached).length} tracks
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {offlineBytes > 0 && (
              <button
                type="button"
                onClick={onClearCache}
                className="min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                Clear Cache
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.aac"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void onImportFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--skin-accent)',
                color: 'var(--skin-accent-fg)',
              }}
            >
              <FolderPlus className="h-4 w-4 shrink-0" />
              <span>Import Audio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        className="grid grid-cols-3 gap-1 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {(
          [
            { id: 'all', label: `All (${tracks.length})` },
            { id: 'offline', label: `Offline (${tracks.filter((t) => t.offlineCached).length})` },
            { id: 'local', label: 'Local Files' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className="min-h-[40px] rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Track List */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          No tracks in this filter yet. Tap Import Audio or save tracks for offline playback.
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
          {filtered.map((track) => {
            const active = track.id === currentTrackId;
            const downloading = downloadingIds.has(track.id);

            return (
              <div
                key={track.id}
                className="flex min-h-[68px] items-center justify-between gap-2 py-2.5"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="flex min-h-[48px] flex-1 items-center gap-3 text-left min-w-0"
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                    {track.artworkUrl ? (
                      <img
                        src={track.artworkUrl}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Music className="h-5 w-5" style={{ color: 'var(--skin-accent)' }} />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-sm font-semibold"
                      style={{ color: active ? 'var(--skin-accent)' : 'var(--text-primary)' }}
                    >
                      {track.title}
                    </div>
                    <div className="truncate text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {track.artist} ·{' '}
                      <span className="font-mono-num">{formatDuration(track.durationSec)}</span>
                      {track.offlineCached && track.sizeBytes ? (
                        <>
                          {' '}
                          · <span style={{ color: 'var(--skin-accent)' }}>Offline</span>{' '}
                          <span className="font-mono-num">({formatBytes(track.sizeBytes)})</span>
                        </>
                      ) : active && isPlaying ? (
                        ' · Playing'
                      ) : null}
                    </div>
                  </div>
                </button>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditTrack(track)}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={`Edit info for ${track.title}`}
                    title="Edit track info & picture"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>

                  {track.offlineCached ? (
                    <button
                      type="button"
                      onClick={() => onExportTrack(track)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
                      style={{ color: 'var(--skin-accent)' }}
                      aria-label={`Export offline file for ${track.title}`}
                      title="Saved offline — tap to export audio file"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => onDownloadOffline(track)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors disabled:opacity-50"
                      style={{ color: 'var(--text-primary)' }}
                      aria-label={`Download ${track.title} for offline use`}
                      title="Download for offline use"
                    >
                      {downloading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                    </button>
                  )}

                  {track.sourceType !== 'studio' && (
                    <button
                      type="button"
                      onClick={() => onDeleteTrack(track.id)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={`Remove ${track.title}`}
                      title="Remove from library"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
