import Phaser from "phaser";
import { codeRain } from "../codeRain.js";
import { sfx, startMusic } from "../audio/audio.js";

const VERSION = "0.0.3";
const STYLE = { fontFamily: "monospace", fontSize: "38px", color: "#00ff41" };
const NAME = "THE GLITCH IN THE MATRIX";

export default class Menu extends Phaser.Scene {
    constructor() {
        super("Menu");
    }

    create() {
        this.starting = false;
        this.cameras.main.fadeIn(400);
        codeRain(this);

        const title = this.add.text(400, 150, NAME, STYLE).setOrigin(0.5);
        const red = this.add.text(400, 150, NAME, { ...STYLE, color: "#ff0033" }).setOrigin(0.5).setAlpha(0);
        const cyan = this.add.text(400, 150, NAME, { ...STYLE, color: "#00ffff" }).setOrigin(0.5).setAlpha(0);

        // random glitch bursts on the title
        const burst = () => {
            red.setAlpha(0.7).setX(394);
            cyan.setAlpha(0.7).setX(406);
            title.setX(400 + Phaser.Math.Between(-3, 3));
            this.time.delayedCall(90, () => {
                red.setAlpha(0).setX(400);
                cyan.setAlpha(0).setX(400);
                title.setX(400);
            });
            this.time.delayedCall(Phaser.Math.Between(1200, 2800), burst);
        };
        burst();

        const start = (key) => {
            if (this.starting) return;
            this.starting = true;
            startMusic(this);
            sfx("click");
            this.cameras.main.flash(200, 0, 255, 65);
            this.cameras.main.fadeOut(400);
            this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start(key));
        };

        const makeButton = (label, y, key, hotkey, color) => {
            const btn = this.add
                .text(400, y, `[ ${label} ]`, { ...STYLE, fontSize: "26px", color })
                .setOrigin(0.5)
                .setInteractive({ useHandCursor: true });
            btn.on("pointerover", () => btn.setColor("#ffffff"));
            btn.on("pointerout", () => btn.setColor(color));
            btn.on("pointerdown", () => start(key));
            this.input.keyboard.once(`keydown-${hotkey}`, () => start(key));
        };

        makeButton("1  BOOT SECTOR", 250, "Level1", "ONE", "#00ff41");
        makeButton("2  PHASE SHIFT", 300, "Level2", "TWO", "#ff2bd6");
        makeButton("3  PHASE SHIFT", 350, "Level3", "THREE", "#ff2a4d");
        this.add
            .text(790, 440, `v${VERSION}`, { fontFamily: "monospace", fontSize: "14px", color: "#0a8a2a" })
            .setOrigin(1, 1);
        this.add
            .text(400, 390, "click a level, or press 1 / 2 / 3", { fontFamily: "monospace", fontSize: "13px", color: "#0a8a2a" })
            .setOrigin(0.5);
    }
}