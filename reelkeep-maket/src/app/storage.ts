// Everything the browser remembers, in one place. Each value is JSON under one
// key; reads never throw (private mode, quota, corrupt data → fallback).

import type { BugReport } from '../core/game';

export interface Settings {
  volume: number; // 0, 0.5, 1
  speed: 1 | 2 | 4;
  /** 'low' drops shadows, bloom and the hi-dpi canvas for weaker machines */
  quality: 'high' | 'low';
  /** separate mixer levels, 0..1 (multiplied by the master volume) */
  music: number;
  sfx: number;
  /** comfort: 0..1 multipliers for screen shake and full-screen flashes */
  shake: number;
  flash: number;
  /** action → KeyboardEvent.key (lower case for letters) */
  keys: Record<string, string>;
}

/** Rebindable actions and their default keys. */
export const DEFAULT_KEYS: Record<string, string> = {
  spin: ' ', night: 'Enter', edict: 'f', die: 'z', gamble: 'k', absorb: 'e', sell: 's', forge: 'd', pause: 'p', howto: 'h', mute: 'm',
};

export interface SavedRun {
  report: BugReport;
  credited: number; // glory already paid out for this run
}

export const KEYS = {
  dynasty: 'reelkeep-maket.dynasty.v1',
  hints: 'reelkeep-maket.hints',
  settings: 'reelkeep-maket.settings',
  run: 'reelkeep-maket.run.v1',
  tutorial: 'reelkeep-maket.tutorial.v1',
  intro: 'reelkeep-maket.intro.v1',
  history: 'reelkeep-maket.history.v1',
  codex: 'reelkeep-maket.codex.v1',
  achievements: 'reelkeep-maket.ach.v1',
  daily: 'reelkeep-maket.daily.v1',
  howto: 'reelkeep-maket.howto.v1',
  guide: 'reelkeep-maket.guide.v1',
} as const;

/**
 * Desktop build: desktop/preload.cjs exposes the save file (mirrored to Steam
 * Cloud). On start its keys are copied into localStorage; every save is written
 * through to it as well. In the browser this is absent and nothing changes.
 */
type SaveBridge = { read(): Record<string, string>; write(key: string, value: string | null): void };
const bridge = (): SaveBridge | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { reelkeepSave?: SaveBridge }).reelkeepSave);
(function hydrate() {
  const b = bridge();
  if (!b) return;
  try {
    const data = b.read();
    for (const [k, v] of Object.entries(data ?? {})) if (k.startsWith('reelkeep') && typeof v === 'string') localStorage.setItem(k, v);
    // first desktop launch after playing in this profile: push what is here up
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('reelkeep') && !(k in (data ?? {}))) b.write(k, localStorage.getItem(k));
    }
  } catch { /* play without the file */ }
})();

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  const json = value === null ? null : JSON.stringify(value);
  try {
    if (json === null) localStorage.removeItem(key);
    else localStorage.setItem(key, json);
  } catch { /* play without saving */ }
  try { bridge()?.write(key, json); } catch { /* no desktop file */ }
}

export function loadSettings(): Settings {
  const s = load<Partial<Settings>>(KEYS.settings, {});
  // migrate the old mute flag
  const oldMute = load<unknown>('reelkeep-maket.muted', null);
  const volume = typeof s.volume === 'number' ? Math.min(1, Math.max(0, s.volume)) : oldMute === 1 ? 0 : 1;
  const speed = s.speed === 2 || s.speed === 4 ? s.speed : 1;
  const quality = s.quality === 'low' ? 'low' : 'high';
  const unit = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
  const keys = { ...DEFAULT_KEYS };
  if (s.keys && typeof s.keys === 'object') for (const [a, k] of Object.entries(s.keys)) if (a in keys && typeof k === 'string' && k) keys[a] = k;
  return { volume, speed, quality, music: unit(s.music, 1), sfx: unit(s.sfx, 1), shake: unit(s.shake, 1), flash: unit(s.flash, 1), keys };
}
