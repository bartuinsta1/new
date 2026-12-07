// Ambience and music, synthesized live with WebAudio (no files): wind under
// everything, birds by day, crickets and an owl by night, and a small
// generative tune: a drone on D and A, lute-like plucks wandering a D dorian
// scale, and a frame drum that joins when the fighting starts.

export type Mood = 'title' | 'day' | 'night' | 'assault' | 'quiet';

/** A short stone-hall reverb tail made from decaying noise (stereo). */
export function hallImpulse(ac: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const b = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // darker as it decays: a one-pole lowpass that closes over the tail
      const k = 0.55 + 0.4 * t;
      lp = lp * k + (Math.random() * 2 - 1) * (1 - k);
      d[i] = lp * (1 - t) ** 2.6 * (i < ac.sampleRate * 0.012 ? i / (ac.sampleRate * 0.012) : 1) * 2.2;
    }
  }
  return b;
}

// D dorian, D3 … D5
const SCALE = [146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];

interface MoodSet { tempo: number; drone: number; music: number; drums: number; wind: number; busy: number }
const MOODS: Record<Mood, MoodSet> = {
  title: { tempo: 64, drone: 0.03, music: 1, drums: 0, wind: 0.5, busy: 0.45 },
  day: { tempo: 72, drone: 0.022, music: 0.8, drums: 0, wind: 0.7, busy: 0.4 },
  night: { tempo: 100, drone: 0.03, music: 0.85, drums: 1, wind: 1, busy: 0.55 },
  assault: { tempo: 112, drone: 0.032, music: 0.9, drums: 1, wind: 0.8, busy: 0.6 },
  quiet: { tempo: 60, drone: 0.015, music: 0.4, drums: 0, wind: 0.6, busy: 0.25 },
};

export class Ambience {
  private music: GainNode;
  private amb: GainNode;
  private droneGain: GainNode;
  private windGain: GainNode;
  private mood: Mood | null = null;
  private set = MOODS.title;
  private nextStep = 0;
  private step = 0;
  private note = 7;
  private nextBird = 0;
  private nextCricket = 0;
  private nextOwl = 0;

  constructor(private ac: BaseAudioContext, out: AudioNode, private verb: AudioNode, private noise: AudioBuffer) {
    this.music = ac.createGain(); this.music.gain.value = 0;
    this.music.connect(out);
    const ms = ac.createGain(); ms.gain.value = 0.35; this.music.connect(ms).connect(verb);
    this.amb = ac.createGain(); this.amb.gain.value = 1;
    this.amb.connect(out);

    // drone: D2 + A2, two slightly detuned saws each, through a breathing lowpass
    this.droneGain = ac.createGain(); this.droneGain.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 0.8;
    lp.connect(this.droneGain).connect(this.music);
    for (const [f, det] of [[73.42, -6], [73.42, 5], [110, -4], [110, 7]] as const) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start();
    }
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.08;
    const lfoAmt = ac.createGain(); lfoAmt.gain.value = 120;
    lfo.connect(lfoAmt).connect(lp.frequency); lfo.start();

    // wind: looping noise through a slowly swaying bandpass
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
    this.windGain = ac.createGain(); this.windGain.gain.value = 0;
    src.connect(bp).connect(this.windGain).connect(this.amb); src.start();
    const gust = ac.createOscillator(); gust.frequency.value = 0.05;
    const gustAmt = ac.createGain(); gustAmt.gain.value = 220;
    gust.connect(gustAmt).connect(bp.frequency); gust.start();
    const sway = ac.createOscillator(); sway.frequency.value = 0.11;
    const swayAmt = ac.createGain(); swayAmt.gain.value = 0.006;
    sway.connect(swayAmt).connect(this.windGain.gain); sway.start();
  }

  update(mood: Mood, act = 1) {
    const ac = this.ac, now = ac.currentTime;
    if (mood !== this.mood) {
      this.mood = mood;
      this.set = MOODS[mood];
      this.droneGain.gain.setTargetAtTime(this.set.drone, now, 1.2);
      this.windGain.gain.setTargetAtTime(0.014 * this.set.wind, now, 1.5);
      this.music.gain.setTargetAtTime(this.set.music, now, 0.8);
      if (this.nextStep < now) this.nextStep = now + 0.1;
    }
    // music: eighth-note steps scheduled a little ahead
    while (this.nextStep < now + 0.25) {
      this.playStep(this.nextStep, act);
      this.nextStep += 30 / this.set.tempo;
      this.step++;
    }
    // ambient life
    const night = mood === 'night' || mood === 'assault';
    if (!night && now > this.nextBird) { this.bird(now + 0.05); this.nextBird = now + 3 + Math.random() * 6; }
    if (night && now > this.nextCricket) { this.cricket(now + 0.05); this.nextCricket = now + 0.6 + Math.random() * 1.6; }
    if (night && now > this.nextOwl) { if (this.nextOwl) this.owl(now + 0.05); this.nextOwl = now + 14 + Math.random() * 14; }
  }

  private playStep(t: number, act: number) {
    const s = this.set, beat = this.step % 8;
    // the lute: a wandering melody, denser when the night is on
    if (Math.random() < (beat % 2 === 0 ? s.busy + 0.2 : s.busy * 0.6)) {
      this.note = Math.max(0, Math.min(SCALE.length - 1, this.note + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]!));
      // lean back toward the middle of the range
      if (this.note > 11 && Math.random() < 0.4) this.note -= 2;
      if (this.note < 3 && Math.random() < 0.4) this.note += 2;
      this.pluck(t, SCALE[this.note]!, beat === 0 ? 0.07 : 0.05);
      // a fifth below now and then, like a second string
      if (beat === 0 && Math.random() < 0.5) this.pluck(t, SCALE[this.note]! / 1.5, 0.04);
    }
    // bass on the bar: D, or A in the second half of a phrase (act III leans darker on C)
    if (beat === 0) this.pluck(t, (this.step / 8) % 4 < 2 ? 73.42 : act >= 3 ? 65.41 : 110, 0.06, 1.6);
    if (s.drums) {
      if (beat === 0 || beat === 4) this.drum(t, 0.16);
      if (beat === 6 || (beat === 7 && Math.random() < 0.4)) this.drum(t, 0.07);
      if (beat % 2 === 1 && Math.random() < 0.5) this.rim(t);
    }
  }

  /** Plucked string: a bright attack, a quickly closing lowpass and a long tail. */
  private pluck(t: number, f: number, v: number, len = 0.9) {
    const ac = this.ac;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(Math.min(6000, f * 9), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.6), t + len * 0.6);
    lp.connect(g).connect(this.music);
    for (const [mul, type, amt] of [[1, 'triangle', 1], [2, 'sawtooth', 0.25], [3.01, 'sine', 0.12]] as const) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = f * mul;
      const og = ac.createGain(); og.gain.value = amt;
      o.connect(og).connect(lp); o.start(t); o.stop(t + len + 0.05);
    }
  }

  private drum(t: number, v: number) {
    const ac = this.ac;
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.4);
    this.noiseHit(t, 180, 'lowpass', v * 0.5, 0.12, this.music);
  }

  private rim(t: number) { this.noiseHit(t, 2600, 'bandpass', 0.025, 0.04, this.music); }

  private noiseHit(t: number, f: number, type: BiquadFilterType, v: number, d: number, to: AudioNode) {
    const ac = this.ac;
    const src = ac.createBufferSource(); src.buffer = this.noise;
    const bf = ac.createBiquadFilter(); bf.type = type; bf.frequency.value = f; bf.Q.value = 1.2;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(bf).connect(g).connect(to); src.start(t, Math.random()); src.stop(t + d + 0.02);
  }

  private tone(t: number, f: number, to: number, d: number, v: number, pan: number, wet = 0.2) {
    const ac = this.ac;
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.02, d * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    const p = ac.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.amb);
    const send = ac.createGain(); send.gain.value = wet; p.connect(send).connect(this.verb);
    o.start(t); o.stop(t + d + 0.02);
  }

  /** A small songbird: two to four quick rising chirps. */
  private bird(t: number) {
    const pan = Math.random() * 1.6 - 0.8, base = 2600 + Math.random() * 1400, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.tone(t + i * (0.09 + Math.random() * 0.05), base, base * (1.25 + Math.random() * 0.3), 0.06, 0.012, pan, 0.3);
  }

  /** A cricket: a burst of fast pulses at one pitch. */
  private cricket(t: number) {
    const pan = Math.random() * 1.8 - 0.9, f = 4200 + Math.random() * 600, n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone(t + i * 0.045, f, f * 0.98, 0.03, 0.006, pan, 0.1);
  }

  /** Far-off owl: two soft falling hoots. */
  private owl(t: number) {
    const pan = Math.random() < 0.5 ? -0.7 : 0.7;
    this.tone(t, 390, 350, 0.35, 0.02, pan, 0.6);
    this.tone(t + 0.5, 380, 330, 0.55, 0.02, pan, 0.6);
  }
}
