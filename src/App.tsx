import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Download,
  Edit2,
  Library,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { ArtworkDisplay } from '@/src/components/ArtworkDisplay';
import { DiscoverPanel } from '@/src/components/DiscoverPanel';
import { EqualizerPanel } from '@/src/components/EqualizerPanel';
import { LibraryPanel } from '@/src/components/LibraryPanel';
import { LyricsPanel } from '@/src/components/LyricsPanel';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';
import { SkinCustomizer } from '@/src/components/SkinCustomizer';
import { TrackInfoModal } from '@/src/components/TrackInfoModal';
import { useOnlineStatus } from '@/src/hooks/usePWAInstall';
import { AudioEngine, DEFAULT_EQ_SETTINGS, SOUND_MODES } from '@/src/lib/audioEngine';
import {
  clearAllAudioBlobs,
  deleteTrackRecord,
  getAllStoredTracks,
  getAudioBlob,
  getTotalOfflineBytes,
  saveAudioBlob,
  saveTrackMeta,
} from '@/src/lib/offlineDb';
import { applySkinToDocument, DEFAULT_SKIN } from '@/src/lib/skins';
import { BUILTIN_STUDIO_TRACKS, renderStudioTrackWav } from '@/src/lib/studioSynth';
import { EqSettings, SkinConfig, Track } from '@/src/types/music';

type MobileTab = 'player' | 'library' | 'discover' | 'eq';
type LeftPaneTab = 'library' | 'discover';
type RightPaneTab = 'eq' | 'skins';

const EQ_STORAGE_KEY = 'sonara_eq_settings_v1';
const SKIN_STORAGE_KEY = 'sonara_skin_config_v1';

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function loadSavedEq(): EqSettings {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return DEFAULT_EQ_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<EqSettings>;
    return {
      ...DEFAULT_EQ_SETTINGS,
      ...parsed,
      gains:
        Array.isArray(parsed.gains) && parsed.gains.length === 10
          ? parsed.gains
          : DEFAULT_EQ_SETTINGS.gains,
    };
  } catch {
    return DEFAULT_EQ_SETTINGS;
  }
}

function loadSavedSkin(): SkinConfig {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return DEFAULT_SKIN;
    return { ...DEFAULT_SKIN, ...(JSON.parse(raw) as Partial<SkinConfig>) };
  } catch {
    return DEFAULT_SKIN;
  }
}

async function readAudioFileDuration(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<number>((resolve) => {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 180);
      audio.onerror = () => resolve(180);
      audio.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const engineRef = useRef<AudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new AudioEngine();
  }

  const [tracks, setTracks] = useState<Track[]>(BUILTIN_STUDIO_TRACKS);
  const [currentTrackId, setCurrentTrackId] = useState<string>(BUILTIN_STUDIO_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(BUILTIN_STUDIO_TRACKS[0].durationSec);
  const [volume, setVolume] = useState(0.9);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');

  const [eqSettings, setEqSettings] = useState<EqSettings>(loadSavedEq);
  const [skin, setSkin] = useState<SkinConfig>(loadSavedSkin);

  const [mobileTab, setMobileTab] = useState<MobileTab>('player');
  const [leftPaneTab, setLeftPaneTab] = useState<LeftPaneTab>('library');
  const [rightPaneTab, setRightPaneTab] = useState<RightPaneTab>('eq');
  const [eqSubTab, setEqSubTab] = useState<'eq' | 'skins'>('eq');
  const [showLyricsOnDeck, setShowLyricsOnDeck] = useState(true);

  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [offlineBytes, setOfflineBytes] = useState(0);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null,
    [tracks, currentTrackId]
  );

  const savedTrackIds = useMemo(
    () => new Set(tracks.filter((t) => t.offlineCached).map((t) => t.id)),
    [tracks]
  );

  const activeSoundMode = useMemo(
    () => SOUND_MODES.find((m) => m.id === eqSettings.soundMode) ?? SOUND_MODES[0],
    [eqSettings.soundMode]
  );

  // Apply skin to document & persist
  useEffect(() => {
    applySkinToDocument(skin);
    try {
      localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(skin));
    } catch {
      // Ignore quota errors
    }
  }, [skin]);

  // Apply EQ & Sound Mode to Web Audio graph & persist
  useEffect(() => {
    engineRef.current?.applyEqSettings(eqSettings);
    try {
      localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(eqSettings));
    } catch {
      // Ignore quota errors
    }
  }, [eqSettings]);

  // Sync volume
  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  const refreshStorageStats = useCallback(async () => {
    try {
      const bytes = await getTotalOfflineBytes();
      setOfflineBytes(bytes);
    } catch {
      // IndexedDB unavailable fallback
    }
  }, []);

  // Load persisted tracks from IndexedDB on boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await getAllStoredTracks();
        if (cancelled) return;

        const storedMap = new Map(stored.map((t) => [t.id, t]));
        const mergedBuiltins = BUILTIN_STUDIO_TRACKS.map((b) => storedMap.get(b.id) ?? b);
        const customTracks = stored.filter(
          (t) => !BUILTIN_STUDIO_TRACKS.some((b) => b.id === t.id)
        );
        const combined = [...mergedBuiltins, ...customTracks];

        setTracks(combined);
        for (const b of BUILTIN_STUDIO_TRACKS) {
          if (!storedMap.has(b.id)) {
            await saveTrackMeta(b);
          }
        }
        await refreshStorageStats();
      } catch {
        // Fallback to built-in catalog
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshStorageStats]);

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => setStatusMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  const loadAndPlayTrack = useCallback(
    async (track: Track, autoPlay = true) => {
      const engine = engineRef.current;
      if (!engine) return;

      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.durationSec || 30);
      setIsBuffering(true);

      // Ensure track exists in library list
      setTracks((prev) => {
        if (prev.some((t) => t.id === track.id)) return prev;
        return [track, ...prev];
      });

      try {
        const cachedBlob = await getAudioBlob(track.id);
        if (cachedBlob) {
          const blobUrl = URL.createObjectURL(cachedBlob);
          await engine.loadSource(blobUrl, true, eqSettings);
        } else if (track.sourceType === 'studio' && track.synthProfile) {
          const wavBlob = await renderStudioTrackWav(track.synthProfile, track.durationSec);
          const blobUrl = URL.createObjectURL(wavBlob);
          await engine.loadSource(blobUrl, true, eqSettings);
        } else if (track.previewUrl) {
          if (!navigator.onLine) {
            throw new Error('Track is not saved offline.');
          }
          const proxied = `/api/proxy-audio?url=${encodeURIComponent(track.previewUrl)}`;
          await engine.loadSource(proxied, false, eqSettings);
        } else {
          throw new Error('No playable audio source for this track.');
        }

        if (autoPlay) {
          await engine.play(eqSettings);
          setIsPlaying(true);
        }
      } catch (err) {
        setIsPlaying(false);
        showToast(err instanceof Error ? err.message : 'Unable to play track.');
      } finally {
        setIsBuffering(false);
      }
    },
    [eqSettings, showToast]
  );

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !currentTrack) return;

    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
      return;
    }

    if (!engine.element.src) {
      await loadAndPlayTrack(currentTrack, true);
      return;
    }

    try {
      await engine.play(eqSettings);
      setIsPlaying(true);
    } catch {
      await loadAndPlayTrack(currentTrack, true);
    }
  }, [currentTrack, eqSettings, isPlaying, loadAndPlayTrack]);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    if (shuffle && tracks.length > 1) {
      const candidates = tracks.filter((t) => t.id !== currentTrackId);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void loadAndPlayTrack(next, true);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = (idx + 1) % tracks.length;
    void loadAndPlayTrack(tracks[nextIdx], true);
  }, [tracks, shuffle, currentTrackId, loadAndPlayTrack]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    if (currentTime > 3) {
      engineRef.current?.seek(0);
      setCurrentTime(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = (idx - 1 + tracks.length) % tracks.length;
    void loadAndPlayTrack(tracks[prevIdx], true);
  }, [tracks, currentTime, currentTrackId, loadAndPlayTrack]);

  // Wire HTMLAudioElement events
  useEffect(() => {
    const audio = engineRef.current?.element;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      const idx = tracks.findIndex((t) => t.id === currentTrackId);
      if (repeatMode === 'off' && idx === tracks.length - 1 && !shuffle) {
        setIsPlaying(false);
        return;
      }
      handleNext();
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [repeatMode, tracks, currentTrackId, shuffle, handleNext]);

  // Android lock-screen & notification media controls via MediaSession API
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork: currentTrack.artworkUrl
        ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
        : [],
    });

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', () => void handleTogglePlay());
    navigator.mediaSession.setActionHandler('pause', () => {
      engineRef.current?.pause();
      setIsPlaying(false);
    });
    navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
    navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        engineRef.current?.seek(details.seekTime);
        setCurrentTime(details.seekTime);
      }
    });
  }, [currentTrack, isPlaying, handleTogglePlay, handlePrev, handleNext]);

  const handleDownloadOffline = async (track: Track) => {
    setDownloadingIds((prev) => new Set(prev).add(track.id));
    try {
      let blob: Blob;
      if (track.sourceType === 'studio' && track.synthProfile) {
        blob = await renderStudioTrackWav(track.synthProfile, track.durationSec);
      } else if (track.previewUrl) {
        if (!navigator.onLine) throw new Error('Connect to internet to download.');
        const resp = await fetch(`/api/proxy-audio?url=${encodeURIComponent(track.previewUrl)}`);
        if (!resp.ok) throw new Error('Audio download failed.');
        blob = await resp.blob();
      } else {
        throw new Error('Track has no downloadable audio stream.');
      }

      // Auto-fetch lyrics when saving offline if online
      let syncedLyrics = track.syncedLyrics ?? null;
      let plainLyrics = track.plainLyrics ?? null;
      if (!syncedLyrics && !plainLyrics && navigator.onLine) {
        try {
          const lyrResp = await fetch(
            `/api/lyrics?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(
              track.artist
            )}`
          );
          if (lyrResp.ok) {
            const lyrData = (await lyrResp.json()) as {
              syncedLyrics?: string | null;
              plainLyrics?: string | null;
            };
            syncedLyrics = lyrData.syncedLyrics ?? null;
            plainLyrics = lyrData.plainLyrics ?? null;
          }
        } catch {
          // Lyrics optional
        }
      }

      await saveAudioBlob(track.id, blob);
      const updatedTrack: Track = {
        ...track,
        offlineCached: true,
        sizeBytes: blob.size,
        syncedLyrics,
        plainLyrics,
      };
      await saveTrackMeta(updatedTrack);

      setTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        return exists
          ? prev.map((t) => (t.id === track.id ? updatedTrack : t))
          : [updatedTrack, ...prev];
      });

      await refreshStorageStats();
      showToast(`Saved "${track.title}" for offline playback.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingIds((prev) => {
        const next = new Set(prev);
        next.delete(track.id);
        return next;
      });
    }
  };

  const handleExportTrack = async (track: Track) => {
    try {
      let blob = await getAudioBlob(track.id);
      if (!blob && track.sourceType === 'studio' && track.synthProfile) {
        blob = await renderStudioTrackWav(track.synthProfile, track.durationSec);
      }
      if (!blob) {
        showToast('Audio file not cached yet.');
        return;
      }
      const ext = blob.type.includes('wav') ? 'wav' : blob.type.includes('mpeg') ? 'mp3' : 'm4a';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${track.artist} - ${track.title}.${ext}`.replace(/[/\\?%*:|"<>]/g, '_');
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported "${track.title}" audio file.`);
    } catch {
      showToast('Could not export audio file.');
    }
  };

  const handleImportFiles = async (files: FileList) => {
    const imported: Track[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|flac|m4a|ogg|aac)$/i.test(file.name)) {
        continue;
      }
      const dur = await readAudioFileDuration(file);
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const parts = baseName.split(' - ');
      const artist = parts.length > 1 ? parts[0].trim() : 'Local Library';
      const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;

      const track: Track = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        artist,
        album: 'Device Audio',
        artworkUrl: '',
        durationSec: dur,
        sourceType: 'local',
        offlineCached: true,
        sizeBytes: file.size,
        addedAt: Date.now(),
      };

      await saveAudioBlob(track.id, file);
      await saveTrackMeta(track);
      imported.push(track);
    }

    if (imported.length > 0) {
      setTracks((prev) => [...imported, ...prev]);
      await refreshStorageStats();
      showToast(`Imported ${imported.length} audio file${imported.length > 1 ? 's' : ''} offline.`);
      void loadAndPlayTrack(imported[0], true);
    } else {
      showToast('No supported audio files selected.');
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    await deleteTrackRecord(trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    await refreshStorageStats();
    showToast('Removed track from library.');
  };

  const handleClearCache = async () => {
    await clearAllAudioBlobs();
    const updated = tracks.map((t) => ({
      ...t,
      offlineCached: false,
      sizeBytes: undefined,
    }));
    for (const t of updated) {
      await saveTrackMeta(t);
    }
    setTracks(updated);
    await refreshStorageStats();
    showToast('Cleared offline audio cache.');
  };

  const handleUpdateLyrics = async (
    trackId: string,
    syncedLyrics: string | null,
    plainLyrics: string | null
  ) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, syncedLyrics, plainLyrics } : t))
    );
    const target = tracks.find((t) => t.id === trackId);
    if (target) {
      await saveTrackMeta({ ...target, syncedLyrics, plainLyrics });
    }
  };

  const handleSaveTrackInfo = async (
    trackId: string,
    updates: { title: string; artist: string; album: string; artworkUrl: string }
  ) => {
    const existing = tracks.find((t) => t.id === trackId);
    if (!existing) return;
    const updated: Track = { ...existing, ...updates };
    await saveTrackMeta(updated);
    setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
    showToast(`Updated "${updated.title}".`);
  };

  const getFrequencyBins = useCallback((out: Uint8Array<ArrayBuffer>) => {
    return engineRef.current?.getFrequencyBins(out) ?? false;
  }, []);

  // Reusable Now Playing Deck card
  const renderPlayerDeck = () => {
    if (!currentTrack) return null;
    const isDownloading = downloadingIds.has(currentTrack.id);

    return (
      <section
        className="relative overflow-hidden rounded-3xl border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {/* Subtle Skin Backdrop */}
        {skin.backdropStyle === 'ambient' && currentTrack.artworkUrl && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20 blur-3xl"
            style={{
              backgroundImage: `url(${currentTrack.artworkUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            aria-hidden="true"
          />
        )}
        {skin.backdropStyle === 'grain' && (
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'radial-gradient(var(--text-primary) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
            aria-hidden="true"
          />
        )}

        <div className="relative z-10 space-y-5">
          {/* Top Deck Utility Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
              {activeSoundMode.name} ·{' '}
              <span className="font-mono-num">{activeSoundMode.bitrateLabel}</span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setEditingTrack(currentTrack)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Info</span>
              </button>

              {currentTrack.offlineCached ? (
                <button
                  type="button"
                  onClick={() => handleExportTrack(currentTrack)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--skin-accent)',
                    color: 'var(--skin-accent)',
                  }}
                  title="Saved offline — tap to export audio file"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Offline</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={() => handleDownloadOffline(currentTrack)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {isDownloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>{isDownloading ? 'Saving' : 'Save'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Artwork / Vinyl / Spectrum */}
          <ArtworkDisplay
            artworkUrl={currentTrack.artworkUrl}
            title={currentTrack.title}
            artist={currentTrack.artist}
            isPlaying={isPlaying}
            artStyle={skin.artStyle}
            getFrequencyBins={getFrequencyBins}
          />

          {/* Track Title & Artist */}
          <div className="text-center space-y-1">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight truncate">
              {currentTrack.title}
            </h1>
            <p className="text-sm truncate" style={{ color: 'var(--text-secondary)' }}>
              {currentTrack.artist} · {currentTrack.album}
            </p>
          </div>

          {/* Seek Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => {
                const t = parseFloat(e.target.value);
                engineRef.current?.seek(t);
                setCurrentTime(t);
              }}
              aria-label="Seek playback position"
              className="sonara-slider w-full min-h-[32px]"
            />
            <div
              className="flex items-center justify-between font-mono-num text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>{formatClock(currentTime)}</span>
              <span>{formatClock(duration)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShuffle((s) => !s)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
              style={{ color: shuffle ? 'var(--skin-accent)' : 'var(--text-muted)' }}
              aria-label="Toggle shuffle"
            >
              <Shuffle className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handlePrev}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl transition-transform active:scale-95"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Previous track"
            >
              <SkipBack className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={isBuffering}
              className="flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 disabled:opacity-70"
              style={{
                backgroundColor: 'var(--skin-accent)',
                color: 'var(--skin-accent-fg)',
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl transition-transform active:scale-95"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Next track"
            >
              <SkipForward className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={() =>
                setRepeatMode((r) => (r === 'all' ? 'one' : r === 'one' ? 'off' : 'all'))
              }
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors"
              style={{
                color: repeatMode === 'off' ? 'var(--text-muted)' : 'var(--skin-accent)',
              }}
              aria-label={`Repeat mode: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
            </button>
          </div>

          {/* Volume Slider */}
          <div className="flex items-center gap-3 pt-1">
            <Volume2 className="h-4 w-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label="Master volume"
              className="sonara-slider w-full min-h-[32px]"
            />
            <span
              className="font-mono-num w-9 text-right text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              {Math.round(volume * 100)}%
            </span>
          </div>

          {/* Synced Auto-Lyrics Toggle & Panel */}
          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={() => setShowLyricsOnDeck((v) => !v)}
              className="mb-2 flex min-h-[40px] w-full items-center justify-between text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>Synced Lyrics</span>
              <span style={{ color: 'var(--skin-accent)' }}>
                {showLyricsOnDeck ? 'Hide' : 'Show'}
              </span>
            </button>

            {showLyricsOnDeck && (
              <LyricsPanel
                track={currentTrack}
                currentTimeSec={currentTime}
                onSeek={(t) => {
                  engineRef.current?.seek(t);
                  setCurrentTime(t);
                }}
                onUpdateLyrics={handleUpdateLyrics}
              />
            )}
          </div>
        </div>
      </section>
    );
  };

  return (
    <div
      className="min-h-screen transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Top Bar Contract: 3 zones on desktop, compact 52px bar on mobile */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 88%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex h-[52px] lg:h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileTab('player');
            }}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0"
          >
            DARBYS MUSIC PLAYER
          </a>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setLeftPaneTab('library')}
              className="whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4"
              style={{
                color: leftPaneTab === 'library' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Offline Library
            </button>
            <button
              type="button"
              onClick={() => setLeftPaneTab('discover')}
              className="whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4"
              style={{
                color: leftPaneTab === 'discover' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Spotify &amp; Search
            </button>
            <button
              type="button"
              onClick={() => setRightPaneTab('eq')}
              className="whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4"
              style={{
                color: rightPaneTab === 'eq' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Equalizer &amp; Sound
            </button>
            <button
              type="button"
              onClick={() => setRightPaneTab('skins')}
              className="whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4"
              style={{
                color: rightPaneTab === 'skins' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Custom Skins
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Real Offline Connectivity Notice */}
      {!isOnline && (
        <div
          className="border-b px-4 py-2 text-center text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--skin-accent)',
          }}
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Mode — Playing cached tracks &amp; local audio</span>
          </span>
        </div>
      )}

      {/* Toast Notification */}
      {statusMessage && (
        <div className="fixed top-16 right-4 z-50 max-w-xs rounded-2xl border px-4 py-3 text-xs font-medium shadow-xl"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--skin-accent)',
            color: 'var(--text-primary)',
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* DESKTOP 3-COLUMN AUDIO STUDIO */}
      <main className="hidden lg:grid mx-auto max-w-[1440px] grid-cols-12 gap-6 px-6 py-6 items-start">
        {/* Left Column: Library / Spotify & Search */}
        <div
          className="col-span-4 rounded-3xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setLeftPaneTab('library')}
              className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: leftPaneTab === 'library' ? 'var(--bg-elevated)' : 'transparent',
                color: leftPaneTab === 'library' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Offline Library
            </button>
            <button
              type="button"
              onClick={() => setLeftPaneTab('discover')}
              className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: leftPaneTab === 'discover' ? 'var(--bg-elevated)' : 'transparent',
                color: leftPaneTab === 'discover' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Spotify &amp; Search
            </button>
          </div>

          {leftPaneTab === 'library' ? (
            <LibraryPanel
              tracks={tracks}
              currentTrackId={currentTrackId}
              isPlaying={isPlaying}
              downloadingIds={downloadingIds}
              offlineBytes={offlineBytes}
              onSelectTrack={(t) => void loadAndPlayTrack(t, true)}
              onDownloadOffline={handleDownloadOffline}
              onImportFiles={handleImportFiles}
              onEditTrack={setEditingTrack}
              onDeleteTrack={handleDeleteTrack}
              onExportTrack={handleExportTrack}
              onClearCache={handleClearCache}
            />
          ) : (
            <DiscoverPanel
              savedTrackIds={savedTrackIds}
              downloadingIds={downloadingIds}
              onPlayPreview={(t) => void loadAndPlayTrack(t, true)}
              onDownloadOffline={handleDownloadOffline}
            />
          )}
        </div>

        {/* Center Column: Dominant Focal Anchor (Player Deck + Lyrics) */}
        <div className="col-span-4">{renderPlayerDeck()}</div>

        {/* Right Column: 10-Band EQ + Sound Modes / Custom Skins */}
        <div
          className="col-span-4 rounded-3xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setRightPaneTab('eq')}
              className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: rightPaneTab === 'eq' ? 'var(--bg-elevated)' : 'transparent',
                color: rightPaneTab === 'eq' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Equalizer &amp; Sound
            </button>
            <button
              type="button"
              onClick={() => setRightPaneTab('skins')}
              className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: rightPaneTab === 'skins' ? 'var(--bg-elevated)' : 'transparent',
                color: rightPaneTab === 'skins' ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              Custom Skins
            </button>
          </div>

          {rightPaneTab === 'eq' ? (
            <EqualizerPanel settings={eqSettings} onChange={setEqSettings} />
          ) : (
            <SkinCustomizer skin={skin} onChange={setSkin} />
          )}
        </div>
      </main>

      {/* MOBILE ANDROID-FIRST VIEWPORT */}
      <main className="lg:hidden mx-auto max-w-2xl px-4 pt-4 pb-24 space-y-4">
        {/* Inline Non-Sticky Mini Player Strip on secondary tabs (respects 15% sticky height cap) */}
        {mobileTab !== 'player' && currentTrack && (
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border p-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setMobileTab('player')}
              className="flex min-h-[44px] flex-1 items-center gap-3 text-left min-w-0"
            >
              <img
                src={currentTrack.artworkUrl || '/icon.svg'}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-xl object-cover bg-zinc-800"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold">{currentTrack.title}</div>
                <div className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {currentTrack.artist} · {activeSoundMode.name}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--skin-accent)',
                color: 'var(--skin-accent-fg)',
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
            </button>
          </div>
        )}

        {mobileTab === 'player' && renderPlayerDeck()}

        {mobileTab === 'library' && (
          <section
            className="rounded-3xl border p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <LibraryPanel
              tracks={tracks}
              currentTrackId={currentTrackId}
              isPlaying={isPlaying}
              downloadingIds={downloadingIds}
              offlineBytes={offlineBytes}
              onSelectTrack={(t) => {
                void loadAndPlayTrack(t, true);
                setMobileTab('player');
              }}
              onDownloadOffline={handleDownloadOffline}
              onImportFiles={handleImportFiles}
              onEditTrack={setEditingTrack}
              onDeleteTrack={handleDeleteTrack}
              onExportTrack={handleExportTrack}
              onClearCache={handleClearCache}
            />
          </section>
        )}

        {mobileTab === 'discover' && (
          <section
            className="rounded-3xl border p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <DiscoverPanel
              savedTrackIds={savedTrackIds}
              downloadingIds={downloadingIds}
              onPlayPreview={(t) => {
                void loadAndPlayTrack(t, true);
                setMobileTab('player');
              }}
              onDownloadOffline={handleDownloadOffline}
            />
          </section>
        )}

        {mobileTab === 'eq' && (
          <section
            className="rounded-3xl border p-4 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="grid grid-cols-2 gap-1 rounded-xl border p-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                onClick={() => setEqSubTab('eq')}
                className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: eqSubTab === 'eq' ? 'var(--bg-elevated)' : 'transparent',
                  color: eqSubTab === 'eq' ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                EQ &amp; Sound Mode
              </button>
              <button
                type="button"
                onClick={() => setEqSubTab('skins')}
                className="min-h-[42px] rounded-lg text-xs font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: eqSubTab === 'skins' ? 'var(--bg-elevated)' : 'transparent',
                  color: eqSubTab === 'skins' ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                Custom Skins
              </button>
            </div>

            {eqSubTab === 'eq' ? (
              <EqualizerPanel settings={eqSettings} onChange={setEqSettings} />
            ) : (
              <SkinCustomizer skin={skin} onChange={setSkin} />
            )}
          </section>
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR (4 Thumb-Zone Tabs, 60px high) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
        aria-label="Primary mobile navigation"
      >
        <div className="grid h-[60px] grid-cols-4 items-center">
          {(
            [
              { id: 'player', label: 'Player', Icon: Play },
              { id: 'library', label: 'Library', Icon: Library },
              { id: 'discover', label: 'Spotify', Icon: Compass },
              { id: 'eq', label: 'EQ & Skin', Icon: Sliders },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors"
                style={{
                  color: active ? 'var(--skin-accent)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit Track Info & Artwork Picture Modal */}
      {editingTrack && (
        <TrackInfoModal
          track={editingTrack}
          onClose={() => setEditingTrack(null)}
          onSave={handleSaveTrackInfo}
        />
      )}
    </div>
  );
}
