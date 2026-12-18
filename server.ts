import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_AUDIO_HOST_SUFFIXES = [
  '.mzstatic.com',
  'audio-ssl.itunes.apple.com',
  'p.scdn.co',
  '.scdn.co',
];

function isAllowedAudioHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_AUDIO_HOST_SUFFIXES.some(
    (suffix) => lower === suffix.replace(/^\./, '') || lower.endsWith(suffix)
  );
}

interface ItunesResult {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
}

interface LrcLibItem {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

async function searchItunes(term: string, limit = 12) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new Error(`Catalog lookup failed (${resp.status})`);
  }
  const data = (await resp.json()) as { results?: ItunesResult[] };
  return (data.results ?? [])
    .filter((item) => item.trackName && item.artistName && item.previewUrl)
    .map((item) => ({
      id: `itunes-${item.trackId ?? Math.random().toString(36).slice(2, 9)}`,
      title: item.trackName ?? 'Unknown Track',
      artist: item.artistName ?? 'Unknown Artist',
      album: item.collectionName ?? 'Single',
      artworkUrl: (item.artworkUrl100 ?? '').replace('100x100bb', '600x600bb'),
      previewUrl: item.previewUrl ?? '',
      durationSec: 30,
      fullDurationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 180,
    }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/search-tracks', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 150) {
      res.status(400).json({ error: 'Provide a valid search query.' });
      return;
    }

    try {
      const tracks = await searchItunes(q, 15);
      res.json({ tracks });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to search tracks.',
        tracks: [],
      });
    }
  });

  app.get('/api/resolve-spotify', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Spotify URL is required.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL format.' });
      return;
    }

    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('spotify.com')) {
      res.status(400).json({ error: 'Please paste a valid open.spotify.com link.' });
      return;
    }

    try {
      const oembedResp = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(parsed.toString())}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!oembedResp.ok) {
        res.status(404).json({ error: 'Spotify link could not be resolved.' });
        return;
      }

      const oembed = (await oembedResp.json()) as {
        title?: string;
        thumbnail_url?: string;
        provider_name?: string;
      };

      const rawTitle = (oembed.title ?? 'Spotify Track').trim();
      let cleanTitle = rawTitle;
      let guessedArtist = '';

      // Try fetching OpenGraph description for artist info when available
      try {
        const pageResp = await fetch(parsed.toString(), {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SonaraBot/1.0)' },
          signal: AbortSignal.timeout(6000),
        });
        if (pageResp.ok) {
          const html = await pageResp.text();
          const descMatch = html.match(/<meta\s+(?:name|property)="og:description"\s+content="([^"]+)"/i);
          if (descMatch?.[1]) {
            const parts = descMatch[1].split('·').map((s) => s.trim());
            if (parts[0]) {
              guessedArtist = parts[0];
            }
          }
        }
      } catch {
        // Metadata fallback handled below
      }

      const queryTerm = guessedArtist ? `${cleanTitle} ${guessedArtist}` : cleanTitle;
      let matchedTracks: Awaited<ReturnType<typeof searchItunes>> = [];
      try {
        matchedTracks = await searchItunes(queryTerm, 5);
      } catch {
        matchedTracks = [];
      }

      const bestMatch = matchedTracks[0];

      res.json({
        track: {
          id: `spotify-${Date.now()}`,
          title: bestMatch?.title || cleanTitle,
          artist: guessedArtist || bestMatch?.artist || 'Spotify Catalog',
          album: bestMatch?.album || 'Spotify Import',
          artworkUrl: oembed.thumbnail_url || bestMatch?.artworkUrl || '',
          previewUrl: bestMatch?.previewUrl || '',
          durationSec: bestMatch?.durationSec || 30,
          sourceUrl: parsed.toString(),
          drmNotice:
            'Spotify streams are DRM-protected and cannot be downloaded as full MP3s. Play and cache the official 30s preview below, or import local audio files for full-length offline playback.',
        },
        related: matchedTracks,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to reach Spotify.',
      });
    }
  });

  app.get('/api/proxy-audio', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Audio URL required.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid audio URL.' });
      return;
    }

    if (parsed.protocol !== 'https:' || !isAllowedAudioHost(parsed.hostname)) {
      res.status(403).json({ error: 'Host not permitted for audio proxy.' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Audio stream unavailable.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mp4';
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', buffer.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Audio proxy download failed.',
      });
    }
  });

  app.get('/api/lyrics', async (req, res) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Track title is required.' });
      return;
    }

    try {
      const params = new URLSearchParams({
        track_name: title,
      });
      if (artist) {
        params.set('artist_name', artist);
      }

      const getResp = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
        headers: { 'User-Agent': 'SonaraMusicPlayer/1.0 (https://sonara.app)' },
        signal: AbortSignal.timeout(8000),
      });

      if (getResp.ok) {
        const item = (await getResp.json()) as LrcLibItem;
        if (item.syncedLyrics || item.plainLyrics) {
          res.json({
            syncedLyrics: item.syncedLyrics ?? null,
            plainLyrics: item.plainLyrics ?? null,
            source: 'lrclib',
          });
          return;
        }
      }

      const searchQuery = artist ? `${title} ${artist}` : title;
      const searchResp = await fetch(
        `https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`,
        {
          headers: { 'User-Agent': 'SonaraMusicPlayer/1.0 (https://sonara.app)' },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (searchResp.ok) {
        const results = (await searchResp.json()) as LrcLibItem[];
        const best = results.find((r) => r.syncedLyrics) ?? results.find((r) => r.plainLyrics);
        if (best) {
          res.json({
            syncedLyrics: best.syncedLyrics ?? null,
            plainLyrics: best.plainLyrics ?? null,
            source: 'lrclib',
          });
          return;
        }
      }

      res.json({ syncedLyrics: null, plainLyrics: null, source: null });
    } catch {
      res.json({ syncedLyrics: null, plainLyrics: null, source: null });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sonara server running on http://0.0.0.0:${port}`);
  });
}

startServer();
