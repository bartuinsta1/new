// Demo build: the first act only, with a demo end screen. On with `npm run build:demo`
// (VITE_DEMO=1) or `?demo=1` on any build.

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const url = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;

export const DEMO: boolean = env.VITE_DEMO === '1' || url?.get('demo') === '1';
