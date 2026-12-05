// WebAudio player. Listens to the EventBus (never changes state), looks up the
// cue in cues.ts and synthesizes it. Browsers only allow audio after a user
// gesture, so the context is created on the first click / key press.

import type { Game } from '../core/game';
import { COOLDOWN, cueFor, RECIPES, type CueId } from './cues';

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<CueId, number>();
  private vol = 1;
  private unsub: (() => void) | null = null;
  /** return true to hold a cue back (the reel show replays it in time with its reveal) */
  gate: (cue: CueId) => boolean = () => false;

  constructor(volume = 1) {
    this.vol = volume;
  }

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
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8 * this.vol;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1; // audio only, not game logic
  }

  /** Listen to a game's events (replaces the previous game). */
  attach(game: Game) {
    this.unsub?.();
    const isBoss = (id: string) => !!game.reg.content.enemies.find((e) => e.id === id)?.boss;
    this.unsub = game.bus.onAny((e) => {
      const cue = cueFor(e, isBoss);
      if (cue && !this.gate(cue)) this.play(cue);
    });
  }

  play(cue: CueId) {
    const ac = this.ctx;
    if (!ac || !this.master || this.vol <= 0 || ac.state !== 'running') return;
    const now = ac.currentTime;
    const cd = COOLDOWN[cue] ?? 0.03;
    if (now - (this.last.get(cue) ?? -1) < cd) return;
    this.last.set(cue, now);
    for (const n of RECIPES[cue]) {
      const t0 = now + n.t;
      const g = ac.createGain();
      const v = n.v ?? 0.08;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);
      g.connect(this.master);
      if (n.wave === 'noise') {
        const src = ac.createBufferSource();
        src.buffer = this.noise;
        const f = ac.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = n.f;
        src.connect(f).connect(g);
        src.start(t0);
        src.stop(t0 + n.d + 0.02);
      } else {
        const o = ac.createOscillator();
        o.type = n.wave ?? 'square';
        o.frequency.setValueAtTime(n.f, t0);
        if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t0 + n.d);
        o.connect(g);
        o.start(t0);
        o.stop(t0 + n.d + 0.02);
      }
    }
  }
}
