import React, { useRef, useState } from 'react';
import { ImagePlus, Save, X } from 'lucide-react';
import { BUILTIN_STUDIO_TRACKS } from '@/src/lib/studioSynth';
import { Track } from '@/src/types/music';

interface TrackInfoModalProps {
  track: Track;
  onClose: () => void;
  onSave: (
    trackId: string,
    updates: { title: string; artist: string; album: string; artworkUrl: string }
  ) => Promise<void>;
}

async function compressCoverImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = objectUrl;
    });

    const targetSize = 512;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) / 2;
    const sy = (img.height - minDim) / 2;

    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetSize, targetSize);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const TrackInfoModal: React.FC<TrackInfoModalProps> = ({ track, onClose, onSave }) => {
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist);
  const [album, setAlbum] = useState(track.album);
  const [artworkUrl, setArtworkUrl] = useState(track.artworkUrl);
  const [saving, setSaving] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    try {
      const dataUrl = await compressCoverImageToDataUrl(file);
      setArtworkUrl(dataUrl);
    } catch {
      setImgError('Could not load that image. Try JPG, PNG, or WebP.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave(track.id, {
        title: title.trim(),
        artist: artist.trim() || 'Unknown Artist',
        album: album.trim() || 'Single',
        artworkUrl: artworkUrl.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full sm:hidden" style={{ backgroundColor: 'var(--skin-track)' }} />

        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="font-display text-lg font-bold">Edit Track Info &amp; Cover</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Cover Picture Picker */}
          <div className="flex items-center gap-4">
            <div
              className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {artworkUrl ? (
                <img
                  src={artworkUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No Art
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ImagePlus className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
                <span>Choose Picture from Device</span>
              </button>
              {imgError && <p className="text-[11px] text-rose-400">{imgError}</p>}
            </div>
          </div>

          {/* Quick Art Gallery Swatches */}
          <div>
            <div className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Or select built-in artwork
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {BUILTIN_STUDIO_TRACKS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setArtworkUrl(preset.artworkUrl)}
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border-2 transition-transform active:scale-95"
                  style={{
                    borderColor:
                      artworkUrl === preset.artworkUrl ? 'var(--skin-accent)' : 'transparent',
                  }}
                  title={preset.title}
                >
                  <img
                    src={preset.artworkUrl}
                    alt={preset.title}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Cover Image URL (optional)
            </label>
            <input
              type="text"
              value={artworkUrl.startsWith('data:') ? '' : artworkUrl}
              onChange={(e) => setArtworkUrl(e.target.value)}
              placeholder={artworkUrl.startsWith('data:') ? 'Custom uploaded image cached' : 'https://...'}
              className="w-full min-h-[44px] rounded-xl border px-3 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Track Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border px-3 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Artist
              </label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border px-3 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Album
              </label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border px-3 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
              style={{
                backgroundColor: 'var(--skin-accent)',
                color: 'var(--skin-accent-fg)',
              }}
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving…' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
