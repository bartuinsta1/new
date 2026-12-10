// Everything the browser remembers, in one place. Each value is JSON under one
// key; reads never throw (private mode, quota, corrupt data → fallback).

import type { BugReport } from '../core/game';

export interface Settings {
  volume: number; // 0, 0.5, 1
  speed: 1 | 2 | 4;
  /** 'low' drops shadows, bloom and the hi-dpi canvas for weaker machines */
  quality: 'high' | 'low';
}

export interface SavedRun {
  report: BugReport;
  credited: number; // glory already paid out for this run
}

export const KEYS = {
  dynasty: 'reelkeep.dynasty.v1',
  hints: 'reelkeep.hints',
  settings: 'reelkeep.settings',
  run: 'reelkeep.run.v1',
  tutorial: 'reelkeep.tutorial.v1',
  howto: 'reelkeep.howto.v1',
  guide: 'reelkeep.guide.v1',
} as const;

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* play without saving */ }
}

export function loadSettings(): Settings {
  const s = load<Partial<Settings>>(KEYS.settings, {});
  // migrate the old mute flag
  const oldMute = load<unknown>('reelkeep.muted', null);
  const volume = typeof s.volume === 'number' ? Math.min(1, Math.max(0, s.volume)) : oldMute === 1 ? 0 : 1;
  const speed = s.speed === 2 || s.speed === 4 ? s.speed : 1;
  const quality = s.quality === 'low' ? 'low' : 'high';
  return { volume, speed, quality };
}
