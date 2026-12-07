/* Candy Santa Run - game code. Level lives in level.js, art lives in assets/. */
let inv = 0,
    lives = 3,
    lost = 0,
    scr = 'menu',
    paused = 0,
    run = {
        c: 0,
        g: 0
    },
    hint = 300,
    snow = true;
const T = 40,
    VW = 360;
let VH = 640,
    GY = VH - 2 * T;
const ROWS = LEVEL.length,
    COLS = Math.max(...LEVEL.map(r => r.length));
const G = LEVEL.map(r => r.padEnd(COLS, '.').split(''));
const cv = document.getElementById('c'),
    ctx = cv.getContext('2d'),
    DPR = Math.min(2, devicePixelRatio || 1);
cv.width = VW * DPR;
cv.height = VH * DPR;
const app = document.getElementById('app');
let LM, LF;

function fit() {
    const iw = innerWidth,
        ih = innerHeight,
        tall = ih / iw > 640 / 360,
        s = tall ? iw / 360 : Math.min(iw / 360, ih / 640),
        nv = tall ? Math.max(640, Math.round(ih / s)) : 640;
    if (nv != VH) {
        VH = nv;
        GY = VH - 2 * T;
        cv.height = VH * DPR;
        app.style.height = VH + 'px';
        if (LM) mkLayers()
    }
    app.style.transform = `scale(${s}) translate(-50%,-50%)`
}
addEventListener('resize', fit);
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();
/* ---- input ---- */
const K = {
    l: 0,
    r: 0,
    j: 0,
    d: 0
};
let jbuf = 0;
const keymap = {
    ArrowLeft: 'l',
    a: 'l',
    ArrowRight: 'r',
    d: 'r',
    ArrowUp: 'j',
    w: 'j',
    ' ': 'j',
    z: 'j',
    Shift: 'd',
    x: 'd'
};
addEventListener('keydown', e => {
    const k = keymap[e.key];
    if (k) {
        if (k == 'j' && !K.j) jbuf = 8;
        K[k] = 1;
        e.preventDefault()
    }
    tap()
});
addEventListener('keyup', e => {
    const k = keymap[e.key];
    if (k) K[k] = 0
});
[
    ['D', 'd'],
    ['J', 'j']
].forEach(([id, k]) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        if (k == 'j' && !K.j) jbuf = 8;
        K[k] = 1;
        el.classList.add('on')
    });
    const up = () => {
        K[k] = 0;
        el.classList.remove('on')
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, up))
});
cv.addEventListener('pointerdown', tap);
/* ---- assets (all PNG files in ./assets) ---- */
const PR = [];

function L(p) {
    const o = {
        img: new Image(),
        w: 0,
        h: 0
    };
    PR.push(new Promise(r => {
        o.img.onload = () => {
            o.w = o.img.naturalWidth;
            o.h = o.img.naturalHeight;
            r()
        };
        o.img.onerror = () => {
            console.warn('missing asset', p);
            r()
        }
    }));
    o.img.src = 'assets/' + p;
    return o
}
const N = (n, f) => Array.from({
    length: n
}, (_, i) => L(f(i)));
const SPR = {
    run: N(6, i => `santa/run_${i}.png`),
    jump: N(6, i => `santa/jump_${i}.png`),
    die: N(12, i => `santa/die_${i}.png`),
    candy: ['filz', 'maxi', 'pulse'].map(n => N(5, i => `candy/${n}_${i}.png`))
};
SPR.dash = SPR.run;
const TL = {
    fill: N(1, () => 'tiles/fill_0.png'),
    top: N(2, i => `tiles/center_c_${i}.png`),
    L: N(1, () => 'tiles/left_c_0.png'),
    R: N(1, () => 'tiles/right_c_0.png')
};
const DN = {
    t: 'pine_a',
    y: 'pine_b',
    u: 'pine_c',
    v: 'pine_d',
    n: 'pine_e',
    b: 'bush_a',
    c: 'bush_b',
    w: 'bare_tree',
    g: 'grass',
    k: 'rock_a',
    r: 'rock_b',
    o: 'rock_s',
    l: 'lamp',
    i: 'lantern',
    s: 'sign',
    e: 'fence_a',
    E: 'fence_b',
    H: 'house_a',
    h: 'house_b',
    W: 'well',
    Z: 'bridge',
    D: 'barrels',
    q: 'stone_pillar',
    a: 'candy_cane',
    N: 'snowman',
    j: 'bench',
    F: 'banner',
    A: 'lantern_arch',
    L: 'log',
    T: 'stump'
};
const DEC = {};
for (const k in DN) DEC[k] = L(`decor/${DN[k]}.png`);
const CRATE = L('decor/crate.png'),
    BG = L('bg/sunset_loop.png'),
    MOUND = N(6, i => `decor/mound_${i+1}.png`);
/* ---- world ---- */
const SOLID = ch => ch == '#' || ch == 'C';
const solid = (c, r) => c < 0 || c >= COLS ? r < ROWS : (r >= 0 && r < ROWS && SOLID(G[r][c]));
let candies = [],
    goal = null,
    spawn = {
        x: 80,
        y: 300
    },
    safe = {
        x: 80,
        y: 300
    },
    total = 0;

function build() {
    candies = [];
    G.forEach((row, r) => row.forEach((ch, c) => {
        const ci = 'fmp'.indexOf(ch);
        if (ci >= 0) candies.push({
            x: c * T + T / 2,
            y: r * T + T / 2,
            t: ci,
            s: 0,
            a: 0,
            ph: c
        });
        if (ch == 'P') spawn = {
            x: c * T + 8,
            y: r * T + T - 50
        };
        if (ch == 'G') goal = {
            x: c * T,
            y: r * T + T - 120,
            w: T,
            h: 120
        }
    }));
    total = candies.length
}
const P = {
    x: 0,
    y: 0,
    w: 24,
    h: 50,
    vx: 0,
    vy: 0,
    on: 0,
    face: 1,
    coy: 0,
    landT: 0,
    dead: 0,
    t: 0
};
let got = 0,
    cam = 0,
    camY = 0,
    won = 0,
    tick = 0,
    parts = [];
const camYT = () => {
    const wh = ROWS * T;
    return wh <= VH ? -(VH - wh) : Math.max(0, Math.min(P.y + 25 - VH * .55, wh - VH))
};

function reset(full) {
    inv = full ? 0 : 150;
    if (full) {
        build();
        got = 0;
        won = 0;
        safe = {
            x: spawn.x,
            y: spawn.y
        }
    }
    const p = full ? spawn : safe;
    Object.assign(P, {
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        on: 0,
        dead: 0,
        face: 1
    });
    cam = Math.max(0, Math.min(P.x - 120, COLS * T - VW));
    camY = camYT()
}

const BGM = new Audio('assets/audio/Sleigh Bells & Holly.mp3');
BGM.loop = true;
BGM.volume = .35;
document.addEventListener('visibilitychange', () => {
    if (document.hidden && !BGM.paused) BGM.pause()
});

let zzfxV = .28,
    zzfxX, wasDash = 0;

function zzfx(p = 1, k = .05, b = 220, e = 0, r = 0, t = .1, q = 0, D = 1, u = 0, y = 0, v = 0, z = 0, l = 0, E = 0, A = 0, F = 0, c = 0, w = 1, m = 0, B = 0) {
    let M = Math,
        d = 2 * M.PI,
        R = 44100,
        G = u *= 500 * d / R / R,
        C = b *= (1 - k + 2 * k * M.random()) * d / R,
        g = 0,
        H = 0,
        a = 0,
        n = 1,
        I = 0,
        J = 0,
        f = 0;
    e = R * e + 9;
    m *= R;
    r *= R;
    t *= R;
    c *= R;
    y *= 500 * d / R ** 3;
    A *= d / R;
    v *= d / R;
    z *= R;
    l = R * l | 0;
    zzfxX = zzfxX || new(window.AudioContext || window.webkitAudioContext)();
    if (zzfxX.state == 'suspended') zzfxX.resume();
    let s = zzfxX.createBuffer(1, e + m + r + t + c | 0, R),
        j = s.getChannelData(0);
    for (let o = 0; o < j.length; a++) {
        if (++J >= (F * 100 | 0)) {
            J = 0;
            f = g < 0 ? -1 : 1;
            f = !q ? M.sin(g) : q < 2 ? f * (1 - 2 * g / d % 2) : q < 3 ? f : q < 4 ? (4 * (g / d % 1) * (1 - g / d % 1) * 4 - 1) : M.tan(g);
            f = (l ? 1 - B + B * M.sin(d * a / l) : 1) * (f < 0 ? -1 : 1) * M.abs(f) ** D * zzfxV * p * (a < e ? a / e : a < e + m ? 1 - (a - e) / m * (1 - w) : a < e + m + r ? w : a < e + m + r + t ? (1 - (a - e - m - r) / t) * w : 0);
            f = c ? f / 2 + (c > a ? 0 : (a < j.length - c ? 1 : (j.length - a) / c) * j[a - c | 0] / 2) : f
        }
        g += (b += u += y) * M.cos(A * H++) * (1 + E * M.random() * 2 - E);
        if (n && ++n > z) {
            b += v;
            C += v;
            n = 0
        }
        if (l && !(++I % l)) {
            b = C;
            u = G;
            n = n || 1
        }
        j[o++] = f
    }
    let src = zzfxX.createBufferSource();
    src.buffer = s;
    src.connect(zzfxX.destination);
    src.start()
}

function sfx(k, v = 0) {
    try {
        if (k == 'jump') zzfx(1, .05, 290, .01, .05, .12, 0, 1.2, 8, 0, 0, 0, 0, 0, 0, 0, 0, .7, .02);
        else if (k == 'dash') zzfx(.7, .05, 220, .01, .04, .12, 3, 1.5, -4, 0, 0, 0, 0, .8, 0, 0, 0, .6);
        else if (k == 'land') zzfx(.5, .05, 110, 0, .02, .06, 0, 1.5, -5, 0, 0, 0, 0, .2);
        else if (k == 'die') zzfx(1, .05, 340, .02, .08, .28, 2, 1.4, -3, 0, -120, .08, 0, .3);
        else if (k == 'candy') zzfx(.85, .02, [660, 784, 988][v] || 660, .01, .05, .14, 0, 1, 0, 0, [220, 260, 330][v] || 220, .04);
        else if (k == 'win')[523, 659, 784, 1046].forEach((f, i) => setTimeout(() => zzfx(.9, .01, f, .01, .06, .16, 1, 1.1), i * 85));
        else if (k == 'click') zzfx(.5, .02, 540, 0, .01, .05, 0, 1, 4)
    } catch (e) {}
}

function tap() {}

function mvX(dx) {
    P.x += dx;
    const l = Math.floor(P.x / T),
        r = Math.floor((P.x + P.w) / T),
        t = Math.floor(P.y / T),
        b = Math.floor((P.y + P.h - 1) / T);
    for (let rr = t; rr <= b; rr++)
        for (let c = l; c <= r; c++)
            if (solid(c, rr)) {
                if (dx > 0) P.x = c * T - P.w;
                else if (dx < 0) P.x = (c + 1) * T;
                P.vx = 0;
                return
            }
}

function mvY(dy) {
    P.y += dy;
    P.on = 0;
    const l = Math.floor(P.x / T),
        r = Math.floor((P.x + P.w - 1) / T),
        t = Math.floor(P.y / T),
        b = Math.floor((P.y + P.h) / T);
    for (let rr = t; rr <= b; rr++)
        for (let c = l; c <= r; c++)
            if (solid(c, rr)) {
                if (dy > 0) {
                    P.y = rr * T - P.h;
                    P.on = 1
                } else if (dy < 0) P.y = (rr + 1) * T;
                P.vy = 0;
                return
            }
}

function die(k) {
    if (P.dead || (inv > 0 && k != 'pit')) return;
    lives--;
    sfx('die');
    P.dead = 1;
    P.t = 0;
    P.land = 0;
    P.pit = k == 'pit';
    if (!P.pit) {
        P.vy = -8;
        P.vx = -P.face * 2.5
    }
}

function update() {
    tick++;
    if (scr == 'play' && !paused && !won && !lost) {
        if (BGM.paused) BGM.play().catch(() => {})
    } else if (!BGM.paused) BGM.pause();
    if (scr != 'play') {
        cam = (cam + .6) % Math.max(1, COLS * T - VW);
        return
    }
    if (paused) return;
    if (lost) {
        lost++;
        return
    }
    if (hint > 0) hint--;
    uiTick();
    if (won) {
        won++;
        if (won == 2) finish();
        return
    }
    if (P.dead) {
        P.t++;
        if (P.pit) {
            P.vy += .6;
            P.y += P.vy;
            if (P.t > 35) respawn();
            return
        }
        P.vy = Math.min(P.vy + .6, 14);
        mvX(P.vx);
        mvY(P.vy);
        P.vx *= P.on ? .8 : .99;
        if (P.on && !P.land) P.land = P.t;
        cam += (Math.max(0, Math.min(P.x + 12 - 130, COLS * T - VW)) - cam) * .12;
        camY += (camYT() - camY) * .1;
        if (P.land ? P.t - P.land > 58 : P.y > ROWS * T + 120) respawn();
        return
    }
    const ax = (K.r - K.l) || 1,
        sp = K.d ? 4.6 : 2.8;
    P.vx += (ax * sp - P.vx) * (P.on ? .25 : .1);
    if (ax) P.face = ax;
    if (inv > 0) inv--;
    const wasOn = P.on;
    P.coy = P.on ? 6 : P.coy - 1;
    if (jbuf > 0) jbuf--;
    if (jbuf > 0 && P.coy > 0) {
        P.vy = -13;
        P.coy = 0;
        jbuf = 0;
        P.on = 0;
        sfx('jump')
    }
    if (K.d && !wasDash && Math.abs(P.vx) > 1) sfx('dash');
    wasDash = K.d;
    if (!K.j && P.vy < -4) P.vy = -4;
    P.vy = Math.min(P.vy + .6, 14);
    mvX(P.vx);
    mvY(P.vy);
    if (!wasOn && P.on) {
        P.landT = 7;
        sfx('land')
    }
    if (P.landT > 0) P.landT--;
    if (P.x < 0) P.x = 0;
    if (K.d && Math.abs(P.vx) > 3 && tick % 4 == 0) parts.push({
        x: P.x + 12 - P.face * 10,
        y: P.y + P.h - 4,
        vx: -P.face * .5,
        vy: -.3,
        l: 20
    });
    const l = Math.floor(P.x / T),
        r = Math.floor((P.x + P.w) / T),
        t = Math.floor(P.y / T),
        b = Math.floor((P.y + P.h) / T);
    for (let rr = t; rr <= b; rr++)
        for (let c = l; c <= r; c++)
            if (G[rr] && G[rr][c] == 'S') {
                const sx = c * T + 8,
                    sy = rr * T + T - 18;
                if (P.x + P.w > sx && P.x < sx + T - 16 && P.y + P.h > sy && P.y < sy + 18) die('spike')
            }
    if (P.y > ROWS * T + 80) die('pit');
    if (!P.dead && P.on && solid(Math.floor((P.x + P.w / 2) / T), Math.floor((P.y + P.h + 2) / T))) {
        safe.x = P.x;
        safe.y = P.y
    }
    for (const c of candies) {
        if (c.s == 0 && Math.abs(c.x - (P.x + 12)) < 26 && Math.abs(c.y - (P.y + 25)) < 34) {
            c.s = 1;
            c.a = 0;
            got++;
            run.c += [10, 25, 50][c.t];
            if (c.t == 2) run.g++;
            sparks.push({
                x: c.x,
                y: c.y,
                l: 24
            });
            pk(c.t);
            sfx('candy', c.t)
        }
        if (c.s == 1 && ++c.a > 16) c.s = 2
    }
    if (!won && goal && P.x + P.w > goal.x + 6 && P.x < goal.x + T && P.y < goal.y + goal.h && P.y + P.h > goal.y) {
        won = 1;
        sfx('win')
    }
    cam += (Math.max(0, Math.min(P.x + 12 - 130 + P.face * 30, COLS * T - VW)) - cam) * .12;
    camY += (camYT() - camY) * .1;
    parts = parts.filter(p => (p.x += p.vx, p.y += p.vy, --p.l > 0))
}
/* ---- parallax layers ---- */
function rng(s) {
    return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function layer(w, fn) {
    const c = document.createElement('canvas');
    c.width = w * DPR;
    c.height = VH * DPR;
    const x = c.getContext('2d');
    x.scale(DPR, DPR);
    fn(x, w);
    return {
        c,
        w
    }
}
function mkLayers() {
    LM = layer(720, (x, w) => {
        const R = rng(21),
            ps = [DEC.t, DEC.y, DEC.u, DEC.v, DEC.n];
        for (let i = 0; i < 12; i++) {
            const f = ps[i % 5],
                s = .5 * (.62 + R() * .3);
            if (f.w) x.drawImage(f.img, i * 58 + R() * 20, GY + 12 - f.h * s, f.w * s, f.h * s)
        }
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = 'rgba(135,155,235,.42)';
        x.fillRect(0, 0, w, VH)
    });
    LF = layer(900, (x, w) => {
        const R = rng(9),
            seq = [DEC.g, DEC.b, MOUND[0], DEC.k, DEC.g, MOUND[1], DEC.c, DEC.r, MOUND[2], DEC.g, MOUND[3], DEC.b, MOUND[4], DEC.k, MOUND[5], DEC.g];
        seq.forEach((f, i) => {
            const s = .5 * (1.25 + R() * .25);
            if (f.w) x.drawImage(f.img, i * 56 + R() * 14 - 8, VH + 8 - f.h * s, f.w * s, f.h * s)
        })
    })
}

function tile(Ly, f) {
    const x0 = -((cam * f) % Ly.w);
    for (let x = x0; x < VW; x += Ly.w) ctx.drawImage(Ly.c, x, 0, Ly.w, VH)
}
const flakes = Array.from({
    length: 50
}, (_, i) => ({
    x: Math.random() * VW,
    y: Math.random() * VH,
    z: i < 38 ? .4 + Math.random() * .5 : 1.6 + Math.random() * .6,
    p: Math.random() * 9
}));
/* ---- draw ---- */
function spr(f, cx, by, flip, s = .5) {
    if (!f.w) return;
    const w = f.w * s,
        h = f.h * s;
    ctx.save();
    ctx.translate(cx, by);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(f.img, -w / 2, -h, w, h);
    ctx.restore()
}
const di = (f, x, y, w, h) => {
    if (f.w) ctx.drawImage(f.img, x, y, w, h)
};
const NR = {};

function santa() {
    let sh = 'run',
        i = 0;
    const sx = Math.abs(P.vx);
    if (P.dead && !P.pit) {
        sh = 'die';
        i = P.land ? Math.min(11, 8 + Math.floor((P.t - P.land) / 10)) : Math.min(7, Math.floor(P.t / 3.5))
    } else if (P.dead) {
        sh = 'jump';
        i = 3
    } else if (!P.on) {
        sh = 'jump';
        i = P.vy < -5 ? 1 : P.vy < -1 ? 2 : P.vy < 2 ? 3 : 4
    } else if (P.landT > 0) {
        sh = 'jump';
        i = 5
    } else if (sx > .5) {
        if (sx > 3.4) {
            sh = 'run';
            i = Math.floor(tick * .22) % 6
        } else {
            sh = 'run';
            i = Math.floor(tick * (.05 + sx * .035)) % 6
        }
    }
    const nr = (NR[sh] || [])[i] || 0,
        flip = P.face == 1 ? !nr : !!nr;
    const sc = sh == 'run' ? .125 : sh == 'jump' ? .11 : .5;
    if (sh == 'die' && i == 11) {
        const k = P.t - P.land - 30;
        ctx.globalAlpha = Math.max(.25, 1 - k / 40);
        spr(SPR.die[11], P.x + P.w / 2, P.y + P.h + 2 - Math.max(0, k) * .5, flip, sc);
        ctx.globalAlpha = 1;
        return
    }
    spr(SPR[sh][i], P.x + P.w / 2, P.y + P.h + 2, flip, sc)
}

function block(c, r) {
    const x = c * T,
        y = r * T,
        h = c * 7 + r * 13;
    if (G[r][c] == 'C') {
        di(CRATE, x, y, T, T);
        return
    }
    const l = solid(c - 1, r),
        rt = solid(c + 1, r),
        up = solid(c, r - 1),
        dn = solid(c, r + 1);
    if (up) {
        di(TL.fill[h % TL.fill.length], x, y, T + .5, T + (dn ? 2 : .5));
        return
    }
    if (!l && !rt) {
        const lf = TL.L[0],
            rf = TL.R[0];
        if (lf.w) ctx.drawImage(lf.img, 0, 0, lf.w / 2, lf.h, x, y, T / 2 + .5, T + .5);
        if (rf.w) ctx.drawImage(rf.img, rf.w / 2, 0, rf.w / 2, rf.h, x + T / 2, y, T / 2 + .5, T + .5);
        return
    }
    let c0 = c;
    while (c0 > 0 && solid(c0 - 1, r) && G[r][c0 - 1] != 'C') c0--;
    const v = c0 * 7 + r * 13;
    const f = (!l && rt) ? TL.L[0] : (l && !rt) ? TL.R[0] : TL.top[v % 2];
    di(f, x, y, T + .5, T + .5)
}

function spike(c, r) {
    const x = c * T,
        y = r * T + T,
        f = UI.ice;
    if (f.w) {
        const w = 46,
            h = f.h * w / f.w;
        ctx.drawImage(f.img, x - 3, y - h + 3, w, h);
        return
    }
    for (let k = 0; k < 2; k++) {
        ctx.fillStyle = k ? '#fff' : '#e8334a';
        ctx.beginPath();
        ctx.moveTo(x + k * 20 + 1, y);
        ctx.lineTo(x + k * 20 + 10, y - 24);
        ctx.lineTo(x + k * 20 + 19, y);
        ctx.fill()
    }
}

function goalDraw() {
    const g = goal,
        x = g.x + T / 2 - 3;
    for (let k = 0; k < 12; k++) {
        ctx.fillStyle = k % 2 ? '#fff' : '#e8334a';
        ctx.fillRect(x, g.y + k * 10, 6, 10)
    }
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.moveTo(x + 6, g.y + 4);
    ctx.lineTo(x + 34, g.y + 16 + Math.sin(tick / 8) * 2);
    ctx.lineTo(x + 6, g.y + 30);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 3, g.y - 4, 6, 0, 7);
    ctx.fill()
}

const skyStars = Array.from({
        length: 18
    }, () => ({
        x: Math.random() * VW,
        y: 12 + Math.random() * 210,
        r: .8 + Math.random() * 1.4,
        p: Math.random() * 6.28
    })),
    shoots = Array.from({
        length: 3
    }, (_, i) => ({
        s: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        ty: 0,
        w: 25 + i * 55,
        c: ['#ffd24a', '#ff7eb6', '#7ef9ff', '#9cf05a', '#fff'][i % 5],
        sp: []
    }));

function drawSkyFx() {
    for (const s of skyStars) {
        ctx.globalAlpha = .25 + .55 * (.5 + .5 * Math.sin(tick * .06 + s.p));
        ctx.fillStyle = '#fff9dc';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 7);
        ctx.fill()
    }
    for (const s of shoots) {
        if (s.s == 0) {
            if (--s.w <= 0) {
                s.s = 1;
                s.x = 36 + Math.random() * (VW - 72);
                s.y = VH + 8;
                s.vx = (Math.random() - .5) * 1.8;
                s.vy = -(7.5 + Math.random() * 2.5);
                s.ty = 45 + Math.random() * 165;
                s.c = ['#ffd24a', '#ff7eb6', '#7ef9ff', '#9cf05a', '#fff'][Math.floor(Math.random() * 5)];
                s.sp = []
            }
            continue
        }
        if (s.s == 1) {
            s.x += s.vx;
            s.y += s.vy;
            s.vy *= .992;
            const tx = s.x - s.vx * 6,
                ty = s.y - s.vy * 6,
                g = ctx.createLinearGradient(tx, ty, s.x, s.y);
            g.addColorStop(0, 'rgba(255,255,255,0)');
            g.addColorStop(1, s.c);
            ctx.globalAlpha = .95;
            ctx.strokeStyle = g;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(s.x, s.y, 2.5, 0, 7);
            ctx.fill();
            if (s.y <= s.ty) {
                s.s = 2;
                for (let k = 0; k < 16; k++) {
                    const ang = (k / 16) * 6.283 + Math.random() * .25,
                        spd = 1.4 + Math.random() * 2.4;
                    s.sp.push({
                        x: s.x,
                        y: s.y,
                        vx: Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd,
                        l: 28 + Math.floor(Math.random() * 10),
                        m: 38
                    })
                }
            }
            continue
        }
        let alive = 0;
        for (const p of s.sp) {
            if (p.l <= 0) continue;
            alive = 1;
            p.x += p.vx;
            p.y += p.vy;
            p.vy += .055;
            p.vx *= .97;
            p.l--;
            const a = p.l / p.m;
            ctx.globalAlpha = a;
            ctx.strokeStyle = s.c;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x - p.vx * 2, p.y - p.vy * 2);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.6, 0, 7);
            ctx.fill()
        }
        if (!alive) {
            s.s = 0;
            s.w = 45 + Math.floor(Math.random() * 90)
        }
    }
    ctx.globalAlpha = 1
}

function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, VH);
    if (BG.w) {
        const dw = BG.w * VH / BG.h;
        for (let x = -((cam * .1) % dw); x < VW; x += dw) ctx.drawImage(BG.img, x, 0, dw, VH)
    }
    drawSkyFx();
    tile(LM, .4);
    const cx = Math.round(cam);
    ctx.save();
    ctx.translate(-cx, -Math.round(camY));
    const c0 = Math.floor(cx / T),
        c1 = c0 + Math.ceil(VW / T) + 1;
    for (let r = 0; r < ROWS; r++)
        for (let c = Math.max(0, c0 - 4); c <= Math.min(COLS - 1, c1 + 4); c++) {
            const d = DEC[G[r][c]];
            if (d) spr(d, c * T + T / 2, r * T + T + 4, 0, .5)
        }
    for (let r = 0; r < ROWS; r++)
        for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
            const ch = G[r][c];
            if (SOLID(ch)) block(c, r);
            else if (ch == 'S') spike(c, r)
        }
    if (goal) goalDraw();
    for (const c of candies) {
        if (c.s == 2 || c.x < cx - 60 || c.x > cx + VW + 60) continue;
        const a = SPR.candy[c.t],
            cs = .135;
        if (c.s == 0) {
            const f = a[0];
            spr(f, c.x, c.y + f.h * cs * .5 + Math.sin(tick / 18 + c.ph) * 3, 0, cs)
        } else {
            const f = a[Math.min(4, 1 + Math.floor(c.a / 4))];
            ctx.globalAlpha = 1 - c.a / 20;
            spr(f, c.x, c.y - c.a * .8 + f.h * cs * .5, 0, cs * (1 + c.a / 30));
            ctx.globalAlpha = 1
        }
    }
    for (const p of parts) {
        ctx.globalAlpha = p.l / 20;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 + (20 - p.l) * .15, 0, 7);
        ctx.fill()
    }
    ctx.globalAlpha = 1;
    if (scr == 'play') santa();
    drawFx();
    ctx.restore();
    tile(LF, 1.5); /* foreground: fastest layer, in front of Santa */
    for (const f of snow ? flakes : []) {
        f.y += .4 + f.z * .7;
        f.p += .03;
        if (f.y > VH) {
            f.y = -8;
            f.x = Math.random() * VW
        }
        const x = (((f.x + Math.sin(f.p) * 12 - cam * f.z) % VW) + VW) % VW;
        ctx.globalAlpha = f.z > 1 ? .35 : .85;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, f.y, f.z > 1 ? 5.5 : 1.8, 0, 7);
        ctx.fill()
    }
    ctx.globalAlpha = 1;
    drawUI()
}

function start() {
    mkLayers();
    reset(1);
    let last = performance.now(),
        acc = 0;
    (function loop(n) {
        acc += Math.min(100, n - last);
        last = n;
        while (acc >= 16.67) {
            update();
            acc -= 16.67
        }
        draw();
        requestAnimationFrame(loop)
    })(last)
}