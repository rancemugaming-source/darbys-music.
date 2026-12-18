import React from 'react';
import { Check, Disc3, Palette, RotateCcw } from 'lucide-react';
import { ACCENT_SWATCHES, DEFAULT_SKIN, SKIN_PRESETS } from '@/src/lib/skins';
import { ArtDisplayStyle, BackdropStyle, SkinConfig, SkinPresetId } from '@/src/types/music';

interface SkinCustomizerProps {
  skin: SkinConfig;
  onChange: (next: SkinConfig) => void;
}

export const SkinCustomizer: React.FC<SkinCustomizerProps> = ({ skin, onChange }) => {
  const selectPreset = (presetId: SkinPresetId) => {
    const preset = SKIN_PRESETS.find((p) => p.id === presetId);
    onChange({
      ...skin,
      presetId,
      accentColor: preset ? preset.defaultAccent : skin.accentColor,
    });
  };

  const artModes: { id: ArtDisplayStyle; label: string }[] = [
    { id: 'sleeve', label: 'Album Sleeve' },
    { id: 'vinyl', label: 'Vinyl Turntable' },
    { id: 'spectrum', label: 'Live Spectrum' },
  ];

  const backdrops: { id: BackdropStyle; label: string }[] = [
    { id: 'matte', label: 'Matte' },
    { id: 'ambient', label: 'Album Glow' },
    { id: 'grain', label: 'Studio Grid' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Palette className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
          <div>
            <h2 className="font-display text-base font-bold leading-tight">Custom Player Skin</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Saved locally for offline launches
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_SKIN)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Default</span>
        </button>
      </div>

      {/* Surface Theme Presets */}
      <div>
        <div className="mb-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          Hardware Surface
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SKIN_PRESETS.map((preset) => {
            const active = skin.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectPreset(preset.id)}
                className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: active ? 'var(--skin-accent)' : 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-white/10">
                    <span className="h-full w-1/2" style={{ backgroundColor: preset.previewColors[0] }} />
                    <span className="h-full w-1/4" style={{ backgroundColor: preset.previewColors[1] }} />
                    <span className="h-full w-1/4" style={{ backgroundColor: preset.previewColors[2] }} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{preset.name}</div>
                    <div className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {preset.description}
                    </div>
                  </div>
                </div>
                {active && (
                  <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--skin-accent)' }} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accent Color Swatches + Custom Color Picker */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
            Accent Color
          </span>
          <span className="font-mono-num uppercase" style={{ color: 'var(--text-muted)' }}>
            {skin.accentColor}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_SWATCHES.map((swatch) => {
            const selected = skin.accentColor.toLowerCase() === swatch.value.toLowerCase();
            return (
              <button
                key={swatch.value}
                type="button"
                onClick={() => onChange({ ...skin, accentColor: swatch.value })}
                className="flex h-11 w-11 items-center justify-center rounded-xl border transition-transform active:scale-95"
                style={{
                  backgroundColor: swatch.value,
                  borderColor: selected ? 'var(--text-primary)' : 'transparent',
                }}
                aria-label={`Select ${swatch.label} accent color`}
                title={swatch.label}
              >
                {selected && <Check className="h-4 w-4 text-black/80" />}
              </button>
            );
          })}

          <label
            className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <input
              type="color"
              value={skin.accentColor}
              onChange={(e) => onChange({ ...skin, accentColor: e.target.value })}
              className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
              aria-label="Custom accent color picker"
            />
            <span>Custom</span>
          </label>
        </div>
      </div>

      {/* Artwork Style */}
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          <Disc3 className="h-3.5 w-3.5" />
          <span>Deck Artwork Mode</span>
        </div>
        <div
          className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {artModes.map((mode) => {
            const active = skin.artStyle === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChange({ ...skin, artStyle: mode.id })}
                className="min-h-[44px] rounded-xl px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--skin-accent)' : 'transparent',
                  color: active ? 'var(--skin-accent-fg)' : 'var(--text-secondary)',
                }}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Backdrop Finish */}
      <div>
        <div className="mb-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          Player Backdrop
        </div>
        <div
          className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {backdrops.map((b) => {
            const active = skin.backdropStyle === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onChange({ ...skin, backdropStyle: b.id })}
                className="min-h-[44px] rounded-xl px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
