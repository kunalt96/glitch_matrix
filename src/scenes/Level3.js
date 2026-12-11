import Phaser from "phaser";
import { createHero } from "./Hero";
import { sfx, toggleMute } from "../audio/audio";

const LEVEL_W = 3400;
const H = 450;
const GROUND = 410;
const ADD = Phaser.BlendModes.ADD;

const PAL = {
  red: 0xff2a4d,
  ember: 0xff7a1a,
  ice: 0x7fd4ff,
  violet: 0xb86bff,
  green: 0x00ff41,
  cyan: 0x00e5ff,
};

const PURGE_SPEED = 78; // px per second of world time
const PURGE_START = -260;

// crusher extension over one cycle: raised, fast slam, hold, slow retract
const slam = (p) => {
  if (p < 0.45) return 0;
  if (p < 0.55) {
    const u = (p - 0.45) / 0.1;
    return u * u;
  }
  if (p < 0.7) return 1;
  return 1 - (p - 0.7) / 0.3;
};

const rngFrom = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const mono = (size, color) => ({ fontFamily: "monospace", fontSize: size, color });

export default class Level3 extends Phaser.Scene {
  constructor() {
    super("Level3");
  }

  create() {
    this.worldTime = 0;
    this.meter = 100;
    this.timeMode = "play";
    this.started = false;
    this.dead = false;
    this.won = false;
    this.crushers = [];
    this.lasers = [];
    this.blinkers = [];
    this.movers = [];
    this.lastTrail = 0;
    this.lastPurgeSwap = 0;
    this.lastShake = 0;
    this.purgeJitter = 0;
    this.purgeFlip = false;
    this.tweens.timeScale = 1;

    this.physics.world.setBounds(0, 0, LEVEL_W, H);
    this.cameras.main.setBounds(0, 0, LEVEL_W, H);

    this.makeTextures();
    this.buildBackdrop();

    createHero(this);
    this.player = this.physics.add.sprite(60, 380, "hero_idle").setDepth(10);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.pLight = this.add
      .image(60, 380, "l3_light")
      .setBlendMode(ADD)
      .setDepth(7)
      .setScale(2.4)
      .setAlpha(0.35)
      .setTint(0x3affc8);

    this.buildWorld();
    this.buildPurge();
    this.buildUI();

    this.cursors = this.input.keyboard.createCursorKeys();
    const KC = Phaser.Input.Keyboard.KeyCodes;
    this.freezeKey = this.input.keyboard.addKey(KC.SPACE);
    this.shiftKey = this.input.keyboard.addKey(KC.SHIFT);
    this.rKey = this.input.keyboard.addKey(KC.R);
    this.input.keyboard.on("keydown-M", toggleMute);

    if (!this.registry.get("introSeen3")) {
      this.registry.set("introSeen3", true);
      this.showIntro();
    } else {
      this.started = true;
    }
  }

  // ======================= textures =======================

  makeTextures() {
    const canvasTex = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const t = this.textures.createCanvas(key, w, h);
      draw(t.getContext());
      t.refresh();
    };
    const gfxTex = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ add: false });
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };

    canvasTex("l3_bg", 800, H, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#03010a");
      g.addColorStop(0.5, "#12041c");
      g.addColorStop(1, "#240509");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 800, H);
      const r = ctx.createRadialGradient(400, 430, 20, 400, 430, 420);
      r.addColorStop(0, "rgba(255,42,77,0.32)");
      r.addColorStop(1, "rgba(255,42,77,0)");
      ctx.fillStyle = r;
      ctx.fillRect(0, 0, 800, H);
    });

    canvasTex("l3_vig", 800, H, (ctx) => {
      const g = ctx.createRadialGradient(400, 225, 140, 400, 225, 470);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.88)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 800, H);
    });

    canvasTex("l3_light", 256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.35, "rgba(255,255,255,0.35)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    });

    canvasTex("l3_shaft", 64, H, (ctx) => {
      const gx = ctx.createLinearGradient(0, 0, 64, 0);
      gx.addColorStop(0, "rgba(255,255,255,0)");
      gx.addColorStop(0.5, "rgba(255,255,255,0.55)");
      gx.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gx;
      ctx.fillRect(0, 0, 64, H);
      ctx.globalCompositeOperation = "destination-in";
      const gy = ctx.createLinearGradient(0, 0, 0, H);
      gy.addColorStop(0, "rgba(255,255,255,1)");
      gy.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gy;
      ctx.fillRect(0, 0, 64, H);
    });

    const tile = (key, base, panel, hi, lo, rivet) =>
      gfxTex(key, 32, 32, (g) => {
        g.fillStyle(base).fillRect(0, 0, 32, 32);
        g.fillStyle(panel).fillRect(2, 2, 28, 28);
        g.fillStyle(hi).fillRect(2, 2, 28, 1).fillRect(2, 2, 1, 28);
        g.fillStyle(lo).fillRect(2, 29, 28, 1).fillRect(29, 2, 1, 28);
        g.fillStyle(rivet);
        [[4, 4], [26, 4], [4, 26], [26, 26]].forEach(([x, y]) => g.fillRect(x, y, 2, 2));
      });
    tile("l3_tile", 0x0b0e1c, 0x161c36, 0x2a3566, 0x090b16, 0x3f4f99);
    tile("l3_tile_cy", 0x04222b, 0x0a4a5c, 0x00e5ff, 0x03212a, 0x7ff6ff);

    gfxTex("l3_hazard", 32, 32, (g) => {
      g.fillStyle(0x22060c).fillRect(0, 0, 32, 32);
      g.fillStyle(PAL.red);
      g.fillPoints([{ x: 16, y: 0 }, { x: 32, y: 0 }, { x: 0, y: 32 }, { x: 0, y: 16 }], true);
      g.fillPoints([{ x: 32, y: 16 }, { x: 32, y: 32 }, { x: 16, y: 32 }], true);
    });

    gfxTex("l3_core", 420, 420, (g) => {
      const c = 210;
      g.lineStyle(2, 0xffffff, 0.9).strokeCircle(c, c, 200);
      g.lineStyle(1, 0xffffff, 0.5).strokeCircle(c, c, 170);
      g.lineStyle(4, 0xffffff, 0.8);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc(c, c, 136, i * 1.047, i * 1.047 + 0.7);
        g.strokePath();
      }
      g.lineStyle(1, 0xffffff, 0.6);
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const r1 = i % 6 === 0 ? 176 : 186;
        g.lineBetween(c + Math.cos(a) * r1, c + Math.sin(a) * r1, c + Math.cos(a) * 198, c + Math.sin(a) * 198);
      }
      g.fillStyle(0xffffff, 0.1).fillCircle(c, c, 96);
      g.fillStyle(0xffffff, 0.35).fillCircle(c, c, 34);
    });

    const purge = (key, seed) =>
      gfxTex(key, 320, H, (g) => {
        const rnd = rngFrom(seed);
        const edge = [{ x: 0, y: 0 }];
        for (let y = 0; y <= H; y += 6 + Math.floor(rnd() * 12)) edge.push({ x: 262 + rnd() * 40, y });
        edge.push({ x: 300, y: H }, { x: 0, y: H });
        g.fillStyle(0x07000b).fillPoints(edge, true);
        const colors = [PAL.red, 0xff00aa, PAL.cyan, 0x3a0010];
        for (let i = 0; i < 26; i++) {
          const y = rnd() * H;
          const w = 20 + rnd() * 120;
          g.fillStyle(colors[Math.floor(rnd() * colors.length)], 0.2 + rnd() * 0.5).fillRect(280 - w, y, w, 2 + rnd() * 8);
        }
        const jag = edge.slice(1, -2);
        g.lineStyle(3, PAL.red, 1).strokePoints(jag, false);
        g.lineStyle(1, 0xffffff, 0.6).strokePoints(jag.map((p) => ({ x: p.x - 4, y: p.y })), false);
      });
    purge("l3_purge_a", 3);
    purge("l3_purge_b", 8);
  }

  // ======================= backdrop =======================

  buildBackdrop() {
    this.add.image(0, 0, "l3_bg").setOrigin(0).setScrollFactor(0).setDepth(-100);

    const core = this.add
      .image(540, 200, "l3_core")
      .setScrollFactor(0.06, 0)
      .setDepth(-95)
      .setBlendMode(ADD)
      .setTint(PAL.red)
      .setAlpha(0.32);
    this.tweens.add({ targets: core, angle: 360, duration: 90000, repeat: -1 });
    this.tweens.add({ targets: core, scale: { from: 1, to: 1.06 }, duration: 2400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    this.makeMonoliths("l3_m_far", 0.12, 0x0b0414, [PAL.red, 0x7a3cff], 140, 330, 5, -90);
    this.makeMonoliths("l3_m_mid", 0.3, 0x13061f, [PAL.red, PAL.ember], 100, 280, 11, -85);
    this.makeMonoliths("l3_m_near", 0.55, 0x1c0a2b, [PAL.red, PAL.cyan], 60, 200, 23, -80);

    const rnd = rngFrom(99);
    [PAL.red, 0x7a3cff, PAL.red, 0x7a3cff, PAL.ember].forEach((tint, i) => {
      const s = this.add
        .image(120 + i * 340 + rnd() * 120, 0, "l3_shaft")
        .setOrigin(0.5, 0)
        .setScrollFactor(0.4, 0)
        .setDepth(-70)
        .setBlendMode(ADD)
        .setTint(tint)
        .setAlpha(0.1)
        .setScale(3 + rnd() * 4, 1)
        .setAngle(-12 + rnd() * 24);
      this.tweens.add({
        targets: s,
        alpha: { from: 0.04, to: 0.16 },
        duration: 2500 + rnd() * 3000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });

    for (let i = 0; i < 3; i++) {
      this.add
        .image(400 + i * 500, 440, "l3_light")
        .setScrollFactor(0.3, 0)
        .setDepth(-60)
        .setBlendMode(ADD)
        .setTint(0x7a1030)
        .setAlpha(0.35)
        .setScale(7, 1.4);
    }

    for (let i = 0; i < 36; i++) {
      const m = this.add
        .rectangle(Phaser.Math.Between(0, 2800), Phaser.Math.Between(0, H), 2, 2, PAL.ember, 0.6)
        .setScrollFactor(0.8, 0)
        .setDepth(-20)
        .setBlendMode(ADD);
      this.tweens.add({
        targets: m,
        y: -10,
        x: m.x + Phaser.Math.Between(-40, 40),
        alpha: { from: 0.1, to: 0.8 },
        duration: Phaser.Math.Between(5000, 12000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 4000),
      });
    }
  }

  makeMonoliths(key, factor, bodyColor, lightColors, minH, maxH, seed, depth) {
    const width = Math.ceil(800 + (LEVEL_W - 800) * factor);
    if (!this.textures.exists(key)) {
      const rnd = rngFrom(seed);
      const g = this.make.graphics({ add: false });
      let x = 0;
      while (x < width) {
        const w = 40 + rnd() * 80;
        const h = minH + rnd() * (maxH - minH);
        g.fillStyle(bodyColor).fillRect(x, H - h, w, h);
        g.fillStyle(0xffffff, 0.05).fillRect(x, H - h, 2, h);
        const n = 1 + Math.floor(rnd() * 5);
        for (let i = 0; i < n; i++) {
          const c = lightColors[Math.floor(rnd() * lightColors.length)];
          g.fillStyle(c, 0.5 + rnd() * 0.5).fillRect(x + 6 + rnd() * (w - 14), H - h + 10 + rnd() * (h - 30), 3, 3);
        }
        if (rnd() < 0.5) {
          const sy = H - h + 20 + rnd() * (h - 60);
          g.fillStyle(lightColors[0], 0.18).fillRect(x + 4, sy, w - 8, 2);
        }
        x += w + 4 + rnd() * 18;
      }
      g.generateTexture(key, width, H);
      g.destroy();
    }
    this.add.image(0, 0, key).setOrigin(0).setScrollFactor(factor, 0).setDepth(depth);
  }

  // ======================= world building =======================

  addSolid(x, y, w, h) {
    const r = this.add.tileSprite(x, y, w, h, "l3_tile").setDepth(5);
    this.physics.add.existing(r, true);
    this.physics.add.collider(this.player, r);
    const top = y - h / 2;
    this.add.rectangle(x, top + 1, w, 2, PAL.cyan, 0.9).setBlendMode(ADD).setDepth(6);
    this.add.rectangle(x, top - 4, w, 10, PAL.cyan, 0.1).setBlendMode(ADD).setDepth(6);
  }

  addSpikes(cx, baseY, w, h = 14) {
    const g = this.add.graphics().setDepth(6);
    const glow = this.add.graphics().setDepth(5).setBlendMode(ADD);
    const n = Math.floor(w / 12);
    const x0 = cx - (n * 12) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 12;
      g.fillStyle(PAL.red).fillTriangle(x, baseY, x + 12, baseY, x + 6, baseY - h);
      glow.fillStyle(PAL.red, 0.25).fillTriangle(x - 3, baseY + 2, x + 15, baseY + 2, x + 6, baseY - h - 6);
    }
    const hit = this.add.rectangle(cx, baseY - h / 2 + 2, w, h - 2, 0xff0000, 0);
    this.physics.add.existing(hit, true);
    this.physics.add.overlap(this.player, hit, () => this.die());
  }

  addMover(cx, y, w, amp, period, off) {
    const x0 = cx + amp * Math.sin((2 * Math.PI * off) / period);
    const r = this.add.tileSprite(x0, y, w, 16, "l3_tile_cy").setDepth(6);
    this.physics.add.existing(r, true);
    this.physics.add.collider(this.player, r);
    const glow = this.add.rectangle(x0, y, w + 14, 30, PAL.cyan, 0.14).setBlendMode(ADD).setDepth(5);
    const edge = this.add.rectangle(x0, y - 7, w, 2, PAL.cyan, 1).setBlendMode(ADD).setDepth(7);
    this.add.rectangle(cx, y + 6, amp * 2 + w, 2, PAL.cyan, 0.12).setBlendMode(ADD).setDepth(3);
    this.movers.push({ r, glow, edge, cx, y, w, amp, period, off });
  }

  addBlinker(x, y, w, h, period, off, onFrac) {
    const r = this.add.tileSprite(x, y, w, h, "l3_tile_cy").setDepth(6);
    this.physics.add.existing(r, true);
    this.physics.add.collider(this.player, r);
    const outline = this.add.rectangle(x, y, w, h).setStrokeStyle(2, PAL.cyan).setDepth(7);
    const glow = this.add.rectangle(x, y, w + 16, h + 16, PAL.cyan, 0.16).setBlendMode(ADD).setDepth(5);
    this.blinkers.push({ r, outline, glow, period, off, onFrac });
  }

  addCrusher(x, period, off) {
    const w = 56;
    this.add.tileSprite(x, 12, w + 24, 24, "l3_tile").setDepth(6);
    this.add.rectangle(x, 25, w + 24, 2, PAL.red, 0.8).setBlendMode(ADD).setDepth(7);
    const shaft = this.add.rectangle(x, 24, 12, 10, 0x2a3350).setOrigin(0.5, 0).setDepth(5);
    const head = this.add.tileSprite(x, 54, w, 60, "l3_hazard").setDepth(6);
    this.physics.add.existing(head, true);
    this.physics.add.overlap(this.player, head, () => this.die());
    const lamp = this.add.circle(x, 12, 5, PAL.red, 0.9).setBlendMode(ADD).setDepth(8);
    const glow = this.add
      .image(x, 84, "l3_light")
      .setBlendMode(ADD)
      .setTint(PAL.red)
      .setScale(1.2)
      .setAlpha(0.3)
      .setDepth(5);
    this.crushers.push({ x, period, off, head, shaft, lamp, glow, slammed: false });
  }

  addLaser(x, period, off, onFrac) {
    const top = 28;
    const len = GROUND - top;
    this.add.tileSprite(x, 14, 26, 28, "l3_hazard").setDepth(6);
    this.add.tileSprite(x, GROUND - 5, 26, 10, "l3_hazard").setDepth(6);
    const cy = top + len / 2;
    const glow = this.add.rectangle(x, cy, 30, len, PAL.red, 0.18).setBlendMode(ADD).setDepth(6);
    const beam = this.add.rectangle(x, cy, 6, len, PAL.red, 0.9).setBlendMode(ADD).setDepth(7);
    const core = this.add.rectangle(x, cy, 2, len, 0xffffff, 0.95).setBlendMode(ADD).setDepth(8);
    const lamp = this.add.circle(x, 14, 4, PAL.red, 1).setBlendMode(ADD).setDepth(9);
    this.lasers.push({ x, top, len, period, off, onFrac, glow, beam, core, lamp });
  }

  buildWorld() {
    // ground
    this.addSolid(300, 430, 600, 40); // 0-600
    this.addSolid(1450, 430, 900, 40); // 1000-1900
    this.addSolid(2900, 430, 1000, 40); // 2400-3400

    // pits
    this.addSpikes(800, 446, 400); // 600-1000
    this.addSpikes(2150, 446, 500); // 1900-2400

    // moving platform across pit 1
    this.addMover(800, 418, 110, 140, 6.0, 0);

    // blinking data stones across pit 2
    this.addBlinker(1980, 392, 90, 16, 4.2, 0, 0.7);
    this.addBlinker(2110, 392, 90, 16, 4.2, 1.4, 0.7);
    this.addBlinker(2240, 392, 90, 16, 4.2, 2.8, 0.7);

    // crushers
    this.addCrusher(420, 3.6, 0);
    this.addCrusher(1150, 3.2, 0);
    this.addCrusher(1300, 3.2, 1.1);
    this.addCrusher(2500, 2.8, 0);
    this.addCrusher(2800, 2.8, 0);
    this.addCrusher(2880, 2.8, 1.4);

    // laser gates
    this.addLaser(1560, 3.0, 0, 0.5);
    this.addLaser(1720, 3.0, 1.5, 0.5);
    this.addLaser(2650, 3.4, 0, 0.55);
    this.addLaser(3050, 2.6, 0.6, 0.5);

    // exit
    const portal = this.add
      .image(3300, 380, "l3_light")
      .setBlendMode(ADD)
      .setTint(PAL.cyan)
      .setScale(1.6)
      .setAlpha(0.5)
      .setDepth(4);
    this.tweens.add({ targets: portal, scale: 2.1, alpha: 0.3, duration: 1200, yoyo: true, repeat: -1 });
    this.door = this.add.rectangle(3300, 380, 30, 60, 0x00ffff).setStrokeStyle(2, 0xffffff).setDepth(5);
    this.physics.add.existing(this.door, true);
    this.physics.add.overlap(this.player, this.door, () => this.win());

    const hint = { ...mono("13px", "#6a6f90"), align: "center" };
    this.add.text(250, 330, "HOLD SPACE: FREEZE TIME\nHOLD SHIFT: REWIND", hint).setOrigin(0.5).setDepth(3);
    this.add.text(3300, 325, "B", mono("14px", "#6a6f90")).setOrigin(0.5).setDepth(3);
  }

  // ======================= the Purge =======================

  purgeFront() {
    return PURGE_START + PURGE_SPEED * this.worldTime;
  }

  buildPurge() {
    this.purge = this.add.image(0, 0, "l3_purge_a").setOrigin(1, 0).setDepth(20);
    this.purgeGlow = this.add
      .image(0, 225, "l3_light")
      .setBlendMode(ADD)
      .setTint(PAL.red)
      .setDepth(19)
      .setScale(2.4, 4)
      .setAlpha(0.55);
    this.time.addEvent({ delay: 70, loop: true, callback: () => this.spawnEmber() });
  }

  spawnEmber() {
    if (this.dead || this.won) return;
    const front = this.purgeFront();
    const cam = this.cameras.main;
    if (front < cam.scrollX - 100 || front > cam.scrollX + 900) return;
    const e = this.add
      .rectangle(front + Phaser.Math.Between(-6, 10), Phaser.Math.Between(0, H), 3, 3, PAL.ember, 0.9)
      .setDepth(21)
      .setBlendMode(ADD);
    this.tweens.add({
      targets: e,
      x: e.x + Phaser.Math.Between(20, 90),
      y: e.y - Phaser.Math.Between(20, 90),
      alpha: 0,
      duration: Phaser.Math.Between(500, 900),
      onComplete: () => e.destroy(),
    });
  }

  // ======================= UI =======================

  buildUI() {
    this.add.image(0, 0, "l3_vig").setOrigin(0).setScrollFactor(0).setDepth(90);
    const lines = this.add.graphics().setScrollFactor(0).setDepth(100);
    lines.fillStyle(0x000000, 0.16);
    for (let y = 0; y < H; y += 4) lines.fillRect(0, y, 800, 2);

    this.modeTint = this.add
      .rectangle(400, 225, 800, 450, PAL.ice, 0)
      .setScrollFactor(0)
      .setDepth(82)
      .setBlendMode(ADD);
    this.warnRect = this.add
      .rectangle(400, 225, 800, 450, PAL.red, 0)
      .setScrollFactor(0)
      .setDepth(85)
      .setBlendMode(ADD);

    const ui = (o) => o.setScrollFactor(0).setDepth(200);
    ui(this.add.text(16, 8, "SECTOR 03 // TIME FRACTURE", mono("11px", "#ff2a4d")));
    this.meterG = ui(this.add.graphics());
    ui(this.add.text(204, 26, "TIME ENERGY", mono("11px", "#8a8fb0")));
    this.hudMode = ui(this.add.text(400, 10, ">> LIVE", mono("16px", "#00ff41"))).setOrigin(0.5, 0);
    this.hudClock = ui(this.add.text(784, 8, "T+ 0.0s", mono("14px", "#c8d0ff"))).setOrigin(1, 0);
    this.hudPurge = ui(this.add.text(784, 26, "PURGE 30m", mono("14px", "#8a8fb0"))).setOrigin(1, 0);
    ui(this.add.text(16, 432, "[SPACE] FREEZE   [SHIFT/R] REWIND   [M] MUTE", mono("11px", "#6a6f90")));

    this.spawnTear();
  }

  drawMeter() {
    const g = this.meterG;
    g.clear();
    const x = 16, y = 24, w = 180, h = 10;
    const col = this.timeMode === "freeze" ? PAL.ice : this.timeMode === "rewind" ? PAL.violet : PAL.green;
    const low = this.meter < 20 && this.timeMode === "play";
    g.fillStyle(0x000000, 0.6).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(low ? PAL.red : col, 1).fillRect(x, y, (w * this.meter) / 100, h);
    g.lineStyle(1, 0xffffff, 0.15);
    for (let i = 1; i < 10; i++) g.lineBetween(x + (w * i) / 10, y, x + (w * i) / 10, y + h);
    g.lineStyle(1, col, 0.8).strokeRect(x - 2, y - 2, w + 4, h + 4);
  }

  chamferPanel(x, y, w, h, c = 14) {
    const g = this.add.graphics();
    const pts = [
      { x: x - w / 2 + c, y: y - h / 2 },
      { x: x + w / 2, y: y - h / 2 },
      { x: x + w / 2, y: y + h / 2 - c },
      { x: x + w / 2 - c, y: y + h / 2 },
      { x: x - w / 2, y: y + h / 2 },
      { x: x - w / 2, y: y - h / 2 + c },
    ];
    g.fillStyle(0x070308, 0.94).fillPoints(pts, true);
    g.lineStyle(2, PAL.red, 1).strokePoints(pts, true);
    return g;
  }

  spawnTear() {
    if (this.dead || this.won) return;
    const rewinding = this.timeMode === "rewind";
    const n = rewinding ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const h = Phaser.Math.Between(2, rewinding ? 14 : 8);
      const col = Phaser.Utils.Array.GetRandom([PAL.red, PAL.cyan, PAL.violet]);
      const t = this.add
        .rectangle(400 + Phaser.Math.Between(-40, 40), Phaser.Math.Between(0, H), 800, h, col, rewinding ? 0.22 : 0.14)
        .setScrollFactor(0)
        .setDepth(95)
        .setBlendMode(ADD);
      this.time.delayedCall(Phaser.Math.Between(50, 110), () => t.destroy());
    }
    this.time.delayedCall(Phaser.Math.Between(900, 2600), () => this.spawnTear());
  }

  spawnDust(x, y) {
    for (let i = 0; i < 8; i++) {
      const d = this.add
        .rectangle(x + Phaser.Math.Between(-20, 20), y, 4, 4, 0xffb27a, 0.7)
        .setDepth(8)
        .setBlendMode(ADD);
      this.tweens.add({
        targets: d,
        x: d.x + Phaser.Math.Between(-60, 60),
        y: y - Phaser.Math.Between(10, 50),
        alpha: 0,
        duration: 500,
        onComplete: () => d.destroy(),
      });
    }
  }

  // ======================= time control =======================

  setTimeMode(mode) {
    this.timeMode = mode;
    const tint = mode === "freeze" ? PAL.ice : PAL.violet;
    if (mode === "play") {
      this.modeTint.setFillStyle(PAL.ice, 0);
      this.pLight.setTint(0x3affc8);
      this.hudMode.setText(">> LIVE").setColor("#00ff41");
      this.tweens.timeScale = 1;
    } else {
      const rgb = Phaser.Display.Color.IntegerToRGB(tint);
      this.modeTint.setFillStyle(tint, mode === "freeze" ? 0.1 : 0.12);
      this.pLight.setTint(tint);
      this.cameras.main.flash(120, rgb.r, rgb.g, rgb.b);
      this.hudMode
        .setText(mode === "freeze" ? "|| TIME FROZEN" : "<< REWINDING")
        .setColor(mode === "freeze" ? "#7fd4ff" : "#b86bff");
      this.tweens.timeScale = mode === "freeze" ? 0.05 : 1;
      sfx("flip");
    }
  }

  // ======================= per-frame world =======================

  updateWorld(time) {
    const t = this.worldTime;
    const b = this.player.body;
    const box = new Phaser.Geom.Rectangle(b.x + 2, b.y + 2, b.width - 4, b.height - 4);

    for (const c of this.crushers) {
      const p = ((t + c.off) % c.period) / c.period;
      const e = slam(p);
      const cy = 54 + e * 320;
      c.head.setPosition(c.x, cy);
      c.head.body.reset(c.x, cy);
      c.shaft.setSize(12, Math.max(1, cy - 54));
      c.glow.setPosition(c.x, cy + 30).setAlpha(0.2 + 0.35 * e);
      c.lamp.setAlpha(p > 0.3 && p < 0.45 ? (Math.sin(time / 40) > 0 ? 1 : 0.15) : 0.35);
      if (e >= 1 && !c.slammed) {
        c.slammed = true;
        this.spawnDust(c.x, 404);
        if (Math.abs(c.x - this.player.x) < 420) this.cameras.main.shake(110, 0.005);
      } else if (e < 0.5) {
        c.slammed = false;
      }
    }

    for (const l of this.lasers) {
      const ph = ((t + l.off) % l.period) / l.period;
      const on = ph < l.onFrac;
      const warn = !on && ph > 0.88;
      const a = on ? (Math.sin(time / 30) > 0 ? 1 : 0.6) : warn ? (Math.sin(time / 45) > 0 ? 0.4 : 0) : 0;
      l.beam.setAlpha(a);
      l.core.setAlpha(a);
      l.glow.setAlpha(a * 0.9);
      l.lamp.setAlpha(on ? 1 : warn ? 0.6 : 0.2);
      if (on && Phaser.Geom.Intersects.RectangleToRectangle(box, new Phaser.Geom.Rectangle(l.x - 3, l.top, 6, l.len))) {
        this.die();
      }
    }

    for (const k of this.blinkers) {
      const ph = ((t + k.off) % k.period) / k.period;
      const on = ph < k.onFrac;
      const warn = on && ph > k.onFrac - 0.14;
      const a = on ? (warn ? (Math.sin(time / 35) > 0 ? 1 : 0.35) : 1) : 0.14;
      k.r.body.enable = on;
      k.r.setAlpha(a);
      k.outline.setAlpha(a);
      k.glow.setAlpha(on ? a * 0.8 : 0);
    }

    for (const m of this.movers) {
      const top = m.y - 8;
      const standing =
        b.blocked.down && Math.abs(b.bottom - top) < 3 && Math.abs(this.player.x - m.r.x) < m.w / 2 + 6;
      const nx = m.cx + m.amp * Math.sin((2 * Math.PI * (t + m.off)) / m.period);
      const dx = nx - m.r.x;
      m.r.setPosition(nx, m.y);
      m.r.body.reset(nx, m.y);
      m.glow.setPosition(nx, m.y);
      m.edge.setPosition(nx, m.y - 7);
      if (standing) this.player.x += dx;
    }

    // the Purge
    const front = this.purgeFront();
    this.purge.setPosition(front + 38, this.purgeJitter);
    this.purgeGlow.setPosition(front, 225);
    if (time - this.lastPurgeSwap > 90) {
      this.lastPurgeSwap = time;
      this.purgeFlip = !this.purgeFlip;
      this.purge.setTexture(this.purgeFlip ? "l3_purge_b" : "l3_purge_a");
      this.purgeJitter = Phaser.Math.Between(-3, 3);
      this.purgeGlow.setAlpha(0.45 + Math.random() * 0.2);
    }
    if (this.player.x - 10 < front) this.die();
  }

  // ======================= flow =======================

  die() {
    if (this.dead || this.won) return;
    this.dead = true;
    this.tweens.timeScale = 1;
    sfx("death");
    this.cameras.main.shake(300, 0.025);
    this.cameras.main.flash(200, 255, 20, 50);
    this.add.text(400, 225, "SIGNAL LOST", mono("36px", "#ff2a4d")).setOrigin(0.5).setScrollFactor(0).setDepth(250);
    this.time.delayedCall(700, () => this.scene.restart());
  }

  win() {
    if (this.won || this.dead) return;
    this.won = true;
    this.tweens.timeScale = 1;
    sfx("win");
    this.player.setVelocity(0, 0);
    this.player.body.setAllowGravity(false);
    this.cameras.main.flash(300, 0, 255, 255);
    this.time.delayedCall(700, () => this.showEnd());
  }

  showIntro() {
    this.physics.pause();
    const ui = [];
    const add = (o) => {
      o.setScrollFactor(0);
      ui.push(o);
      return o;
    };
    add(this.add.rectangle(400, 225, 800, 450, 0x000000, 0.82)).setDepth(300);
    add(this.chamferPanel(400, 225, 620, 340)).setDepth(301);
    add(this.add.text(400, 82, "SECTOR 03: TIME FRACTURE", mono("24px", "#ff2a4d")).setOrigin(0.5)).setDepth(302);
    add(
      this.add
        .text(
          400,
          212,
          "The glitch is in TIME.\n\nThe PURGE is erasing this sector, and it moves with the clock.\n\nHOLD SPACE        freeze time\nHOLD SHIFT / R    rewind time\n\nBoth drain the TIME meter, which refills while time runs.\nHazards and the Purge obey the clock. You don't.\n\nReach POINT B before the Purge reaches you.",
          { ...mono("14px", "#d8e0ff"), align: "center" }
        )
        .setOrigin(0.5)
    ).setDepth(302);
    const btn = add(
      this.add
        .text(400, 350, "[ ENTER / CLICK TO START ]", mono("18px", "#ff2a4d"))
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
    ).setDepth(302);
    this.tweens.add({ targets: btn, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      this.tweens.killTweensOf(btn);
      ui.forEach((o) => o.destroy());
      this.physics.resume();
      this.started = true;
    };
    btn.on("pointerdown", close);
    this.input.keyboard.once("keydown-ENTER", close);
  }

  showEnd() {
    this.add.rectangle(400, 225, 800, 450, 0x000000, 0.85).setScrollFactor(0).setDepth(300);
    this.chamferPanel(400, 225, 560, 260).setScrollFactor(0).setDepth(301);
    this.add.text(400, 165, "SECTOR 03 CLEARED", mono("38px", "#ff2a4d")).setOrigin(0.5).setScrollFactor(0).setDepth(302);
    const soon = this.add
      .text(400, 225, "LEVEL 4: UNLOCKING SOON...", mono("22px", "#00e5ff"))
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(302);
    this.tweens.add({ targets: soon, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    const back = this.add
      .text(400, 290, "[ BACK TO MENU ]", mono("20px", "#00ff41"))
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(302)
      .setInteractive({ useHandCursor: true });
    back.once("pointerdown", () => this.scene.start("Menu"));
  }

  // ======================= main loop =======================

  update(time, delta) {
    this.drawMeter();
    if (!this.started || this.dead || this.won) return;
    const dt = Math.min(delta, 50) / 1000;

    // --- time control ---
    const wantRewind = this.shiftKey.isDown || this.rKey.isDown;
    const wantFreeze = this.freezeKey.isDown;
    const pressed =
      Phaser.Input.Keyboard.JustDown(this.freezeKey) ||
      Phaser.Input.Keyboard.JustDown(this.shiftKey) ||
      Phaser.Input.Keyboard.JustDown(this.rKey);
    const canUse = this.timeMode === "play" ? this.meter > 8 : this.meter > 0;
    if (pressed && !canUse) sfx("deny");

    let mode = "play";
    if (canUse) mode = wantRewind ? "rewind" : wantFreeze ? "freeze" : "play";
    if (mode !== this.timeMode) this.setTimeMode(mode);

    if (mode === "play") {
      this.worldTime += dt;
      this.meter = Math.min(100, this.meter + 18 * dt);
    } else if (mode === "freeze") {
      this.meter = Math.max(0, this.meter - 28 * dt);
    } else {
      this.worldTime = Math.max(0, this.worldTime - dt);
      this.meter = Math.max(0, this.meter - 42 * dt);
    }

    this.updateWorld(time);
    if (this.dead) return;

    // --- player ---
    const { left, right, up } = this.cursors;
    if (left.isDown) {
      this.player.setVelocityX(-200);
      this.player.setFlipX(true);
    } else if (right.isDown) {
      this.player.setVelocityX(200);
      this.player.setFlipX(false);
    } else {
      this.player.setVelocityX(0);
    }
    if (this.player.x < 14) this.player.x = 14;

    const onSurface = this.player.body.blocked.down;
    if (up.isDown && onSurface) {
      this.player.setVelocityY(-450);
      sfx("jump");
    }

    if (!onSurface) {
      this.player.anims.stop();
      this.player.setTexture("hero_jump");
    } else if (left.isDown || right.isDown) {
      this.player.anims.play("run", true);
    } else {
      this.player.anims.stop();
      this.player.setTexture("hero_idle");
    }

    this.pLight.setPosition(this.player.x, this.player.y);

    if (mode !== "play" && time - this.lastTrail > (mode === "rewind" ? 45 : 90)) {
      this.lastTrail = time;
      const ghost = this.add
        .image(this.player.x, this.player.y, this.player.texture.key)
        .setFlipX(this.player.flipX)
        .setTint(mode === "rewind" ? PAL.violet : PAL.ice)
        .setAlpha(0.5)
        .setDepth(9);
      this.tweens.add({ targets: ghost, alpha: 0, duration: 320, onComplete: () => ghost.destroy() });
    }

    // --- HUD and Purge proximity ---
    const front = this.purgeFront();
    const gap = Math.max(0, Math.round((this.player.x - front) / 10));
    this.hudClock.setText(`T+ ${this.worldTime.toFixed(1)}s`);
    this.hudPurge.setText(`PURGE ${gap}m`).setColor(gap < 25 ? "#ff2a4d" : "#8a8fb0");

    const near = Phaser.Math.Clamp(1 - (this.player.x - front) / 420, 0, 1);
    this.warnRect.setFillStyle(PAL.red, near * 0.22 * (0.7 + 0.3 * Math.sin(time / 90)));
    if (near > 0.55 && time - this.lastShake > 140) {
      this.lastShake = time;
      this.cameras.main.shake(120, 0.002 + 0.004 * near);
    }

    if (this.player.y > H + 100) this.die();
  }
}