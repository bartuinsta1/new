// WebAudio player. Listens to the EventBus (never changes state), looks up the
// cue in cues.ts and synthesizes it. Browsers only allow audio after a user
// gesture, so the context is created on the first click / key press.

import type { Game } from '../core/game';
import { COOLDOWN, cueFor, RECIPES, type CueId } from './cues';
import { Ambience, hallImpulse, type Mood } from './ambience';

/**
 * Recorded sounds and music (public/ses.js + public/ses/*.mp3), loaded as a
 * plain script before the game. Every hook is optional: when the script or a
 * file is missing, the synthesized cues and ambience below play instead.
 */
interface RecordedSounds {
  kur(ctx: AudioContext, out: AudioNode, music?: AudioNode): void;
  olay(e: unknown, game: Game): void;
  /** true = played a recording, skip the synth cue */
  cal(cue: CueId): boolean;
  /** true = recorded music is on, the synth music stays silent */
  tick(mood: Mood, act: number, synth: unknown): boolean;
}
const recorded = (): RecordedSounds | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { RKSes?: RecordedSounds }).RKSes;

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musBus: GainNode | null = null;
  private mus = 1;
  private fxv = 1;
  private verb: ConvolverNode | null = null;
  private amb: Ambience | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<CueId, number>();
  private vol = 1;
  private unsub: (() => void) | null = null;
  /** return true to hold a cue back (the reel show replays it in time with its reveal) */
  gate: (cue: CueId) => boolean = () => false;

  constructor(volume = 1) {
    this.vol = volume;
  }

  /** music bus level 0..1 (recorded music + synth ambience) */
  get music() { return this.mus; }
  set music(v: number) { this.mus = v; if (this.musBus) this.musBus.gain.value = v; }
  /** sound-effect bus level 0..1 */
  get effects() { return this.fxv; }
  set effects(v: number) { this.fxv = v; if (this.sfxBus) this.sfxBus.gain.value = v; }

  get volume() { return this.vol; }
  set volume(v: number) {
    this.vol = v;
    if (this.master) this.master.gain.value = 0.8 * v;
  }

  /** Call from a user gesture. */
  unlock() {
    if (this.ctx) return void this.ctx.resume();
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.wire(this.ctx);
    if (this.sfxBus && this.musBus) try { recorded()?.kur(this.ctx, this.sfxBus, this.musBus); } catch { /* keep the synth */ }
  }

  /**
   * Mixer: everything → master → a gentle compressor → out; a send bus feeds
   * a short generated hall so hits and chimes sit in the same stone room.
   * Public so a test or a render can wire an OfflineAudioContext.
   */
  wire(ac: BaseAudioContext) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ac.destination);
    this.master = ac.createGain();
    this.master.gain.value = 0.8 * this.vol;
    this.master.connect(comp);
    this.sfxBus = ac.createGain(); this.sfxBus.gain.value = this.fxv; this.sfxBus.connect(this.master);
    this.musBus = ac.createGain(); this.musBus.gain.value = this.mus; this.musBus.connect(this.master);
    this.verb = ac.createConvolver();
    this.verb.buffer = hallImpulse(ac, 1.7);
    const wet = ac.createGain(); wet.gain.value = 0.9;
    this.verb.connect(wet).connect(this.sfxBus);
    const len = ac.sampleRate * 2;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1; // audio only, not game logic
    this.amb = new Ambience(ac, this.musBus, this.verb, this.noise);
  }

  /** Per frame: the ambience and music follow the game's mood. */
  tick(mode: Mood, act = 1) {
    const ac = this.ctx;
    if (!ac || ac.state !== 'running' || !this.amb) return;
    let rec = false;
    try { rec = !!recorded()?.tick(mode, act, this.amb); } catch { rec = false; }
    if (!rec) this.amb.update(mode, act);
  }

  /** Listen to a game's events (replaces the previous game). */
  attach(game: Game) {
    this.unsub?.();
    const isBoss = (id: string) => !!game.reg.content.enemies.find((e) => e.id === id)?.boss;
    this.unsub = game.bus.onAny((e) => {
      try { recorded()?.olay(e, game); } catch { /* sounds never break the game */ }
      const cue = cueFor(e, isBoss);
      if (cue && !this.gate(cue)) this.play(cue);
    });
  }

  play(cue: CueId) {
    const ac = this.ctx;
    if (!ac || !this.master || this.vol <= 0 || ac.state !== 'running') return;
    try { if (recorded()?.cal(cue)) return; } catch { /* fall back to the synth */ }
    this.playAt(ac, cue, ac.currentTime);
  }

  /** Synthesize one cue starting at `now` on any context (live or offline). */
  playAt(ac: BaseAudioContext, cue: CueId, now: number) {
    if (!this.master) return;
    const cd = COOLDOWN[cue] ?? 0.03;
    if (now - (this.last.get(cue) ?? -1) < cd) return;
    this.last.set(cue, now);
    for (const n of RECIPES[cue]) {
      const t0 = now + n.t;
      const g = ac.createGain();
      const v = n.v ?? 0.08;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);
      let out: AudioNode = g;
      if (n.pan) { const p = ac.createStereoPanner(); p.pan.value = n.pan; g.connect(p); out = p; }
      out.connect(this.sfxBus ?? this.master);
      if (this.verb) { const send = ac.createGain(); send.gain.value = n.rev ?? 0.15; out.connect(send).connect(this.verb); }
      if (n.wave === 'noise') {
        const src = ac.createBufferSource();
        src.buffer = this.noise;
        src.loop = true;
        const f = ac.createBiquadFilter();
        f.type = n.filt ?? 'bandpass';
        f.Q.value = n.q ?? (f.type === 'bandpass' ? 0.9 : 0.7);
        f.frequency.setValueAtTime(n.f, t0);
        if (n.to) f.frequency.exponentialRampToValueAtTime(n.to, t0 + n.d);
        src.connect(f).connect(g);
        src.start(t0, Math.random() * 1.5);
        src.stop(t0 + n.d + 0.02);
      } else {
        const o = ac.createOscillator();
        o.type = (n.wave ?? 'square') as OscillatorType;
        o.frequency.setValueAtTime(n.f, t0);
        if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t0 + n.d);
        o.connect(g);
        o.start(t0);
        o.stop(t0 + n.d + 0.02);
      }
    }
  }
}
