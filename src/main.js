import Phaser from "phaser";
import Preload from "./scenes/Preload.js";
import Menu from "./scenes/Menu.js";
import Level1 from "./scenes/Level1.js";
import Level2 from "./scenes/Level2.js";
import Level3 from "./scenes/Level3.js";

new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: 800,
    height: 450,
    backgroundColor: "#000000",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: "arcade", arcade: { gravity: { y: 900 } } },
    scene: [Preload, Menu, Level1, Level2,Level3],
});