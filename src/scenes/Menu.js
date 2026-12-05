import Phaser from "phaser";
import { codeRain } from "../codeRain.js";

const VERSION = "0.0.1";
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

        const play = this.add
            .text(400, 280, "[ PLAY ]", { ...STYLE, fontSize: "30px" })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });
        play.on("pointerover", () => play.setColor("#ffffff"));
        play.on("pointerout", () => play.setColor("#00ff41"));
        this.tweens.add({ targets: play, alpha: 0.5, duration: 700, yoyo: true, repeat: -1 });

        this.add
            .text(790, 440, `v${VERSION}`, { fontFamily: "monospace", fontSize: "14px", color: "#0a8a2a" })
            .setOrigin(1, 1);

        const start = () => {
            if (this.starting) return;
            this.starting = true;
            this.cameras.main.flash(200, 0, 255, 65);
            this.cameras.main.fadeOut(400);
            this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("Level1"));
        };
        play.on("pointerdown", start);
        this.input.keyboard.once("keydown-ENTER", start);
    }
}