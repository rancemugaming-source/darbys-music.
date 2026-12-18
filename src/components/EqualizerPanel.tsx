import React from 'react';
import { Radio, RotateCcw, ShieldCheck, Sliders } from 'lucide-react';
import { EQ_PRESETS, SOUND_MODES } from '@/src/lib/audioEngine';
import { EQ_LABELS, EqSettings, SoundModeId } from '@/src/types/music';

interface EqualizerPanelProps {
  settings: EqSettings;
  onChange: (next: EqSettings) => void;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({ settings, onChange }) => {
  const handleBandChange = (index: number, value: number) => {
    const nextGains = [...settings.gains];
    nextGains[index] = value;
    onChange({
      ...settings,
      presetId: 'custom',
      gains: nextGains,
    });
  };

  const applyPreset = (presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...settings,
      enabled: true,
      presetId: preset.id,
      gains: [...preset.gains],
      bassBoostDb: preset.bassBoostDb,
      trebleBoostDb: preset.trebleBoostDb,
    });
  };

  const selectSoundMode = (soundMode: SoundModeId) => {
    onChange({
      ...settings,
      soundMode,
    });
  };

  const resetFlat = () => {
    onChange({
      ...settings,
      enabled: true,
      presetId: 'flat',
      gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      preampDb: 0,
      bassBoostDb: 0,
      trebleBoostDb: 0,
    });
  };

  const activeMode = SOUND_MODES.find((m) => m.id === settings.soundMode) ?? SOUND_MODES[0];

  // Build SVG response curve points
  const svgWidth = 300;
  const svgHeight = 76;
  const points = settings.gains.map((g, i) => {
    const x = 12 + (i / (settings.gains.length - 1)) * (svgWidth - 24);
    const clamped = settings.enabled ? g : 0;
    const y = svgHeight / 2 - (clamped / 12) * (svgHeight * 0.38);
    return { x, y };
  });

  const pathData = points
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');

  const areaData = `${pathData} L ${points[points.length - 1].x} ${svgHeight} L ${points[0].x} ${svgHeight} Z`;

  return (
    <div className="space-y-5">
      {/* Sound Output & Codec DSP Profile */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
            <h2 className="font-display text-sm font-bold">Sound Engine &amp; Codec Mode</h2>
          </div>
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {activeMode.bitrateLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SOUND_MODES.map((mode) => {
            const active = settings.soundMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => selectSoundMode(mode.id)}
                className="flex min-h-[54px] flex-col justify-center rounded-xl border px-3 py-2 text-left transition-colors"
                style={{
                  backgroundColor: active ? 'var(--skin-accent)' : 'var(--bg-elevated)',
                  color: active ? 'var(--skin-accent-fg)' : 'var(--text-primary)',
                  borderColor: active ? 'transparent' : 'var(--border-hairline)',
                }}
              >
                <span className="text-xs font-bold leading-tight whitespace-nowrap truncate">
                  {mode.name}
                </span>
                <span
                  className="font-mono-num text-[10px] mt-0.5 truncate"
                  style={{
                    color: active ? 'var(--skin-accent-fg)' : 'var(--text-secondary)',
                    opacity: active ? 0.85 : 1,
                  }}
                >
                  {mode.bitrateLabel}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {activeMode.subtitle}
        </p>
      </div>

      <div className="h-px w-full" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* EQ Header & Power Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
          <div>
            <h2 className="font-display text-base font-bold leading-tight">10-Band Equalizer</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {settings.enabled ? 'Active DSP Chain' : 'Bypassed'} ·{' '}
              <span className="font-mono-num">±12 dB</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetFlat}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: settings.enabled ? 'var(--skin-accent)' : 'var(--bg-elevated)',
              color: settings.enabled ? 'var(--skin-accent-fg)' : 'var(--text-secondary)',
              border: settings.enabled ? 'none' : '1px solid var(--border-hairline)',
            }}
          >
            {settings.enabled ? 'EQ On' : 'EQ Off'}
          </button>
        </div>
      </div>

      {/* Preset Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {EQ_PRESETS.map((preset) => {
          const active = settings.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors border"
              style={{
                backgroundColor: active ? 'var(--skin-accent)' : 'var(--bg-elevated)',
                color: active ? 'var(--skin-accent-fg)' : 'var(--text-secondary)',
                borderColor: active ? 'transparent' : 'var(--border-hairline)',
              }}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* Frequency Curve Plot */}
      <div
        className="rounded-2xl border p-3"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-20 w-full overflow-visible">
          <defs>
            <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--skin-accent)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--skin-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line
            x1="8"
            y1={svgHeight / 2}
            x2={svgWidth - 8}
            y2={svgHeight / 2}
            stroke="var(--border-hairline)"
            strokeDasharray="3 3"
          />
          <path d={areaData} fill="url(#eqCurveFill)" />
          <path
            d={pathData}
            fill="none"
            stroke="var(--skin-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {points.map((pt, idx) => (
            <circle
              key={EQ_LABELS[idx]}
              cx={pt.x}
              cy={pt.y}
              r="3"
              fill="var(--skin-accent)"
              stroke="var(--bg-canvas)"
              strokeWidth="1.5"
            />
          ))}
        </svg>
      </div>

      {/* 10 Vertical Fader Columns */}
      <div
        className="rounded-2xl border p-3 sm:p-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          opacity: settings.enabled ? 1 : 0.55,
        }}
      >
        <div className="grid grid-cols-10 gap-1">
          {EQ_LABELS.map((label, idx) => {
            const val = settings.gains[idx] ?? 0;
            const pct = ((val + 12) / 24) * 100;
            return (
              <div key={label} className="flex flex-col items-center gap-2">
                <span
                  className="font-mono-num text-[10px] font-medium"
                  style={{ color: val !== 0 ? 'var(--skin-accent)' : 'var(--text-muted)' }}
                >
                  {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                </span>

                <div className="relative flex h-36 w-full items-center justify-center">
                  <div
                    className="pointer-events-none absolute h-32 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--skin-track)' }}
                  />
                  <div
                    className="pointer-events-none absolute top-1/2 h-[1px] w-3 -translate-y-1/2"
                    style={{ backgroundColor: 'var(--text-muted)' }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-2 w-1.5 rounded-full transition-all duration-75"
                    style={{
                      height: `${Math.max(4, pct * 0.88)}%`,
                      backgroundColor: 'var(--skin-accent)',
                      opacity: 0.75,
                    }}
                  />
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    aria-label={`${label} Hz band gain`}
                    onChange={(e) => handleBandChange(idx, parseFloat(e.target.value))}
                    className="h-32 w-8 cursor-pointer opacity-0"
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                  />
                  <div
                    className="pointer-events-none absolute h-4 w-4 rounded-full border-2 shadow"
                    style={{
                      bottom: `calc(${pct}% * 0.84 + 6px)`,
                      backgroundColor: 'var(--skin-accent)',
                      borderColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <span className="font-mono-num text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hardware Shelves: Preamp, Bass Boost, Treble, Limiter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium">Bass Boost</span>
            <span className="font-mono-num" style={{ color: 'var(--skin-accent)' }}>
              +{settings.bassBoostDb.toFixed(1)} dB
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={settings.bassBoostDb}
            onChange={(e) =>
              onChange({ ...settings, presetId: 'custom', bassBoostDb: parseFloat(e.target.value) })
            }
            className="sonara-slider w-full min-h-[32px]"
            aria-label="Bass Boost"
          />
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium">Treble Clarity</span>
            <span className="font-mono-num" style={{ color: 'var(--skin-accent)' }}>
              +{settings.trebleBoostDb.toFixed(1)} dB
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={settings.trebleBoostDb}
            onChange={(e) =>
              onChange({
                ...settings,
                presetId: 'custom',
                trebleBoostDb: parseFloat(e.target.value),
              })
            }
            className="sonara-slider w-full min-h-[32px]"
            aria-label="Treble Clarity"
          />
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium">Preamp Gain</span>
            <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
              {settings.preampDb > 0 ? `+${settings.preampDb.toFixed(1)}` : settings.preampDb.toFixed(1)} dB
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            value={settings.preampDb}
            onChange={(e) => onChange({ ...settings, preampDb: parseFloat(e.target.value) })}
            className="sonara-slider w-full min-h-[32px]"
            aria-label="Preamp Gain"
          />
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...settings, limiterEnabled: !settings.limiterEnabled })}
          className="flex min-h-[44px] items-center justify-between rounded-2xl border p-3.5 text-left transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: settings.limiterEnabled ? 'var(--skin-accent)' : 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className="h-4 w-4 shrink-0"
              style={{ color: settings.limiterEnabled ? 'var(--skin-accent)' : 'var(--text-muted)' }}
            />
            <div>
              <div className="text-xs font-semibold">Anti-Clip Limiter</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Prevents bass distortion
              </div>
            </div>
          </div>
          <span
            className="text-xs font-semibold"
            style={{ color: settings.limiterEnabled ? 'var(--skin-accent)' : 'var(--text-muted)' }}
          >
            {settings.limiterEnabled ? 'On' : 'Off'}
          </span>
        </button>
      </div>
    </div>
  );
};
