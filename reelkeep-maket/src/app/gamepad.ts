// Gamepad / Steam Deck: a virtual cursor plus button shortcuts. The left stick
// or D-pad moves a cursor over the 480×270 logical screen; A clicks where it
// points, B is Escape, X spins, Y starts the night / uses the edict, Start
// pauses, Select opens the how-to book, LB/RB change the night speed, the
// right stick scrolls pages. Uses the standard mapping (Xbox layout).

export interface PadHooks {
  /** move the pointer (logical px) */
  move(x: number, y: number): void;
  /** click at the pointer */
  click(x: number, y: number): void;
  /** a key the game already understands ('Escape', ' ', 'Enter', 'p', 'h', 'f', 'z'...) */
  key(k: string): void;
  /** page scroll, rows */
  scroll(dy: number): void;
  /** true when a pad was used last (draw the cursor) */
}

const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

export class Gamepads {
  x = 240;
  y = 200;
  /** seconds since the pad last moved or pressed something (the cursor hides after a while) */
  idle = 99;
  active = false;
  private prev: boolean[] = [];
  private repeat = 0;
  private scrollAcc = 0;

  constructor(private hooks: PadHooks, private keys: () => Record<string, string>) {}

  /** Call once per frame. */
  update(dt: number) {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find((g) => g && g.connected);
    this.idle += dt;
    if (!p) { this.active = false; return; }
    const btn = (i: number) => !!p.buttons[i]?.pressed;
    const pressed = (i: number) => btn(i) && !this.prev[i];
    // left stick: analog cursor, faster the further it is pushed
    const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
    const lx = dz(p.axes[0] ?? 0), ly = dz(p.axes[1] ?? 0);
    let moved = false;
    if (lx || ly) {
      const sp = 260 * dt;
      this.x = Math.min(479, Math.max(0, this.x + lx * Math.abs(lx) * sp * 1.4));
      this.y = Math.min(269, Math.max(0, this.y + ly * Math.abs(ly) * sp * 1.4));
      moved = true;
    }
    // D-pad: fine steps with key-repeat
    const dirs: [number, number, number][] = [[B.UP, 0, -1], [B.DOWN, 0, 1], [B.LEFT, -1, 0], [B.RIGHT, 1, 0]];
    const held = dirs.filter(([i]) => btn(i));
    if (held.length) {
      this.repeat -= dt;
      const fresh = held.some(([i]) => !this.prev[i]);
      if (fresh || this.repeat <= 0) {
        for (const [, dx, dy] of held) { this.x = Math.min(479, Math.max(0, this.x + dx * 8)); this.y = Math.min(269, Math.max(0, this.y + dy * 8)); }
        this.repeat = fresh ? 0.3 : 0.06;
        moved = true;
      }
    }
    if (moved) { this.hooks.move(this.x, this.y); this.touch(); }
    // right stick: scroll
    const ry = dz(p.axes[3] ?? 0);
    if (ry) { this.scrollAcc += ry * dt * 8; while (Math.abs(this.scrollAcc) >= 1) { const s = Math.sign(this.scrollAcc); this.hooks.scroll(s); this.scrollAcc -= s; } this.touch(); }
    const k = this.keys();
    const map: [number, () => void][] = [
      [B.A, () => this.hooks.click(this.x, this.y)],
      [B.B, () => this.hooks.key('Escape')],
      [B.X, () => this.hooks.key(k.spin ?? ' ')],
      [B.Y, () => this.hooks.key(k.night ?? 'Enter')],
      [B.START, () => this.hooks.key(k.pause ?? 'p')],
      [B.SELECT, () => this.hooks.key(k.howto ?? 'h')],
      [B.LB, () => this.hooks.key(k.die ?? 'z')],
      [B.RB, () => this.hooks.key(k.edict ?? 'f')],
      [B.LT, () => this.hooks.key(k.forge ?? 'd')],
      [B.RT, () => this.hooks.key(k.sell ?? 's')],
    ];
    for (const [i, fn] of map) if (pressed(i)) { fn(); this.touch(); }
    this.prev = p.buttons.map((b) => b.pressed);
  }

  private touch() { this.idle = 0; this.active = true; }

  /** The pad cursor: a gold diamond pointer, drawn while the pad is in use. */
  draw(x: CanvasRenderingContext2D) {
    if (!this.active || this.idle > 6) return;
    const a = Math.min(1, (6 - this.idle) / 0.5);
    x.save();
    x.globalAlpha = a;
    x.translate(Math.round(this.x), Math.round(this.y));
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 9); x.lineTo(2.6, 6.6); x.lineTo(5, 11); x.lineTo(6.6, 10.2); x.lineTo(4.4, 5.8); x.lineTo(7.6, 5.6); x.closePath();
    x.fillStyle = '#f3e9d2'; x.fill();
    x.lineWidth = 1; x.strokeStyle = '#0b080c'; x.stroke();
    x.restore();
  }
}
