import { SkinConfig, SkinPresetDefinition } from '@/src/types/music';

export const SKIN_PRESETS: SkinPresetDefinition[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Studio',
    description: 'Matte charcoal deck with emerald telemetry',
    isLight: false,
    defaultAccent: '#10B981',
    previewColors: ['#0B0D10', '#13161C', '#10B981'],
  },
  {
    id: 'tube',
    name: 'Warm Tube Amp',
    description: 'Espresso walnut finish with amber glow',
    isLight: false,
    defaultAccent: '#F59E0B',
    previewColors: ['#120E0B', '#1B1511', '#F59E0B'],
  },
  {
    id: 'nordic',
    name: 'Nordic Slate',
    description: 'Deep fjord blue with cool cyan markers',
    isLight: false,
    defaultAccent: '#38BDF8',
    previewColors: ['#091017', '#101923', '#38BDF8'],
  },
  {
    id: 'paper',
    name: 'Daylight Paper',
    description: 'Warm daylight canvas for outdoor clarity',
    isLight: true,
    defaultAccent: '#059669',
    previewColors: ['#F4F3EF', '#FFFFFF', '#059669'],
  },
  {
    id: 'walkman',
    name: 'Cassette Titanium',
    description: 'Brushed dark alloy with signal orange',
    isLight: false,
    defaultAccent: '#FB923C',
    previewColors: ['#15171C', '#1E2128', '#FB923C'],
  },
];

export const ACCENT_SWATCHES = [
  { label: 'Emerald', value: '#10B981' },
  { label: 'Amber', value: '#F59E0B' },
  { label: 'Sky', value: '#38BDF8' },
  { label: 'Coral', value: '#FB7185' },
  { label: 'Orange', value: '#FB923C' },
  { label: 'Lime', value: '#84CC16' },
];

export const DEFAULT_SKIN: SkinConfig = {
  presetId: 'obsidian',
  accentColor: '#10B981',
  artStyle: 'sleeve',
  backdropStyle: 'ambient',
};

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0B0D10';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? '#0B0D10' : '#FFFFFF';
}

export function applySkinToDocument(skin: SkinConfig) {
  const root = document.documentElement;
  root.setAttribute('data-skin', skin.presetId);
  root.style.setProperty('--skin-accent', skin.accentColor);
  root.style.setProperty('--skin-accent-fg', getContrastText(skin.accentColor));

  const preset = SKIN_PRESETS.find((p) => p.id === skin.presetId);
  if (preset?.isLight) {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta && preset) {
    themeMeta.setAttribute('content', preset.previewColors[0]);
  }
}
