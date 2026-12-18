import { Track } from '@/src/types/music';

export const BUILTIN_STUDIO_TRACKS: Track[] = [
  {
    id: 'studio-rain-at-dusk',
    title: 'Rain at Dusk',
    artist: 'The Evening Shadows',
    album: 'Tape & The City',
    artworkUrl: '/src/assets/images/art_midnight_lofi_1797603200478.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000000,
    synthProfile: 'lofi',
    syncedLyrics: `[00:00.50] Raindrops trace the glass along third avenue
[00:05.20] Warm copper glow inside the corner booth
[00:10.00] Tape reels turn slow at seventy-two beats
[00:14.80] Streetlights shimmer on the wet concrete
[00:19.60] Static hums soft beneath the Rhodes chord
[00:24.40] Midnight settles over every quiet road
[00:29.20] Breathe out the noise and let the low end hold
[00:33.50] Raindrops fade as the cassette stops cold`,
  },
  {
    id: 'studio-twilight-highway',
    title: 'Twilight Highway',
    artist: 'Desert Nocturnes',
    album: 'Basalt Monolith',
    artworkUrl: '/src/assets/images/art_analog_horizon_1797603202634.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000100,
    synthProfile: 'horizon',
    syncedLyrics: `[00:00.80] Mile marker forty through the amber dust
[00:05.60] Concrete arches cool beneath the sunset rust
[00:10.40] Analog pulse rising in the open air
[00:15.20] Miles of empty asphalt without a single care
[00:20.00] Horizons stretch wider than the rearview frame
[00:24.80] Wind across the canyon whispers out your name
[00:29.60] Headlights cut silver through the violet night
[00:33.40] Rolling toward the edge of the morning light`,
  },
  {
    id: 'studio-velvet-brass',
    title: 'Velvet Brass',
    artist: 'Blue Quarter Trio',
    album: 'After Hours Session',
    artworkUrl: '/src/assets/images/art_velvet_jazz_1797603200967.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000200,
    synthProfile: 'jazz',
    syncedLyrics: `[00:00.60] Upright strings walk steady down the smoky room
[00:05.40] Brushed brass notes cutting through the velvet gloom
[00:10.20] Ride cymbal shimmers in a gentle swing
[00:15.00] Minor seventh voicings make the cellar sing
[00:19.80] Spotlight catches dust above the wooden floor
[00:24.60] Two a.m. encore behind the heavy door
[00:29.40] Fingers find the pocket on the final bar
[00:33.20] Quiet applause lingers underneath a star`,
  },
  {
    id: 'studio-basalt-tides',
    title: 'Basalt Tides',
    artist: 'Kaldur Ensemble',
    album: 'North Atlantic Drift',
    artworkUrl: '/src/assets/images/art_nordic_ambient_1797603200293.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000300,
    synthProfile: 'ambient',
    syncedLyrics: `[00:01.00] Silver fog drifts low across the black sea stack
[00:06.20] Cold swells rise softly and pull gently back
[00:11.40] Glassy water mirrors an unbroken sky
[00:16.60] Distant harmonic currents slowly pass us by
[00:21.80] Stone and salt weather through the quiet year
[00:27.00] Nothing moves faster than the tide right here
[00:32.20] Open horizon fading into silver mist`,
  },
  {
    id: 'studio-patchbay-04',
    title: 'Patchbay 04',
    artist: 'Modular Signal',
    album: 'Mother-32 Dubs',
    artworkUrl: '/src/assets/images/art_sub_bass_session_1797603203409.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000400,
    synthProfile: 'subbass',
    syncedLyrics: `[00:00.40] Braided green cables patched into the sub-oscillator
[00:05.00] Filter sweep opens like a warm resonator
[00:09.80] Thirty-one hertz chest thump on the studio floor
[00:14.60] Clock divider ticks through a sixteen-step score
[00:19.40] Push the low shelf up and feel the room breathe
[00:24.20] Emerald meters dancing underneath the sleeve
[00:29.00] Analog voltage locked inside the groove
[00:33.00] Every band balanced so the speakers move`,
  },
  {
    id: 'studio-cedar-morning',
    title: 'Cedar Morning',
    artist: 'Alder & String',
    album: 'Window Light',
    artworkUrl: '/src/assets/images/art_acoustic_dawn_1797603202301.jpg',
    durationSec: 36,
    sourceType: 'studio',
    offlineCached: false,
    addedAt: 1734500000500,
    synthProfile: 'acoustic',
    syncedLyrics: `[00:00.60] First cup steaming on the walnut grain
[00:05.50] Morning sun drying yesterday's rain
[00:10.30] Cedar wood resonates with open sixths
[00:15.10] Pages turn slowly where the shadow shifts
[00:19.90] Fingerpicked harmonies rise up the neck
[00:24.70] Dust motes floating in a golden fleck
[00:29.50] Simple wooden resonance clean and true
[00:33.40] Quiet morning melodies starting anew`,
  },
];

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export async function renderStudioTrackWav(
  profile: NonNullable<Track['synthProfile']>,
  durationSec = 36
): Promise<Blob> {
  const sampleRate = 44100;
  const ctx = new OfflineAudioContext(2, sampleRate * durationSec, sampleRate);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.75, 0);
  master.gain.setValueAtTime(0.75, durationSec - 1.2);
  master.gain.linearRampToValueAtTime(0.001, durationSec);

  const warmFilter = ctx.createBiquadFilter();
  warmFilter.type = 'lowpass';
  warmFilter.frequency.value = profile === 'lofi' ? 2800 : profile === 'ambient' ? 3200 : 6500;
  warmFilter.Q.value = 0.7;

  warmFilter.connect(master);
  master.connect(ctx.destination);

  const chordsByProfile: Record<NonNullable<Track['synthProfile']>, number[][]> = {
    lofi: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59], // Cmaj7
    ],
    horizon: [
      [45, 52, 57, 60], // Am
      [41, 48, 53, 57], // F
      [48, 55, 60, 64], // C
      [43, 50, 55, 59], // G
    ],
    jazz: [
      [50, 53, 57, 60, 64], // Dm9
      [43, 47, 53, 57, 61], // G13
      [48, 52, 55, 59, 62], // Cmaj9
      [45, 48, 52, 55, 59], // Am9
    ],
    ambient: [
      [48, 55, 62, 67], // Csus2
      [45, 52, 59, 64], // Asus2
      [41, 48, 55, 60], // Fsus2
      [43, 50, 57, 62], // Gsus2
    ],
    subbass: [
      [36, 48, 55, 60], // C minor sub
      [34, 46, 53, 58], // Bb
      [32, 44, 51, 56], // Ab
      [31, 43, 50, 55], // G
    ],
    acoustic: [
      [48, 52, 55, 60, 64], // C
      [45, 52, 57, 60, 64], // Am
      [41, 48, 53, 57, 60], // F
      [43, 47, 55, 59, 62], // G
    ],
  };

  const tempoByProfile: Record<NonNullable<Track['synthProfile']>, number> = {
    lofi: 76,
    horizon: 108,
    jazz: 92,
    ambient: 64,
    subbass: 118,
    acoustic: 84,
  };

  const bpm = tempoByProfile[profile];
  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const chords = chordsByProfile[profile];
  const totalBars = Math.ceil(durationSec / barDur);

  // Create noise buffer for subtle percussive hi-hats / snare / texture
  const noiseBuffer = ctx.createBuffer(1, sampleRate * 0.25, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  for (let bar = 0; bar < totalBars; bar++) {
    const barStart = bar * barDur;
    if (barStart >= durationSec) break;
    const chord = chords[bar % chords.length];

    // Pad / Chord voice
    chord.forEach((midi, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner();

      osc.type =
        profile === 'subbass'
          ? idx === 0
            ? 'sawtooth'
            : 'triangle'
          : profile === 'horizon'
          ? 'sawtooth'
          : profile === 'acoustic'
          ? 'triangle'
          : 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), barStart);
      if (profile === 'lofi') {
        osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 6, barStart);
      }

      panner.pan.setValueAtTime(((idx / Math.max(1, chord.length - 1)) - 0.5) * 0.55, barStart);

      const peak = idx === 0 ? 0.14 : 0.08;
      const end = Math.min(durationSec, barStart + barDur * 0.96);
      gain.gain.setValueAtTime(0.0001, barStart);
      gain.gain.linearRampToValueAtTime(peak, barStart + (profile === 'ambient' ? 0.8 : 0.08));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(warmFilter);

      osc.start(barStart);
      osc.stop(end + 0.02);
    });

    // Sub / Bass pulse per beat
    for (let beat = 0; beat < 4; beat++) {
      const t = barStart + beat * beatDur;
      if (t >= durationSec) break;

      // Bass note on beats 0 and 2 (or all 4 for subbass/horizon)
      if (beat === 0 || beat === 2 || profile === 'subbass' || profile === 'horizon') {
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bassOsc.type = profile === 'subbass' ? 'sine' : 'triangle';
        const bassMidi = chord[0] - 12;
        bassOsc.frequency.setValueAtTime(midiToFreq(bassMidi), t);

        const bassDur = beatDur * (profile === 'subbass' ? 0.75 : 1.4);
        bassGain.gain.setValueAtTime(0.0001, t);
        bassGain.gain.linearRampToValueAtTime(profile === 'subbass' ? 0.34 : 0.2, t + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(durationSec, t + bassDur));

        bassOsc.connect(bassGain);
        bassGain.connect(warmFilter);
        bassOsc.start(t);
        bassOsc.stop(Math.min(durationSec, t + bassDur + 0.02));
      }

      // Kick drum for rhythmic profiles
      if (profile !== 'ambient' && (beat === 0 || (beat === 2 && profile !== 'acoustic'))) {
        const kick = ctx.createOscillator();
        const kickGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, t);
        kick.frequency.exponentialRampToValueAtTime(42, Math.min(durationSec, t + 0.14));

        kickGain.gain.setValueAtTime(0.32, t);
        kickGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(durationSec, t + 0.22));
        kick.connect(kickGain);
        kickGain.connect(master);
        kick.start(t);
        kick.stop(Math.min(durationSec, t + 0.24));
      }

      // Snare / brush on beats 1 and 3
      if (profile !== 'ambient' && (beat === 1 || beat === 3)) {
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = profile === 'jazz' ? 3200 : 1800;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(profile === 'acoustic' ? 0.04 : 0.09, t);
        ng.gain.exponentialRampToValueAtTime(0.0001, Math.min(durationSec, t + 0.11));
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(master);
        noise.start(t);
        noise.stop(Math.min(durationSec, t + 0.12));
      }

      // Arpeggiated melody notes on eighth subdivisions
      for (let sub = 0; sub < 2; sub++) {
        const mt = t + sub * (beatDur / 2);
        if (mt >= durationSec) break;
        const noteIdx = (beat * 2 + sub + bar) % chord.length;
        const melOsc = ctx.createOscillator();
        const melGain = ctx.createGain();
        const melPan = ctx.createStereoPanner();

        melOsc.type = profile === 'acoustic' ? 'triangle' : 'sine';
        melOsc.frequency.setValueAtTime(midiToFreq(chord[noteIdx] + 12), mt);
        melPan.pan.setValueAtTime(sub === 0 ? -0.35 : 0.35, mt);

        const amp = profile === 'subbass' ? 0.07 : 0.095;
        melGain.gain.setValueAtTime(0.0001, mt);
        melGain.gain.linearRampToValueAtTime(amp, mt + 0.015);
        melGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(durationSec, mt + beatDur * 0.65));

        melOsc.connect(melGain);
        melGain.connect(melPan);
        melPan.connect(warmFilter);
        melOsc.start(mt);
        melOsc.stop(Math.min(durationSec, mt + beatDur * 0.7));
      }
    }
  }

  const rendered = await ctx.startRendering();
  return encodeWavFromAudioBuffer(rendered);
}
