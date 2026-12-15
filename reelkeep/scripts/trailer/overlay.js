// Trailer overlay, injected into the game page by scripts/trailer/record.cjs.
// A 1920×1080 canvas over the game: the storybook cover, paper page wipes, captions and the logo.
// Everything here is drawn by code (no images), in the game's own Grenze face.
(() => {
  const W = 1920, H = 1080;
  const stage = document.getElementById('stage');
  const ov = document.createElement('canvas');
  ov.width = W; ov.height = H;
  Object.assign(ov.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '5' });
  stage.appendChild(ov);
  const x = ov.getContext('2d');

  const cl = (v) => Math.max(0, Math.min(1, v));
  const ramp = (t, a, b) => cl((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const E = {
    out: (t) => 1 - (1 - t) ** 3,
    in: (t) => t * t * t,
    inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
    back: (t) => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
    el: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-7 * t) * Math.sin((t * 9 - 0.75) * 2.094) + 1),
  };
  const FONT = (sz, w = 800) => `${w} ${sz}px Grenze, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "WenQuanYi Zen Hei", serif`;

  // seeded noise so every frame of a sheet looks the same
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- parchment, pre-rendered once
  const paper = document.createElement('canvas');
  paper.width = W; paper.height = H;
  {
    const p = paper.getContext('2d');
    const g = p.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, '#f1e4c6'); g.addColorStop(0.7, '#e2cc9f'); g.addColorStop(1, '#bfa06c');
    p.fillStyle = g; p.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      p.fillStyle = `rgba(${rnd() < 0.5 ? '90,60,30' : '255,250,235'},${0.03 + rnd() * 0.05})`;
      p.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    p.strokeStyle = 'rgba(110,80,45,0.08)';
    for (let i = 0; i < 260; i++) { p.lineWidth = 0.5 + rnd(); p.beginPath(); const a = rnd() * W, b = rnd() * H; p.moveTo(a, b); p.lineTo(a + (rnd() - 0.5) * 90, b + (rnd() - 0.5) * 30); p.stroke(); }
  }
  // ---- leather book cover, pre-rendered
  const leather = document.createElement('canvas');
  leather.width = W; leather.height = H;
  {
    const p = leather.getContext('2d');
    const g = p.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H / 2, W * 0.75);
    g.addColorStop(0, '#7a2430'); g.addColorStop(0.6, '#55161f'); g.addColorStop(1, '#2a0a10');
    p.fillStyle = g; p.fillRect(0, 0, W, H);
    for (let i = 0; i < 14000; i++) { p.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; p.fillRect(rnd() * W, rnd() * H, 2, 2); }
    // gold frame
    p.strokeStyle = '#d9a640'; p.lineWidth = 6; p.strokeRect(60, 60, W - 120, H - 120);
    p.lineWidth = 2; p.strokeRect(84, 84, W - 168, H - 168);
    for (const [cx, cy] of [[84, 84], [W - 84, 84], [84, H - 84], [W - 84, H - 84]]) {
      p.fillStyle = '#d9a640'; p.beginPath(); p.moveTo(cx, cy - 22); p.lineTo(cx + 22, cy); p.lineTo(cx, cy + 22); p.lineTo(cx - 22, cy); p.closePath(); p.fill();
    }
  }
  // a fixed torn edge profile (0..1 → px jag)
  const jag = []; for (let i = 0; i <= 60; i++) jag.push((rnd() - 0.5) * 34 + Math.sin(i * 1.7) * 8);
  const jagAt = (y) => { const f = (y / H) * 60, i = Math.floor(f), k = f - i; return lerp(jag[i] ?? 0, jag[i + 1] ?? 0, k); };

  function tornSheet(left, right, tornLeft, tornRight) {
    x.save();
    x.beginPath();
    x.moveTo(left + (tornLeft ? jagAt(0) : 0), 0);
    for (let y = 0; y <= H; y += 18) x.lineTo(left + (tornLeft ? jagAt(y) : 0), y);
    for (let y = H; y >= 0; y -= 18) x.lineTo(right + (tornRight ? jagAt(H - y) : 0), y);
    x.closePath();
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 40;
    x.fillStyle = '#e8d6ae'; x.fill();
    x.shadowBlur = 0; x.clip();
    x.drawImage(paper, 0, 0);
    x.restore();
  }

  function text(s, px, py, size, color, align = 'center', weight = 800, stroke = 'rgba(20,10,10,0.85)', sw = 0) {
    x.font = FONT(size, weight); x.textAlign = align; x.textBaseline = 'alphabetic';
    if (sw) { x.lineJoin = 'round'; x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(s, px, py); }
    x.fillStyle = color; x.fillText(s, px, py);
  }

  function logo(cx, cy, scale, a) {
    x.save(); x.globalAlpha = a;
    x.translate(cx, cy); x.scale(scale, scale);
    x.font = FONT(190); x.textAlign = 'center';
    // gold shadow block, dark outline, red face: the game's title treatment
    x.lineJoin = 'round';
    x.strokeStyle = '#2a0a10'; x.lineWidth = 34; x.strokeText(window.__trTitle, 0, 14);
    x.fillStyle = '#d9a640'; x.fillText(window.__trTitle, 0, 14);
    x.strokeStyle = '#1a0a0c'; x.lineWidth = 18; x.strokeText(window.__trTitle, 0, 0);
    const g = x.createLinearGradient(0, -150, 0, 10); g.addColorStop(0, '#e0414d'); g.addColorStop(1, '#a3202c');
    x.fillStyle = g; x.fillText(window.__trTitle, 0, 0);
    // crown
    x.fillStyle = '#e2b24a'; x.strokeStyle = '#1a0a0c'; x.lineWidth = 8;
    x.beginPath(); x.moveTo(-70, -175); x.lineTo(-70, -235); x.lineTo(-35, -200); x.lineTo(0, -250); x.lineTo(35, -200); x.lineTo(70, -235); x.lineTo(70, -175); x.closePath(); x.stroke(); x.fill();
    x.restore();
  }

  window.__tr = {
    W, H, E, cl, ramp, lerp, x,
    clear() { x.clearRect(0, 0, W, H); },
    /** camera relative to the game camera's base (dx/dy/dz) and target (lx/ly/lz) */
    cam(dx, dy, dz, lx, ly, lz, fov) {
      const w = window.__world; const b = w.cineBase();
      w.cine = { pos: [b.pos[0] + dx, b.pos[1] + dy, b.pos[2] + dz], look: [b.look[0] + lx, b.look[1] + ly, b.look[2] + lz], fov: fov ?? b.fov, aspect: 16 / 9 };
    },
    /** soft cinematic bars and vignette */
    frame(a = 1) {
      const g = x.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(8,4,10,${0.55 * a})`);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    },
    /** lower-third caption: a big line and a smaller one; t is the shot time, a0..a1 its window */
    caption(big, small, t, a0, a1, top = false, cx = W / 2) {
      const fin = E.out(ramp(t, a0, a0 + 0.6)), fout = 1 - ramp(t, a1 - 0.5, a1);
      const a = Math.min(fin, fout); if (a <= 0) return;
      const y = top ? 130 - (1 - fin) * 30 : H - 150 + (1 - fin) * 30;
      x.save(); x.globalAlpha = a;
      if (top) {
        const g = x.createLinearGradient(0, 0, 0, 300);
        g.addColorStop(0, 'rgba(10,5,12,0.75)'); g.addColorStop(0.6, 'rgba(10,5,12,0.5)'); g.addColorStop(1, 'rgba(10,5,12,0)');
        const x0 = cx === W / 2 ? 0 : Math.max(0, cx - 560);
        x.fillStyle = g; x.fillRect(x0, 0, W - x0, 300);
      } else {
        const g = x.createLinearGradient(0, y - 150, 0, H);
        g.addColorStop(0, 'rgba(10,5,12,0)'); g.addColorStop(0.5, 'rgba(10,5,12,0.55)'); g.addColorStop(1, 'rgba(10,5,12,0.7)');
        x.fillStyle = g; x.fillRect(0, y - 150, W, H - y + 150);
      }
      text(big, cx, y, 84, '#f3e6c8', 'center', 800, 'rgba(20,8,12,0.9)', 12);
      if (small) {
        x.fillStyle = '#c9a227'; x.fillRect(cx - 120, y + 22, 240, 3);
        x.beginPath(); x.moveTo(cx, y + 14); x.lineTo(cx + 10, y + 23); x.lineTo(cx, y + 32); x.lineTo(cx - 10, y + 23); x.fill();
        text(small, cx, y + 78, 46, '#e2b24a', 'center', 600, 'rgba(20,8,12,0.9)', 8);
      }
      x.restore();
    },
    /** paper page wipe: p 0..1 covers the frame from the right; out=true uncovers it to the left */
    wipe(p, out) {
      if (p <= 0 || p >= 1 && out) return;
      const q = E.inout(cl(p));
      if (!out) tornSheet(W * (1 - q) - 40, W + 60, true, false);
      else tornSheet(-60, W * (1 - q) + 40, false, true);
    },
    /** storybook cover: open 0 = closed, 1 = fully swung away */
    cover(open, titleA = 1, sub = '') {
      const o = E.inout(cl(open));
      const ang = o * Math.PI * 0.5;
      const half = (W / 2) * Math.cos(ang);
      if (half < 2) return;
      for (const side of [-1, 1]) {
        x.save();
        x.beginPath();
        if (side < 0) x.rect(0, 0, half, H); else x.rect(W - half, 0, half, H);
        x.clip();
        // each half shows its half of the cover, squeezed toward its outer edge
        x.translate(side < 0 ? 0 : W, 0);
        x.scale(Math.cos(ang) || 0.001, 1);
        x.translate(side < 0 ? 0 : -W, 0);
        x.drawImage(leather, 0, 0);
        if (titleA > 0) {
          x.globalAlpha = titleA;
          logo(W / 2, H / 2 + 40, 1, 1);
          if (sub) text(sub, W / 2, H / 2 + 170, 54, '#e2b24a', 'center', 600, 'rgba(20,8,12,0.9)', 8);
          x.globalAlpha = 1;
        }
        x.restore();
        // shading on the swinging half
        x.fillStyle = `rgba(0,0,0,${0.55 * o})`;
        if (side < 0) x.fillRect(0, 0, half, H); else x.fillRect(W - half, 0, half, H);
      }
      // the spine
      if (o < 0.08) { x.fillStyle = 'rgba(20,6,8,0.8)'; x.fillRect(W / 2 - 3, 0, 6, H); }
    },
    logo,
    text,
    paperFull(a = 1) { x.save(); x.globalAlpha = a; x.drawImage(paper, 0, 0); x.restore(); },
    /** end card button */
    pill(label, cy, a) {
      x.save(); x.globalAlpha = a;
      x.font = FONT(56, 800);
      const w = x.measureText(label).width + 110, h = 96, x0 = W / 2 - w / 2, y0 = cy - h / 2;
      x.fillStyle = '#5a1620'; x.strokeStyle = '#d9a640'; x.lineWidth = 5;
      x.beginPath(); x.roundRect(x0, y0, w, h, 14); x.fill(); x.stroke();
      text(label, W / 2, cy + 19, 56, '#f3e6c8', 'center', 800);
      x.restore();
    },
  };
})();
