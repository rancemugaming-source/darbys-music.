import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Music2 } from 'lucide-react';
import { ArtDisplayStyle } from '@/src/types/music';

interface ArtworkDisplayProps {
  artworkUrl: string;
  title: string;
  artist: string;
  isPlaying: boolean;
  artStyle: ArtDisplayStyle;
  getFrequencyBins: (out: Uint8Array<ArrayBuffer>) => boolean;
}

export const ArtworkDisplay: React.FC<ArtworkDisplayProps> = ({
  artworkUrl,
  title,
  artist,
  isPlaying,
  artStyle,
  getFrequencyBins,
}) => {
  const [imgError, setImgError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setImgError(false);
  }, [artworkUrl]);

  useEffect(() => {
    if (artStyle !== 'spectrum') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bins = new Uint8Array(64);
    let rafId = 0;

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const accent =
        getComputedStyle(document.documentElement).getPropertyValue('--skin-accent').trim() ||
        '#10B981';

      const hasData = isPlaying && !prefersReduced && getFrequencyBins(bins);
      const barCount = 32;
      const gap = 4;
      const barWidth = (width - gap * (barCount - 1)) / barCount;

      for (let i = 0; i < barCount; i++) {
        const val = hasData ? bins[i] / 255 : 0.08 + Math.sin(i * 0.45) * 0.04;
        const barHeight = Math.max(4, val * (height * 0.65));
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        ctx.fillStyle = accent;
        ctx.globalAlpha = hasData ? 0.35 + val * 0.65 : 0.3;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (isPlaying && !prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [artStyle, isPlaying, getFrequencyBins]);

  const FallbackArt = () => (
    <div
      className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
      style={{
        background:
          'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.08), transparent 60%), var(--bg-elevated)',
      }}
    >
      <Music2 className="h-12 w-12 mb-3" style={{ color: 'var(--skin-accent)' }} />
      <p className="font-display text-sm font-semibold line-clamp-2">{title}</p>
      <p className="text-xs mt-1 truncate max-w-full" style={{ color: 'var(--text-secondary)' }}>
        {artist}
      </p>
    </div>
  );

  if (artStyle === 'vinyl') {
    return (
      <div className="relative mx-auto flex aspect-square w-full max-w-[290px] items-center justify-center">
        {/* Tonearm indicator */}
        <div
          className="pointer-events-none absolute -top-2 right-4 z-20 origin-top-right transition-transform duration-500"
          style={{
            transform: isPlaying ? 'rotate(24deg)' : 'rotate(4deg)',
          }}
          aria-hidden="true"
        >
          <div className="h-24 w-1.5 rounded-full bg-zinc-400/80 shadow-md" />
          <div
            className="mx-auto -mt-1 h-3.5 w-2.5 rounded-sm"
            style={{ backgroundColor: 'var(--skin-accent)' }}
          />
        </div>

        {/* Spinning vinyl platter */}
        <div
          className={`relative flex h-[92%] w-[92%] items-center justify-center rounded-full border shadow-2xl ${
            isPlaying ? 'vinyl-spinning' : 'vinyl-paused'
          }`}
          style={{
            borderColor: 'var(--border-hairline)',
            background:
              'repeating-radial-gradient(circle at center, #111317 0px, #111317 3px, #1a1d24 4px, #111317 6px)',
          }}
        >
          <div className="relative h-[46%] w-[46%] overflow-hidden rounded-full border-2 border-black/50 shadow-inner">
            {!imgError && artworkUrl ? (
              <img
                src={artworkUrl}
                alt={`${title} by ${artist}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-zinc-800">
                <Disc3 className="h-8 w-8 text-zinc-400" />
              </div>
            )}
            <div
              className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-2xl border shadow-xl"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {!imgError && artworkUrl ? (
        <img
          src={artworkUrl}
          alt={`${title} by ${artist}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500"
          style={{ transform: isPlaying && artStyle === 'sleeve' ? 'scale(1.02)' : 'scale(1)' }}
        />
      ) : (
        <FallbackArt />
      )}

      {artStyle === 'spectrum' && (
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4">
          <canvas
            ref={canvasRef}
            width={320}
            height={140}
            className="h-28 w-full"
            aria-label="Live audio frequency spectrum"
          />
        </div>
      )}
    </div>
  );
};
