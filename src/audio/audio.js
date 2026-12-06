let ctx = null;
let master = null;
let noiseBuf = null;
let started = false;
let muted = false;

function init(scene) {
    if (ctx) return;
    ctx = scene.sound.context; // Phaser's WebAudio context
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function tone(type, f0, f1, dur, vol, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
}

function noise(dur, vol, filterType, freq) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
}

export function startMusic(scene) {
    init(scene);
    if (started) return;
    started = true;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 4); // slow fade in
    bus.connect(master);

    // drone: detuned saws through a slowly moving lowpass
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 220;
    filter.Q.value = 6;
    filter.connect(bus);
    [55, 55.7, 82.4].forEach((f) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.value = f;
        g.gain.value = 0.12;
        o.connect(g).connect(filter);
        o.start();
    });
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    // heartbeat: double thump
    const thump = (t, vol) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.setValueAtTime(90, t);
        o.frequency.exponentialRampToValueAtTime(35, t + 0.18);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g).connect(bus);
        o.start(t);
        o.stop(t + 0.3);
    };
    setInterval(() => {
        if (ctx.state !== "running") return;
        const t = ctx.currentTime;
        thump(t, 0.7);
        thump(t + 0.2, 0.45);
    }, 1500);

    // eerie notes drifting in and out
    const NOTES = [220, 233.1, 277.2, 329.6, 349.2];
    const eerie = () => {
        if (ctx.state === "running") {
            const t = ctx.currentTime;
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            const f = NOTES[Math.floor(Math.random() * NOTES.length)] * (Math.random() < 0.5 ? 1 : 2);
            o.type = "triangle";
            o.frequency.setValueAtTime(f, t);
            o.frequency.linearRampToValueAtTime(f * 0.97, t + 3);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(0.06, t + 1.2);
            g.gain.linearRampToValueAtTime(0, t + 3);
            o.connect(g).connect(bus);
            o.start(t);
            o.stop(t + 3.1);
        }
        setTimeout(eerie, 4000 + Math.random() * 5000);
    };
    eerie();
}

export function sfx(name) {
    if (!ctx || ctx.state !== "running") return;
    switch (name) {
        case "flip":
            noise(0.25, 0.5, "highpass", 1500);
            tone("square", 600, 80, 0.3, 0.12);
            break;
        case "jump":
            tone("sine", 220, 440, 0.12, 0.2);
            break;
        case "death":
            noise(0.5, 0.6, "lowpass", 800);
            tone("sawtooth", 200, 30, 0.6, 0.25);
            break;
        case "win":
            [220, 261.6, 329.6, 440].forEach((f, i) => tone("triangle", f, f, 0.5, 0.2, i * 0.18));
            break;
        case "deny":
            tone("square", 140, 90, 0.15, 0.15);
            break;
        case "click":
            tone("square", 880, 440, 0.06, 0.1);
            break;
    }
}

export function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
}