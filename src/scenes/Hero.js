const PALETTE = { k: 0x2e4a38, d: 0x0a8a2a, g: 0x00ff41 };

const TOP = [
    "....kkkk....",
    "...kkkkkk...",
    "..kkkkkkkk..",
    "..kkggggkk..",
    "..kkkkkkkk..",
    "...kkkkkk...",
    "..dkkkkkkd..",
    ".ddkkddkkdd.",
    ".dkkkggkkkd.",
    ".dkkkkkkkkd.",
    ".d.kkkkkk.d.",
    "...kkkkkk...",
];

const FRAMES = {
    hero_idle: [...TOP, "...kk..kk...", "...kk..kk...", "...kk..kk...", "..ddd..ddd.."],
    hero_run1: [...TOP, "..kk....kk..", ".kk......kk.", ".kk......kk.", "ddd......ddd"],
    hero_run2: [...TOP, "....kkkk....", "....kkkk....", "....kkkk....", "...dddddd..."],
    hero_jump: [...TOP, "...kkkkkk...", "..kkk..kkk..", "..ddd..ddd..", "............"],
};

export function createHero(scene, scale = 2) {
    Object.entries(FRAMES).forEach(([key, rows]) => {
        if (scene.textures.exists(key)) return;
        const g = scene.make.graphics({ add: false });
        rows.forEach((row, y) => {
            [...row].forEach((c, x) => {
                if (PALETTE[c] !== undefined) {
                    g.fillStyle(PALETTE[c]).fillRect(x * scale, y * scale, scale, scale);
                }
            });
        });
        g.generateTexture(key, rows[0].length * scale, rows.length * scale);
        g.destroy();
    });

    if (!scene.anims.exists("run")) {
        scene.anims.create({
            key: "run",
            frames: [{ key: "hero_run1" }, { key: "hero_run2" }],
            frameRate: 8,
            repeat: -1,
        });
    }
}