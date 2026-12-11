import Phaser from "phaser";
import { createHero } from "./Hero.js";
import { sfx, toggleMute } from "../audio/audio.js";

const LEVEL_W = 2800;
const H = 450;

const COLORS = {
    neutral: { fill: 0x0a3d1a, edge: 0x00ff41, css: "#00ff41" },
    cyan: { fill: 0x063a4a, edge: 0x00e5ff, css: "#00e5ff" },
    magenta: { fill: 0x4a0640, edge: 0xff2bd6, css: "#ff2bd6" },
};
const ADD = Phaser.BlendModes.ADD;

export default class Level2 extends Phaser.Scene {
    constructor() {
        super("Level2");
    }

    create() {
        this.phase = "cyan";
        this.started = false;
        this.dead = false;
        this.won = false;
        this.lastShift = 0;
        this.blocks = [];

        this.physics.world.setBounds(0, 0, LEVEL_W, H);
        this.cameras.main.setBounds(0, 0, LEVEL_W, H);

        this.buildBackdrop();

        createHero(this);
        this.player = this.physics.add.sprite(60, 380, "hero_idle").setDepth(10);
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.playerGlow = this.add.circle(60, 380, 28, COLORS.cyan.edge, 0.18).setBlendMode(ADD).setDepth(4);

        this.buildWorld();
        this.applyPhase();

        this.cursors = this.input.keyboard.createCursorKeys();
        this.shiftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.input.keyboard.on("keydown-M", toggleMute);

        // UI layer
        this.add.image(0, 0, "l2_vig").setOrigin(0).setScrollFactor(0).setDepth(90);
        const lines = this.add.graphics().setScrollFactor(0).setDepth(100);
        lines.fillStyle(0x000000, 0.16);
        for (let y = 0; y < H; y += 4) lines.fillRect(0, y, 800, 2);

        this.phaseTint = this.add
            .rectangle(400, 225, 800, 450, COLORS.cyan.edge, 0.07)
            .setScrollFactor(0)
            .setDepth(80)
            .setBlendMode(ADD);

        this.hud = this.add
            .text(16, 12, "PHASE: CYAN", { fontFamily: "monospace", fontSize: "16px", color: COLORS.cyan.css })
            .setScrollFactor(0)
            .setDepth(200);
        this.add
            .text(16, 432, "[SPACE] SHIFT   [M] MUTE", { fontFamily: "monospace", fontSize: "12px", color: "#0a8a2a" })
            .setScrollFactor(0)
            .setDepth(200);

        // occasional ambient glitch
        this.time.addEvent({
            delay: 5000,
            loop: true,
            callback: () => {
                if (this.started && !this.dead && !this.won) this.cameras.main.shake(70, 0.004);
            },
        });

        if (!this.registry.get("introSeen2")) {
            this.registry.set("introSeen2", true);
            this.showIntro();
        } else {
            this.started = true;
        }
    }

    // ---------- visuals ----------

    buildBackdrop() {
        if (!this.textures.exists("l2_bg")) {
            const t = this.textures.createCanvas("l2_bg", 800, H);
            const ctx = t.getContext();
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, "#07021a");
            g.addColorStop(0.55, "#0b0b2e");
            g.addColorStop(1, "#02201a");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 800, H);
            t.refresh();
        }
        if (!this.textures.exists("l2_vig")) {
            const t = this.textures.createCanvas("l2_vig", 800, H);
            const ctx = t.getContext();
            const g = ctx.createRadialGradient(400, 225, 160, 400, 225, 480);
            g.addColorStop(0, "rgba(0,0,0,0)");
            g.addColorStop(1, "rgba(0,0,0,0.8)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 800, H);
            t.refresh();
        }
        this.add.image(0, 0, "l2_bg").setOrigin(0).setScrollFactor(0).setDepth(-100);

        this.makeTowers("l2_far", 0.2, 0x0d1236, 0x4a5cff, 90, 230, 7);
        this.makeTowers("l2_near", 0.45, 0x141a4f, 0xff2bd6, 60, 190, 13);

        // floating motes
        const colors = [0x00ff41, 0x00e5ff, 0xff2bd6];
        for (let i = 0; i < 40; i++) {
            const m = this.add
                .rectangle(Phaser.Math.Between(0, 2000), Phaser.Math.Between(0, H), 3, 3, Phaser.Utils.Array.GetRandom(colors), 0.5)
                .setScrollFactor(0.6, 0)
                .setDepth(-30)
                .setBlendMode(ADD);
            this.tweens.add({
                targets: m,
                y: -10,
                alpha: { from: 0.1, to: 0.7 },
                duration: Phaser.Math.Between(6000, 14000),
                repeat: -1,
            });
        }
    }

    makeTowers(key, factor, bodyColor, windowColor, minH, maxH, seed) {
        const width = Math.ceil(800 + (LEVEL_W - 800) * factor);
        if (!this.textures.exists(key)) {
            let s = seed;
            const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
            const g = this.make.graphics({ add: false });
            let x = 0;
            while (x < width) {
                const w = 36 + rnd() * 54;
                const h = minH + rnd() * (maxH - minH);
                g.fillStyle(bodyColor).fillRect(x, H - h, w, h);
                for (let wy = H - h + 8; wy < H - 10; wy += 12) {
                    for (let wx = x + 6; wx < x + w - 8; wx += 10) {
                        if (rnd() < 0.18) g.fillStyle(windowColor, 0.5 + rnd() * 0.4).fillRect(wx, wy, 4, 5);
                    }
                }
                x += w + 6 + rnd() * 10;
            }
            g.generateTexture(key, width, H);
            g.destroy();
        }
        this.add
            .image(0, 0, key)
            .setOrigin(0)
            .setScrollFactor(factor, 0)
            .setDepth(-80 + Math.round(factor * 10));
    }

    // ---------- world building ----------

    addBlock(kind, x, y, w, h) {
        const c = COLORS[kind];
        const glow = this.add.rectangle(x, y, w + 12, h + 12, c.edge, 0.16).setBlendMode(ADD).setDepth(4);
        const r = this.add.rectangle(x, y, w, h, c.fill).setStrokeStyle(2, c.edge).setDepth(5);
        this.physics.add.existing(r, true);
        this.physics.add.collider(this.player, r);
        this.blocks.push({ kind, r, glow });
    }

    addSpikes(cx, baseY, w, h = 14) {
        const g = this.add.graphics().setDepth(6);
        const glow = this.add.graphics().setDepth(5).setBlendMode(ADD);
        const n = Math.floor(w / 12);
        const x0 = cx - (n * 12) / 2;
        for (let i = 0; i < n; i++) {
            const x = x0 + i * 12;
            g.fillStyle(0xff2a4d).fillTriangle(x, baseY, x + 12, baseY, x + 6, baseY - h);
            glow.fillStyle(0xff2a4d, 0.25).fillTriangle(x - 3, baseY + 2, x + 15, baseY + 2, x + 6, baseY - h - 6);
        }
        const hit = this.add.rectangle(cx, baseY - h / 2 + 2, w, h - 2, 0xff0000, 0);
        this.physics.add.existing(hit, true);
        this.physics.add.overlap(this.player, hit, () => this.die());
    }

    buildWorld() {
        // neutral ground
        this.addBlock("neutral", 200, 430, 400, 40); // 0-400
        this.addBlock("neutral", 850, 430, 300, 40); // 700-1000
        this.addBlock("neutral", 2250, 430, 1100, 40); // 1700-2800

        // pit 1: magenta bridge
        this.addBlock("magenta", 550, 418, 300, 16);

        // pit 2: phase stairs and a green ledge
        this.addBlock("cyan", 1100, 340, 120, 16);
        this.addBlock("magenta", 1260, 270, 120, 16);
        this.addBlock("cyan", 1420, 200, 120, 16);
        this.addBlock("neutral", 1620, 200, 160, 16);

        // wall corridor
        this.addBlock("cyan", 1950, 280, 24, 260);
        this.addBlock("magenta", 2230, 280, 24, 260);
        this.addBlock("cyan", 2510, 280, 24, 260);

        // hazards
        this.addSpikes(550, 446, 300); // pit 1
        this.addSpikes(1350, 446, 700); // pit 2
        this.addSpikes(2090, 410, 72);
        this.addSpikes(2370, 410, 72);

        // exit door (point B)
        this.add.rectangle(2700, 380, 54, 84, 0x00ffff, 0.18).setBlendMode(ADD).setDepth(4);
        this.door = this.add.rectangle(2700, 380, 30, 60, 0x00ffff).setStrokeStyle(2, 0xffffff).setDepth(5);
        this.physics.add.existing(this.door, true);
        this.physics.add.overlap(this.player, this.door, () => this.win());

        // hint near the first pit
        // const hint = { fontFamily: "monospace", fontSize: "14px", color: "#0a8a2a" };
        // this.add.text(300, 350, "SPACE: SHIFT PHASE", hint).setOrigin(0.5);
        // this.add.text(2700, 325, "B", hint).setOrigin(0.5);
    }

    // ---------- phase shift ----------

    applyPhase() {
        this.blocks.forEach(({ kind, r, glow }) => {
            const active = kind === "neutral" || kind === this.phase;
            r.body.enable = active;
            r.setAlpha(active ? 1 : 0.14);
            glow.setAlpha(active ? 1 : 0);
        });
    }

    tryShift() {
        const now = this.time.now;
        if (now - this.lastShift < 350) return;

        const target = this.phase === "cyan" ? "magenta" : "cyan";
        const b = this.player.body;
        const box = new Phaser.Geom.Rectangle(b.x + 2, b.y + 2, b.width - 4, b.height - 4);
        const blocked = this.blocks.some(
            (blk) => blk.kind === target && Phaser.Geom.Intersects.RectangleToRectangle(box, blk.r.getBounds())
        );
        if (blocked) {
            sfx("deny");
            this.cameras.main.shake(80, 0.006);
            return;
        }

        this.lastShift = now;
        this.phase = target;
        this.applyPhase();
        this.shiftEffect();
        sfx("flip");
    }

    shiftEffect() {
        const c = COLORS[this.phase];
        const rgb = Phaser.Display.Color.IntegerToRGB(c.edge);
        this.cameras.main.flash(140, rgb.r, rgb.g, rgb.b);
        this.cameras.main.shake(160, 0.01);
        this.phaseTint.setFillStyle(c.edge, 0.07);
        this.playerGlow.setFillStyle(c.edge, 0.18);
        this.hud.setText(`PHASE: ${this.phase.toUpperCase()}`).setColor(c.css);

        // shock ring
        const ring = this.add.circle(this.player.x, this.player.y, 10).setStrokeStyle(3, c.edge).setBlendMode(ADD).setDepth(12);
        this.tweens.add({
            targets: ring,
            scale: 14,
            alpha: 0,
            duration: 450,
            onComplete: () => ring.destroy(),
        });

        // RGB-split ghosts
        [[0xff2bd6, -8], [0x00e5ff, 8]].forEach(([tint, dx]) => {
            const ghost = this.add.image(this.player.x + dx, this.player.y, this.player.texture.key);
            ghost.setTint(tint).setAlpha(0.7).setFlipX(this.player.flipX).setDepth(9);
            this.tweens.add({
                targets: ghost,
                alpha: 0,
                x: ghost.x + dx * 2,
                duration: 220,
                onComplete: () => ghost.destroy(),
            });
        });
    }

    // ---------- flow ----------

    die() {
        if (this.dead || this.won) return;
        this.dead = true;
        sfx("death");
        this.cameras.main.shake(250, 0.02);
        this.time.delayedCall(400, () => this.scene.restart());
    }

    win() {
        if (this.won || this.dead) return;
        this.won = true;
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
        add(this.add.rectangle(400, 225, 800, 450, 0x000000, 0.78)).setDepth(300);
        add(this.add.rectangle(400, 225, 600, 320, 0x070320).setStrokeStyle(2, 0xff2bd6)).setDepth(301);
        add(
            this.add
                .text(400, 100, "SECTOR 02: PHASE SHIFT", { fontFamily: "monospace", fontSize: "24px", color: "#ff2bd6" })
                .setOrigin(0.5)
        ).setDepth(302);
        add(
            this.add
                .text(
                    400,
                    220,
                    "The glitch is in SOLIDITY.\n\nThe simulation is splitting into two layers..\n\nCYAN blocks exist only in the CYAN phase.\nMAGENTA blocks exist only in the MAGENTA phase.\nGreen is always solid.\n\nPress SPACE to shift phase, even in mid-air.\nYou can't shift while inside a block.\n\nReach POINT B.",
                    { fontFamily: "monospace", fontSize: "15px", color: "#d8e8ff", align: "center" }
                )
                .setOrigin(0.5)
        ).setDepth(302);
        const btn = add(
            this.add
                .text(400, 340, "[ ENTER / CLICK TO START ]", { fontFamily: "monospace", fontSize: "18px", color: "#00e5ff" })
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
        const font = (size, color) => ({ fontFamily: "monospace", fontSize: size, color });
        this.add.rectangle(400, 225, 800, 450, 0x000000, 0.85).setScrollFactor(0).setDepth(300);
        this.add.text(400, 150, "SECTOR 02 CLEARED", font("40px", "#ff2bd6")).setOrigin(0.5).setScrollFactor(0).setDepth(301);

        const next = this.add
            .text(400, 225, "[ NEXT: LEVEL 3 ]", font("24px", "#ff2a4d"))
            .setOrigin(0.5).setScrollFactor(0).setDepth(301)
            .setInteractive({ useHandCursor: true });
        this.tweens.add({ targets: next, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
        next.once("pointerdown", () => this.scene.start("Level3"));


        const back = this.add
            .text(400, 310, "[ BACK TO MENU ]", font("20px", "#00ff41"))
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(301)
            .setInteractive({ useHandCursor: true });
        back.once("pointerdown", () => this.scene.start("Menu"));
    }

    update() {
        if (!this.started || this.dead || this.won) return;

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

        if (Phaser.Input.Keyboard.JustDown(this.shiftKey)) this.tryShift();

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

        this.playerGlow.setPosition(this.player.x, this.player.y);

        if (this.player.y > H + 100) this.die();
    }
}