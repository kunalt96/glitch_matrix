import Phaser from "phaser";

const CHARS = "01アイウエオカキクケコサシスセソ<>/\\|=+*";
const rand = (n) => Math.floor(Math.random() * n);
const stream = (len) =>
    Array.from({ length: len }, () => CHARS[rand(CHARS.length)]).join("\n");

export function codeRain(scene, width = 800, height = 450) {
    const cols = [];
    for (let x = 10; x < width; x += 24) {
        const t = scene.add
            .text(x, -300, stream(14), {
                fontFamily: "monospace",
                fontSize: "16px",
                color: "#00ff41",
                lineSpacing: 2,
            })
            .setAlpha(Phaser.Math.FloatBetween(0.12, 0.35))
            .setDepth(-10);
        scene.tweens.add({
            targets: t,
            y: { from: -300, to: height },
            duration: Phaser.Math.Between(3000, 7000),
            delay: Phaser.Math.Between(0, 4000),
            repeat: -1,
        });
        cols.push(t);
    }
    // keep the characters changing
    scene.time.addEvent({
        delay: 150,
        loop: true,
        callback: () => cols[rand(cols.length)].setText(stream(14)),
    });
}