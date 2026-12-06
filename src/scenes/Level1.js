import Phaser from "phaser";
import { createHero } from "./Hero";
import { sfx, toggleMute } from "../audio/audio";

const LEVEL_W = 2000;
const H = 450;

export default class Level1 extends Phaser.Scene {
    constructor() {
        super("Level1");
    }

    create() {
        this.started = false;
        this.flipped = false;
        this.dead = false;
        this.won = false;

        this.physics.world.setBounds(0, 0, LEVEL_W, H);
        this.cameras.main.setBounds(0, 0, LEVEL_W, H);

        // player texture
        createHero(this);

        this.player = this.physics.add.sprite(60, 350, "hero_idle");
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.input.keyboard.on("keydown-M", toggleMute);

        // solid pieces: x, y (centers), width, height
        this.addSolid(500, 430, 1000, 40); // ground A (0-1000)
        this.addSolid(1750, 430, 500, 40); // ground B (1500-2000)
        this.addSolid(1200, 20, 1000, 40); // ceiling (700-1700)
        this.addSolid(300, 330, 120, 16); // small platform
        this.addSolid(550, 270, 120, 16); // small platform

        // spikes in the pit
        this.spikes = this.add.rectangle(1250, 425, 500, 20, 0xff0033);
        this.physics.add.existing(this.spikes, true);
        this.physics.add.overlap(this.player, this.spikes, () => this.die());

        // glitch zones (flip allowed only inside)
        this.zones = [
            this.addZone(900, 225, 200, 450),
            this.addZone(1600, 225, 200, 450),
        ];

        // exit door
        this.door = this.add.rectangle(1940, 380, 30, 60, 0x00ffff);
        this.physics.add.existing(this.door, true);
        this.physics.add.overlap(this.player, this.door, () => this.win());

        this.cursors = this.input.keyboard.createCursorKeys();
        this.flipKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

        // scanlines fixed to the screen
        const lines = this.add.graphics().setScrollFactor(0).setDepth(100);
        lines.fillStyle(0x000000, 0.18);
        for (let y = 0; y < H; y += 4) lines.fillRect(0, y, 800, 2);

        const small = { fontFamily: "monospace", fontSize: "16px", color: "#0a8a2a" };
        this.add.text(60, 388, "A", small).setOrigin(0.5);
        this.add.text(1940, 335, "B", small).setOrigin(0.5);

        // show the mission only the first time (not after every death)
        if (!this.registry.get("introSeen")) {
            this.registry.set("introSeen", true);
            this.showIntro();
        } else {
            this.started = true;
        }
    }

    addSolid(x, y, w, h) {
        const r = this.add.rectangle(x, y, w, h, 0x0a3d1a);
        this.physics.add.existing(r, true);
        this.physics.add.collider(this.player, r);
        return r;
    }

    addZone(x, y, w, h) {
        const z = this.add.rectangle(x, y, w, h, 0x00ff41, 0.12);
        this.tweens.add({
            targets: z,
            alpha: { from: 0.05, to: 0.3 },
            duration: 120,
            yoyo: true,
            repeat: -1,
        });
        return z;
    }

    inZone() {
        return this.zones.some((z) => z.getBounds().contains(this.player.x, this.player.y));
    }

    toggleGravity() {
        this.flipped = !this.flipped;
        this.player.body.setGravityY(this.flipped ? -1800 : 0);
        this.player.setFlipY(this.flipped);
        this.glitchEffect();
    }

    glitchEffect() {
        this.cameras.main.shake(180, 0.012);
        this.cameras.main.flash(120, 0, 255, 65);
        sfx('flip');
        [[0xff0000, -8], [0x00ffff, 8]].forEach(([tint, dx]) => {
            const ghost = this.add.image(this.player.x + dx, this.player.y, this.player.texture.key);
            ghost.setTint(tint).setAlpha(0.7).setFlipX(this.player.flipX).setFlipY(this.flipped);
            this.tweens.add({
                targets: ghost,
                alpha: 0,
                x: ghost.x + dx * 2,
                duration: 220,
                onComplete: () => ghost.destroy(),
            });
        });
    }

    die() {
        if (this.dead || this.won) return;
        this.dead = true;
        this.cameras.main.shake(250, 0.02);
        this.time.delayedCall(400, () => this.scene.restart());
    }

    win() {
        if (this.won || this.dead) return;
        this.won = true;
        this.player.setVelocity(0, 0);
        this.player.body.setAllowGravity(false);
        this.cameras.main.flash(300, 0, 255, 255);
        sfx('win')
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
        add(this.add.rectangle(400, 225, 800, 450, 0x000000, 0.75)).setDepth(300);
        add(this.add.rectangle(400, 225, 560, 280, 0x031a0a).setStrokeStyle(2, 0x00ff41)).setDepth(301);
        add(
            this.add.text(400, 130, "SECTOR 01: BOOT SECTOR", {
                fontFamily: "monospace", fontSize: "24px", color: "#00ff41",
            }).setOrigin(0.5)
        ).setDepth(302);
        add(
            this.add.text(
                400, 215,
                "Get from POINT A (start) to POINT B (cyan exit).\n\nThe glitch is in GRAVITY.\nInside the glowing zones, press SPACE to flip gravity.\n\nArrow keys: move and jump",
                { fontFamily: "monospace", fontSize: "16px", color: "#c8ffd4", align: "center" }
            ).setOrigin(0.5)
        ).setDepth(302);
        const btn = add(
            this.add.text(400, 315, "[ ENTER / CLICK TO START ]", {
                fontFamily: "monospace", fontSize: "18px", color: "#00ff41",
            }).setOrigin(0.5).setInteractive({ useHandCursor: true })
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
        this.add.text(400, 150, "SECTOR 01 CLEARED", font("40px", "#00ff41")).setOrigin(0.5).setScrollFactor(0).setDepth(301);
        const next = this.add
            .text(400, 225, "[ NEXT: LEVEL 2 ]", font("24px", "#ff2bd6"))
            .setOrigin(0.5).setScrollFactor(0).setDepth(301)
            .setInteractive({ useHandCursor: true });
        this.tweens.add({ targets: next, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
        next.once("pointerdown", () => this.scene.start("Level2"));
        const again = this.add
            .text(400, 310, "[ PLAY AGAIN ]", font("20px", "#00ff41"))
            .setOrigin(0.5).setScrollFactor(0).setDepth(301)
            .setInteractive({ useHandCursor: true });
        again.once("pointerdown", () => this.scene.start("Menu"));
    }

    update() {
        if (this.dead || this.won || !this.started) return;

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

        if (Phaser.Input.Keyboard.JustDown(this.flipKey) && this.inZone()) {
            this.toggleGravity();
        }

        const onSurface = this.flipped ? this.player.body.blocked.up : this.player.body.blocked.down;
        if (up.isDown && onSurface) {
            this.player.setVelocityY(this.flipped ? 450 : -450);
            sfx("jump");
        }

        // animation
        if (!onSurface) {
            this.player.anims.stop();
            this.player.setTexture("hero_jump");
        } else if (left.isDown || right.isDown) {
            this.player.anims.play("run", true);
        } else {
            this.player.anims.stop();
            this.player.setTexture("hero_idle");
        }

        if (this.player.y > H + 100 || this.player.y < -100) this.die();
    }
}