import { EQ_FREQUENCIES, EqPreset, EqSettings, SoundModeProfile } from '@/src/types/music';

export const SOUND_MODES: SoundModeProfile[] = [
  {
    id: 'ldac',
    name: 'LDAC Hi-Res',
    subtitle: '990 kbps high-frequency detail & tight sub-bass',
    bitrateLabel: '990 kbps · 96 kHz',
    stereoWidth: 1.15,
    tubeDrive: 0,
    airShelfDb: 2.0,
    warmthDb: 1.0,
  },
  {
    id: 'hires',
    name: 'Hi-Res Direct',
    subtitle: 'Uncolored studio master reference path',
    bitrateLabel: 'Lossless · 24-bit',
    stereoWidth: 1.0,
    tubeDrive: 0,
    airShelfDb: 0.4,
    warmthDb: 0,
  },
  {
    id: 'aptx-hd',
    name: 'aptX HD',
    subtitle: 'Balanced punch and crisp vocal presence',
    bitrateLabel: '576 kbps · 48 kHz',
    stereoWidth: 1.08,
    tubeDrive: 0.04,
    airShelfDb: 1.2,
    warmthDb: 1.6,
  },
  {
    id: 'spatial',
    name: 'Spatial Wide',
    subtitle: 'Expanded stereo soundstage for headphones',
    bitrateLabel: '3D Stage · Wide',
    stereoWidth: 1.55,
    tubeDrive: 0,
    airShelfDb: 1.5,
    warmthDb: 0.5,
  },
  {
    id: 'tube',
    name: 'Tube Warmth',
    subtitle: 'Gentle analog harmonic saturation & smooth highs',
    bitrateLabel: 'Analog · Class-A',
    stereoWidth: 1.05,
    tubeDrive: 0.22,
    airShelfDb: -1.5,
    warmthDb: 2.5,
  },
  {
    id: 'aac',
    name: 'AAC Standard',
    subtitle: 'Battery-friendly clean Bluetooth profile',
    bitrateLabel: '256 kbps · 44.1 kHz',
    stereoWidth: 1.0,
    tubeDrive: 0,
    airShelfDb: 0,
    warmthDb: 0,
  },
];

export const EQ_PRESETS: EqPreset[] = [
  {
    id: 'flat',
    name: 'Flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoostDb: 0,
    trebleBoostDb: 0,
  },
  {
    id: 'bass-boost',
    name: 'Deep Bass',
    gains: [6, 5.5, 4.5, 2.5, 0.5, 0, 0, 1, 1.5, 1],
    bassBoostDb: 5,
    trebleBoostDb: 0,
  },
  {
    id: 'vocal',
    name: 'Vocal Clarity',
    gains: [-2, -1.5, -0.5, 1, 3, 4.5, 4, 2.5, 1, 0],
    bassBoostDb: 0,
    trebleBoostDb: 2,
  },
  {
    id: 'electronic',
    name: 'Electronic',
    gains: [5, 4, 2, 0, -1.5, 0.5, 2.5, 4, 4.5, 3.5],
    bassBoostDb: 4,
    trebleBoostDb: 3,
  },
  {
    id: 'rock',
    name: 'Studio Rock',
    gains: [4, 3, 1.5, -0.5, -1, 1, 3, 4, 3.5, 2.5],
    bassBoostDb: 2,
    trebleBoostDb: 2,
  },
  {
    id: 'jazz',
    name: 'Warm Jazz',
    gains: [2.5, 2, 1, 2, -0.5, 0.5, 1.5, 2.5, 2, 1.5],
    bassBoostDb: 1.5,
    trebleBoostDb: 1,
  },
  {
    id: 'late-night',
    name: 'Late Night',
    gains: [3, 2, 0.5, 0, 1.5, 2.5, 1, -1, -2, -3],
    bassBoostDb: 2,
    trebleBoostDb: 0,
  },
];

export const DEFAULT_EQ_SETTINGS: EqSettings = {
  enabled: true,
  presetId: 'flat',
  soundMode: 'ldac',
  gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  preampDb: 0,
  bassBoostDb: 0,
  trebleBoostDb: 0,
  limiterEnabled: true,
};

function makeWarmSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  if (drive <= 0.001) {
    for (let i = 0; i < samples; i++) {
      curve[i] = (i * 2) / (samples - 1) - 1;
    }
    return curve;
  }
  const k = drive * 18;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

export class AudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private bassBoostNode: BiquadFilterNode | null = null;
  private trebleBoostNode: BiquadFilterNode | null = null;
  private modeWarmthNode: BiquadFilterNode | null = null;
  private modeAirNode: BiquadFilterNode | null = null;
  private tubeShaperNode: WaveShaperNode | null = null;
  // Mid-side stereo widener nodes
  private splitterNode: ChannelSplitterNode | null = null;
  private mergerNode: ChannelMergerNode | null = null;
  private llGain: GainNode | null = null;
  private lrGain: GainNode | null = null;
  private rlGain: GainNode | null = null;
  private rrGain: GainNode | null = null;

  private compressorNode: DynamicsCompressorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private masterGainNode: GainNode | null = null;
  private currentObjectUrl: string | null = null;

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'metadata';
  }

  get element(): HTMLAudioElement {
    return this.audio;
  }

  private ensureGraph(settings: EqSettings) {
    if (this.ctx) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const source = ctx.createMediaElementSource(this.audio);
    this.sourceNode = source;

    const preamp = ctx.createGain();
    this.preampNode = preamp;

    const eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      if (idx === 0) {
        filter.type = 'lowshelf';
      } else if (idx === EQ_FREQUENCIES.length - 1) {
        filter.type = 'highshelf';
      } else {
        filter.type = 'peaking';
        filter.Q.value = 1.4;
      }
      filter.frequency.value = freq;
      filter.gain.value = 0;
      return filter;
    });
    this.eqNodes = eqNodes;

    const bassBoost = ctx.createBiquadFilter();
    bassBoost.type = 'lowshelf';
    bassBoost.frequency.value = 85;
    this.bassBoostNode = bassBoost;

    const trebleBoost = ctx.createBiquadFilter();
    trebleBoost.type = 'highshelf';
    trebleBoost.frequency.value = 9500;
    this.trebleBoostNode = trebleBoost;

    const modeWarmth = ctx.createBiquadFilter();
    modeWarmth.type = 'peaking';
    modeWarmth.frequency.value = 160;
    modeWarmth.Q.value = 0.8;
    this.modeWarmthNode = modeWarmth;

    const modeAir = ctx.createBiquadFilter();
    modeAir.type = 'highshelf';
    modeAir.frequency.value = 12000;
    this.modeAirNode = modeAir;

    const tubeShaper = ctx.createWaveShaper();
    tubeShaper.oversample = '2x';
    tubeShaper.curve = makeWarmSaturationCurve(0);
    this.tubeShaperNode = tubeShaper;

    // Stereo matrix for LDAC / Spatial Wide soundstage
    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    const llGain = ctx.createGain();
    const lrGain = ctx.createGain();
    const rlGain = ctx.createGain();
    const rrGain = ctx.createGain();
    this.splitterNode = splitter;
    this.mergerNode = merger;
    this.llGain = llGain;
    this.lrGain = lrGain;
    this.rlGain = rlGain;
    this.rrGain = rrGain;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -3;
    compressor.knee.value = 6;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    this.compressorNode = compressor;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.8;
    this.analyserNode = analyser;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 1;
    this.masterGainNode = masterGain;

    // Connect chain
    let current: AudioNode = source;
    current.connect(preamp);
    current = preamp;

    for (const node of eqNodes) {
      current.connect(node);
      current = node;
    }

    current.connect(bassBoost);
    bassBoost.connect(trebleBoost);
    trebleBoost.connect(modeWarmth);
    modeWarmth.connect(modeAir);
    modeAir.connect(tubeShaper);
    tubeShaper.connect(splitter);

    splitter.connect(llGain, 0);
    splitter.connect(lrGain, 1);
    splitter.connect(rlGain, 0);
    splitter.connect(rrGain, 1);

    llGain.connect(merger, 0, 0);
    lrGain.connect(merger, 0, 0);
    rlGain.connect(merger, 0, 1);
    rrGain.connect(merger, 0, 1);

    merger.connect(compressor);
    compressor.connect(analyser);
    analyser.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.applyEqSettings(settings);
  }

  applyEqSettings(settings: EqSettings) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const active = settings.enabled;
    const preampLinear = active ? Math.pow(10, settings.preampDb / 20) : 1;
    this.preampNode?.gain.setTargetAtTime(preampLinear, now, 0.02);

    this.eqNodes.forEach((node, idx) => {
      const targetGain = active ? (settings.gains[idx] ?? 0) : 0;
      node.gain.setTargetAtTime(targetGain, now, 0.02);
    });

    this.bassBoostNode?.gain.setTargetAtTime(active ? settings.bassBoostDb : 0, now, 0.02);
    this.trebleBoostNode?.gain.setTargetAtTime(active ? settings.trebleBoostDb : 0, now, 0.02);

    const mode = SOUND_MODES.find((m) => m.id === settings.soundMode) ?? SOUND_MODES[0];
    this.modeWarmthNode?.gain.setTargetAtTime(mode.warmthDb, now, 0.02);
    this.modeAirNode?.gain.setTargetAtTime(mode.airShelfDb, now, 0.02);

    if (this.tubeShaperNode) {
      this.tubeShaperNode.curve = makeWarmSaturationCurve(mode.tubeDrive);
    }

    // Mid-side width matrix: L' = (1+w)/2 * L + (1-w)/2 * R
    const w = mode.stereoWidth;
    const same = (1 + w) / 2;
    const cross = (1 - w) / 2;
    this.llGain?.gain.setTargetAtTime(same, now, 0.02);
    this.lrGain?.gain.setTargetAtTime(cross, now, 0.02);
    this.rlGain?.gain.setTargetAtTime(cross, now, 0.02);
    this.rrGain?.gain.setTargetAtTime(same, now, 0.02);

    if (this.compressorNode) {
      this.compressorNode.ratio.setTargetAtTime(settings.limiterEnabled ? 8 : 1, now, 0.02);
    }
  }

  setVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, vol));
    this.audio.volume = clamped;
  }

  async loadSource(src: string, isBlobUrl: boolean, settings: EqSettings) {
    if (this.currentObjectUrl && this.currentObjectUrl !== src) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    if (isBlobUrl) {
      this.currentObjectUrl = src;
    }
    this.ensureGraph(settings);
    this.audio.src = src;
    this.audio.load();
  }

  async play(settings: EqSettings) {
    this.ensureGraph(settings);
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    await this.audio.play();
  }

  pause() {
    this.audio.pause();
  }

  seek(timeSec: number) {
    if (Number.isFinite(timeSec) && timeSec >= 0) {
      this.audio.currentTime = timeSec;
    }
  }

  getFrequencyBins(out: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyserNode) return false;
    this.analyserNode.getByteFrequencyData(out);
    return true;
  }
}
