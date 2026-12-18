import React, { useState } from 'react';
import { Check, Download, Info, Link2, Loader2, Play, Search } from 'lucide-react';
import { Track } from '@/src/types/music';

interface DiscoverResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  durationSec: number;
  sourceUrl?: string;
  drmNotice?: string;
}

interface DiscoverPanelProps {
  savedTrackIds: Set<string>;
  downloadingIds: Set<string>;
  onPlayPreview: (track: Track) => void;
  onDownloadOffline: (track: Track) => Promise<void>;
}

export const DiscoverPanel: React.FC<DiscoverPanelProps> = ({
  savedTrackIds,
  downloadingIds,
  onPlayPreview,
  onDownloadOffline,
}) => {
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingSpotify, setLoadingSpotify] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drmNote, setDrmNote] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoverResult[]>([]);

  const toTrack = (item: DiscoverResult, isSpotify: boolean): Track => ({
    id: item.id,
    title: item.title,
    artist: item.artist,
    album: item.album,
    artworkUrl: item.artworkUrl,
    durationSec: item.durationSec || 30,
    sourceType: isSpotify ? 'spotify-preview' : 'preview',
    previewUrl: item.previewUrl,
    sourceUrl: item.sourceUrl,
    offlineCached: savedTrackIds.has(item.id),
    addedAt: Date.now(),
  });

  const handleResolveSpotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spotifyUrl.trim()) return;
    setErrorMsg(null);
    setDrmNote(null);
    setLoadingSpotify(true);
    try {
      const resp = await fetch(
        `/api/resolve-spotify?url=${encodeURIComponent(spotifyUrl.trim())}`
      );
      const data = (await resp.json()) as {
        error?: string;
        track?: DiscoverResult;
        related?: DiscoverResult[];
      };
      if (!resp.ok || !data.track) {
        throw new Error(data.error || 'Could not resolve Spotify link.');
      }
      if (data.track.drmNotice) {
        setDrmNote(data.track.drmNotice);
      }
      const combined = [data.track, ...(data.related ?? []).filter((r) => r.id !== data.track?.id)];
      setResults(combined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Spotify lookup failed.');
    } finally {
      setLoadingSpotify(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setErrorMsg(null);
    setDrmNote(null);
    setLoadingSearch(true);
    try {
      const resp = await fetch(`/api/search-tracks?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = (await resp.json()) as { error?: string; tracks?: DiscoverResult[] };
      if (!resp.ok) {
        throw new Error(data.error || 'Track search failed.');
      }
      setResults(data.tracks ?? []);
      if ((data.tracks ?? []).length === 0) {
        setErrorMsg('No matching tracks with audio previews found.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoadingSearch(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Spotify Link Resolver */}
      <form onSubmit={handleResolveSpotify} className="space-y-2">
        <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Spotify Link Lookup
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="url"
              value={spotifyUrl}
              onChange={(e) => setSpotifyUrl(e.target.value)}
              placeholder="Paste open.spotify.com/track/..."
              className="w-full min-h-[44px] rounded-xl border pl-9 pr-3 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={loadingSpotify}
            className="min-h-[44px] rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--skin-accent)',
              color: 'var(--skin-accent-fg)',
            }}
          >
            {loadingSpotify ? 'Resolving…' : 'Lookup'}
          </button>
        </div>
      </form>

      {/* Catalog Search */}
      <form onSubmit={handleSearch} className="space-y-2">
        <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Search Songs &amp; Artists
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Artist, song, or album..."
              className="w-full min-h-[44px] rounded-xl border pl-9 pr-3 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={loadingSearch}
            className="min-h-[44px] rounded-xl border px-4 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {loadingSearch ? 'Searching…' : 'Search'}
          </button>
        </div>
      </form>

      {drmNote && (
        <div
          className="flex items-start gap-2.5 rounded-2xl border p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          <Info className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--skin-accent)' }} />
          <span>{drmNote}</span>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-rose-400">{errorMsg}</p>
      )}

      {/* Results */}
      {results.length > 0 ? (
        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
          {results.map((item) => {
            const isSaved = savedTrackIds.has(item.id);
            const isDownloading = downloadingIds.has(item.id);
            const trackObj = toTrack(item, Boolean(item.sourceUrl));

            return (
              <div
                key={item.id}
                className="flex min-h-[64px] items-center justify-between gap-3 py-2.5"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <img
                    src={item.artworkUrl || '/icon.svg'}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-xl object-cover bg-zinc-800"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{item.title}</div>
                    <div className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.artist} · {item.previewUrl ? '0:30 Preview' : 'Metadata Only'}
                    </div>
                  </div>
                </div>

                {item.previewUrl && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayPreview(trackObj)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
                      style={{ color: 'var(--text-primary)' }}
                      aria-label={`Play ${item.title}`}
                    >
                      <Play className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isSaved || isDownloading}
                      onClick={() => onDownloadOffline(trackObj)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-70"
                      style={{
                        backgroundColor: isSaved ? 'transparent' : 'var(--bg-elevated)',
                        borderColor: isSaved ? 'var(--skin-accent)' : 'var(--border-hairline)',
                        color: isSaved ? 'var(--skin-accent)' : 'var(--text-primary)',
                      }}
                    >
                      {isDownloading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isSaved ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>{isDownloading ? 'Saving' : isSaved ? 'Offline' : 'Save'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className="rounded-2xl border p-4 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          Search for any song or paste a Spotify track link to play its preview through the 10-band EQ and cache it offline. For full-length offline tracks, import local MP3, FLAC, WAV, or M4A files in Library.
        </div>
      )}
    </div>
  );
};
