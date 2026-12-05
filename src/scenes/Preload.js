import Phaser from "phaser";
import { codeRain } from "../codeRain.js";

export default class Preload extends Phaser.Scene {
    constructor() {
        super("Preload");
    }

    create() {
        document.getElementById("boot")?.remove();
        codeRain(this);

        const label = this.add
            .text(300, 190, "LOADING", { fontFamily: "monospace", fontSize: "28px", color: "#00ff41" })
            .setOrigin(0, 0.5);
        let dots = 0;
        this.time.addEvent({
            delay: 300,
            loop: true,
            callback: () => {
                dots = (dots + 1) % 4;
                label.setText("LOADING" + ".".repeat(dots));
            },
        });

        this.add.rectangle(400, 235, 304, 14).setStrokeStyle(2, 0x00ff41);
        const fill = this.add.rectangle(250, 235, 1, 8, 0x00ff41).setOrigin(0, 0.5);
        const status = this.add
            .text(400, 270, "", { fontFamily: "monospace", fontSize: "14px", color: "#0a8a2a" })
            .setOrigin(0.5);

        const steps = ["> BOOTING SIMULATION", "> INJECTING ANOMALY", "> DODGING SENTINELS", "> READY"];
        const progress = { v: 0 };
        this.tweens.add({
            targets: progress,
            v: 1,
            duration: 3000,
            ease: "Sine.easeInOut",
            onUpdate: () => {
                fill.setSize(Math.max(1, 300 * progress.v), 8);
                status.setText(steps[Math.min(steps.length - 1, Math.floor(progress.v * steps.length))]);
            },
            onComplete: () => {
                this.cameras.main.fadeOut(300);
                this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("Menu"));
            },
        });
    }
}