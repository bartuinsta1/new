// Vite turns `?inline` asset imports into base64 data URLs (kept inside the JS
// bundle, so the single-file build stays one file).
declare module '*.glb?inline' {
  const url: string;
  export default url;
}
declare module '*.webp?inline' {
  const url: string;
  export default url;
}
