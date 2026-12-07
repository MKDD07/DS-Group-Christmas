/* Candy Santa Run - UI layer (menu, HUD, pause, level select, level complete / failed).
   Art: assets/ui/*.png (sliced from the UI sheet) + layout data in assets/ui/ui_data.js */
const UI = {};
['hud', 'heart', 'heart_empty', 'pill_coin', 'pill_gem', 'pill_star', 'gear', 'btn_play', 'btn_levels', 'ic_home', 'ic_cart', 'ic_gift', 'ic_trophy',
    'panel_levels', 'panel_complete', 'panel_failed', 'panel_pause', 'coin', 'gem', 'star_on', 'star_off', 'shield', 'fx_spark', 'fx_glow', 'ice', 'levels_tree'
].forEach(n => UI[n] = L('ui/' + n + '.png'));
const CL = {
    win: L('claim/Festive Christmas Level Complete Reward Popup-1.png'),
    fail: L('claim/Santa\u2019s Festive Claim Failed Popup-2.png'),
    claimed: L('claim/Santa\u2019s Festive Reward Claimed Badge-3.png'),
    form: L('claim/Blank Santa Christmas Poster Frame.png')
};
const HI = {};
['bubble_coin', 'bubble_exclaim', 'bubble_gem', 'bubble_heart', 'bubble_zzz', 'hint_collect', 'hint_bonus', 'hint_avoid'].forEach(n => HI[n] = L('hints/' + n + '.png'));
let HB = {
        k: null,
        t: 0,
        d: 1
    },
    BUB = {
        k: null,
        t: 0,
        age: 0
    },
    warned = 0,
    bonusDone = 0,
    idle = 0;
const showHint = (k, d) => {
    HB = {
        k,
        t: d,
        d
    }
};
const setBubble = (k, d, low) => {
    if (BUB.t > 0 && BUB.k == k) {
        BUB.t = Math.max(BUB.t, d);
        return
    }
    if (low && BUB.t > 0) return;
    BUB = {
        k,
        t: d,
        age: 0
    }
};
const clrHints = () => {
    HB.t = 0;
    BUB.t = 0;
    warned = 0;
    bonusDone = 0;
    idle = 0
};

function pk(t) {
    if (t == 1) setBubble('coin', 50);
    if (t == 2) {
        setBubble('gem', 60);
        if (!bonusDone) {
            bonusDone = 1;
            showHint('bonus', 210)
        }
    }
}

function uiTick() {
    if (HB.t > 0) HB.t--;
    if (BUB.t > 0) {
        BUB.t--;
        BUB.age++
    }
    if (inv == 149 && lives > 0 && lives < 3) setBubble('heart', 80);
    idle = (P.on && Math.abs(P.vx) < .1 && !K.l && !K.r && !K.j) ? idle + 1 : 0;
    if (idle == 240) setBubble('zzz', 200, 1);
    if (idle == 0 && BUB.k == 'zzz') BUB.t = 0;
    let near = 1e9;
    const c0 = Math.floor(P.x / T);
    for (let c = c0; c <= c0 + 5; c++)
        for (let r = Math.max(0, Math.floor(P.y / T) - 3); r < Math.min(ROWS, Math.floor(P.y / T) + 4); r++)
            if (G[r] && G[r][c] == 'S') near = Math.min(near, c * T - P.x);
    if (near > 0 && near < 220 && !warned && HB.t <= 0) {
        warned = 1;
        showHint('avoid', 210)
    }
    if (near > 0 && near < 110 && P.on) setBubble('exclaim', 8, 1)
}
/* ---- save data ---- */
let save = {
    c: 0,
    g: 0,
    stars: [0]
};
try {
    Object.assign(save, JSON.parse(localStorage.getItem('csr_save') || '{}'))
} catch (e) {}
const persist = () => {
    try {
        localStorage.setItem('csr_save', JSON.stringify(save))
    } catch (e) {}
};
/* ---- state flow ---- */
let down = null,
    BT = [],
    tmsg = '',
    tt = 0,
    last = {
        c: 0,
        g: 0,
        n: 1
    },
    sparks = [],
    atTick = 0;
const toast = m => {
    tmsg = m;
    tt = 110
};
const starsFor = w => {
    const p = total ? got / total : 0,
        n = p >= .9 ? 3 : p >= .6 ? 2 : p >= .3 ? 1 : 0;
    return w ? Math.max(1, n) : n
};

function newRun() {
    clrHints();
    showHint('collect', 210);
    reset(1);
    lives = 3;
    lost = 0;
    run = {
        c: 0,
        g: 0
    };
    inv = 0;
    hint = 430;
    paused = 0;
    scr = 'play';
    sparks = [];
    claimStep = 0;
    claimT = 0;
    otpCode = '';
    BGM.currentTime = 0;
    BGM.play().catch(() => {})
}

function goMenu() {
    clrHints();
    reset(1);
    lives = 3;
    lost = 0;
    run = {
        c: 0,
        g: 0
    };
    paused = 0;
    scr = 'menu'
}

function bank() {
    save.c += run.c;
    save.g += run.g;
    run = {
        c: 0,
        g: 0
    };
    persist()
}

function finish() {
    const n = starsFor(1);
    last = {
        c: run.c,
        g: run.g,
        n
    };
    save.stars[0] = Math.max(save.stars[0] || 0, n);
    bank()
}

function respawn() {
    if (lives <= 0) {
        last = {
            c: run.c,
            g: run.g,
            n: 0
        };
        bank();
        lost = 1
    } else reset(0)
}
/* ---- pointer -> canvas coords, hit zones ---- */
const cpt = e => {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VH / r.height]
};
const inb = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const topHit = (x, y) => {
    for (let i = BT.length - 1; i >= 0; i--)
        if (inb(BT[i], x, y)) return BT[i];
    return null
};
cv.addEventListener('pointerdown', e => {
    const [x, y] = cpt(e);
    down = topHit(x, y)
});
addEventListener('pointerup', e => {
    if (!down) return;
    const [x, y] = cpt(e), b = down;
    down = null;
    if (inb(b, x, y)) {
        sfx('click');
        b.fn()
    }
});
/* ---- draw helpers ---- */
const eo = t => {
    t = Math.min(1, Math.max(0, t));
    return 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2)
};
const rr = (x, y, w, h, r, f) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = f;
    ctx.fill()
};

function ptxt(t, x, y, w, fs, col = '#fff', st = '#1a1418') {
    ctx.font = `800 ${fs}px system-ui`;
    while (ctx.measureText(t).width > w && fs > 8) ctx.font = `800 ${--fs}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = st;
    ctx.strokeText(t, x, y);
    ctx.fillStyle = col;
    ctx.fillText(t, x, y);
    ctx.textAlign = 'left'
}

function btn(id, n, x, y, s, fn) {
    const f = UI[n];
    if (!f.w) return {
        w: 0,
        h: 0
    };
    const w = f.w * s,
        h = f.h * s,
        p = down && down.id == id,
        k = p ? .94 : 1;
    ctx.drawImage(f.img, x + w * (1 - k) / 2, y + h * (1 - k) / 2 + (p ? 2 : 0), w * k, h * k);
    BT.push({
        id,
        x,
        y,
        w,
        h,
        fn
    });
    return {
        w,
        h
    }
}

function zone(id, px, py, s, r, fn) {
    const b = {
        id,
        x: px + r[0] * s,
        y: py + r[1] * s,
        w: r[2] * s,
        h: r[3] * s,
        fn
    };
    BT.push(b);
    if (down && down.id == id) {
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, b.h * .3);
        ctx.fill()
    }
}

function panel(n, cy, w, t) {
    const f = UI[n];
    if (!f.w) return null;
    const s = w / f.w * eo(t / 16),
        pw = f.w * s,
        ph = f.h * s,
        x = VW / 2 - pw / 2,
        y = cy - ph / 2;
    ctx.drawImage(f.img, x, y, pw, ph);
    return {
        x,
        y,
        s,
        d: UID[n],
        live: t > 14,
        f
    }
}
/* pill with a live number painted over the baked one */
function pill(n, x, y, s, txt) {
    const f = UI[n];
    if (!f.w) return 0;
    ctx.drawImage(f.img, x, y, f.w * s, f.h * s);
    const z = UID[n].num;
    rr(x + z[0] * s, y + z[1] * s, z[2] * s, z[3] * s, 6 * s, z[4]);
    ptxt(txt, x + (z[0] + z[2] / 2) * s, y + (z[1] + z[3] / 2) * s + 1, z[2] * s - 2, 15, '#fff', '#17121a');
    return f.w * s
}
/* ---- HUD ---- */
function hudTop(gear) {
    let x = 6;
    const s = .32;
    x += pill('pill_coin', x, 5, s, (save.c + run.c).toLocaleString()) + 4;
    x += pill('pill_gem', x, 5, s, String(save.g + run.g)) + 4;
    pill('pill_star', x, 5, s, gear ? starsFor(won) + '/3' : (save.stars[0] || 0) + '/3');
    if (gear) btn('gear', 'gear', VW - 38, 3, .32, () => {
        if (canPause()) paused = 1
    });
    else btn('gear', 'gear', VW - 38, 3, .32, () => {
        snow = !snow;
        toast('Snow ' + (snow ? 'ON' : 'OFF'))
    })
}

function hudPlayer() {
    const f = UI.hud,
        d = UID.hud,
        s = .34,
        x = 6,
        y = 8;
    if (!f.w) return;
    ctx.drawImage(f.img, x, y, f.w * s, f.h * s);
    const t = d.track,
        p = Math.min(1, P.x / (COLS * T));
    rr(x + t[0] * s, y + t[1] * s - 1.5, t[2] * s, t[3] * s + 3, (t[3] * s + 3) / 2, t[4]);
    if (p > .01) {
        const w = Math.max(t[3] * s, t[2] * s * p),
            g = ctx.createLinearGradient(0, y + t[1] * s, 0, y + (t[1] + t[3]) * s);
        g.addColorStop(0, '#9cf05a');
        g.addColorStop(1, '#35a626');
        rr(x + t[0] * s, y + t[1] * s, w, t[3] * s, t[3] * s / 2, g)
    }
    const b = d.badge;
    ctx.beginPath();
    ctx.arc(x + (b[0] + b[2] / 2) * s, y + (b[1] + b[3] / 2) * s, b[2] * s * .62, 0, 7);
    ctx.fillStyle = b[4];
    ctx.fill();
    ptxt('1', x + (b[0] + b[2] / 2) * s, y + (b[1] + b[3] / 2) * s + 1, 12, 11, '#fff', '#2c2b34');
    d.hearts.forEach((h, i) => {
        const hf = UI[i < lives ? 'heart' : 'heart_empty'];
        if (hf.w) {
            const k = i == lives - 1 && inv > 100 ? 1 + Math.sin(tick * .5) * .08 : 1;
            ctx.drawImage(hf.img, x + h[0] * s, y + h[1] * s, hf.w * s * k, hf.h * s * k)
        }
    })
}
/* ---- overlay screens ---- */
const dim = a => {
    ctx.fillStyle = `rgba(8,12,40,${a})`;
    ctx.fillRect(0, 0, VW, VH)
};

let claimStep = 0,
    claimT = 0,
    otpCode = '',
    iosTimer = 0,
    iosTapFn = null;

function showIosNotif(title, msg, fn) {
    const el = document.getElementById('iosNotif');
    document.getElementById('iosTitle').textContent = title;
    document.getElementById('iosMsg').textContent = msg;
    iosTapFn = fn || null;
    el.classList.add('show');
    sfx('candy', 2);
    clearTimeout(iosTimer);
    iosTimer = setTimeout(() => el.classList.remove('show'), 5500)
}
document.getElementById('iosNotif').addEventListener('click', () => {
    document.getElementById('iosNotif').classList.remove('show');
    if (iosTapFn) iosTapFn()
});

function sendOtp() {
    otpCode = String(1000 + Math.floor(Math.random() * 9000));
    const ph = document.getElementById('fPhone').value.trim();
    document.getElementById('otpSub').textContent = 'Enter 4-digit OTP sent to ' + ph;
    document.getElementById('fOtp').value = '';
    showIosNotif('Messages', 'Candy Santa: Your OTP is ' + otpCode + ' (auto-filling...)', () => {
        document.getElementById('fOtp').value = otpCode
    });
    setTimeout(() => {
        if (claimStep == 2) document.getElementById('fOtp').value = otpCode
    }, 1100)
}
document.getElementById('otpResend').addEventListener('click', () => {
    sfx('click');
    sendOtp()
});

function syncClaimForm() {
    const box = document.getElementById('claimForm'),
        show = scr == 'play' && won > 30 && (claimStep == 1 || claimStep == 2);
    box.style.display = show ? 'flex' : 'none';
    if (!show) return;
    const isForm = claimStep == 1;
    ['fName', 'fEmail', 'fPhone'].forEach(id => document.getElementById(id).style.display = isForm ? 'block' : 'none');
    document.getElementById('privWrap').style.display = isForm ? 'flex' : 'none';
    ['otpSub', 'fOtp', 'otpResend'].forEach(id => document.getElementById(id).style.display = isForm ? 'none' : 'block')
}

function voucherPanel(isWin, t) {
    dim(.6);
    const f = !isWin ? CL.fail : claimStep == 3 ? CL.claimed : (claimStep == 1 || claimStep == 2) ? CL.form : CL.win;
    if (!f || !f.w) return;
    const age = isWin && claimStep > 0 ? tick - claimT : t,
        e = eo(age / 16);
    if (e <= .05) return;
    const isFrame = isWin && (claimStep == 1 || claimStep == 2),
        w = isFrame ? 324 : 330,
        h = f.h * w / f.w,
        bob = isFrame ? 0 : Math.sin(tick * .07) * 3,
        cx = VW / 2,
        cy = isFrame ? 310 : VH / 2 - 24 + bob;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(e, e);
    ctx.drawImage(f.img, -w / 2, -h / 2, w, h);
    if (isFrame) {
        ptxt(claimStep == 1 ? 'ENTER DETAILS' : 'VERIFY OTP', 0, -h / 2 + h * .28, 175, 17, '#fff', '#7d0b1c');
        ptxt(claimStep == 1 ? 'GET OTP' : 'CLAIM REWARD', 0, -h / 2 + h * .825, 165, 16, '#fff', '#1d6b14')
    } else if (!isWin || claimStep == 0) {
        const bx = -w * .31,
            by = isWin ? h * .28 : h * .23,
            bw = w * .62,
            bh = h * .16,
            pu = .14 + .1 * Math.sin(tick * .16);
        ctx.fillStyle = `rgba(255,255,255,${pu})`;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, bh / 2);
        ctx.fill()
    }
    ctx.restore();
    if (isWin && claimStep == 3 && age < 32) {
        for (let k = 0; k < 8; k++) {
            const ang = k * .785 + age * .04,
                rad = age * 4.5,
                sx = cx + Math.cos(ang) * rad,
                sy = cy + Math.sin(ang) * rad * .7,
                sf = UI.fx_spark;
            if (sf.w) {
                ctx.globalAlpha = Math.max(0, 1 - age / 32);
                ctx.drawImage(sf.img, sx - 14, sy - 14, 28, 28)
            }
        }
        ctx.globalAlpha = 1
    }
    const by0 = cy + h / 2 + 12;
    if (isWin && claimStep == 3) {
        const code = 'SANTA' + (last.n >= 3 ? 100 : last.n == 2 ? 50 : 25),
            mw = 300,
            mh = 68;
        rr(cx - mw / 2, by0, mw, mh, 16, 'rgba(18,22,42,.88)');
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffd24a';
        ctx.beginPath();
        ctx.roundRect(cx - mw / 2, by0, mw, mh, 16);
        ctx.stroke();
        ptxt('VOUCHER CODE: ' + code, cx, by0 + 20, mw - 24, 15, '#ffd24a', 'rgba(0,0,0,0)');
        ptxt('Next time share this code with retailer', cx, by0 + 40, mw - 24, 11.5, '#fff', 'rgba(0,0,0,0)');
        ptxt('to avail discount.', cx, by0 + 55, mw - 24, 11.5, '#fff', 'rgba(0,0,0,0)');
        if (age > 12) {
            BT.push({
                id: 'vcp',
                x: cx - mw / 2,
                y: by0,
                w: mw,
                h: mh,
                fn: () => {
                    try {
                        navigator.clipboard?.writeText(code)
                    } catch (err) {}
                    toast('Code ' + code + ' copied!')
                }
            })
        }
    } else if (!isWin) {
        const bw = 128,
            bh = 40;
        rr(cx - bw - 8, by0, bw, bh, 14, '#6b7a99');
        ptxt('HOME', cx - bw / 2 - 8, by0 + bh / 2 + 1, bw - 16, 14, '#fff', '#374157');
        rr(cx + 8, by0, bw, bh, 14, '#35a626');
        ptxt('PLAY AGAIN', cx + bw / 2 + 8, by0 + bh / 2 + 1, bw - 16, 14, '#fff', '#1d6b14');
        if (age > 12) {
            BT.push({
                id: 'vh',
                x: cx - bw - 8,
                y: by0,
                w: bw,
                h: bh,
                fn: () => {
                    claimStep = 0;
                    goMenu()
                }
            }, {
                id: 'vr',
                x: cx + 8,
                y: by0,
                w: bw,
                h: bh,
                fn: () => {
                    claimStep = 0;
                    newRun()
                }
            })
        }
    }
    if (age > 12) {
        if (isWin && claimStep == 0) {
            BT.push({
                id: 'vc',
                x: cx - w * .34,
                y: cy + h * .25,
                w: w * .68,
                h: h * .22,
                fn: () => {
                    claimStep = 1;
                    claimT = tick;
                    sfx('click')
                }
            })
        } else if (isWin && claimStep == 1) {
            BT.push({
                id: 'vs',
                x: cx - w * .3,
                y: cy + h * .27,
                w: w * .6,
                h: h * .12,
                fn: () => {
                    const nm = document.getElementById('fName').value.trim(),
                        em = document.getElementById('fEmail').value.trim(),
                        ph = document.getElementById('fPhone').value.trim(),
                        pr = document.getElementById('fPriv').checked;
                    if (!nm || !em.includes('@') || ph.length != 10) {
                        toast('Enter name, email & 10-digit number');
                        return
                    }
                    if (!pr) {
                        toast('Please accept the Privacy Policy');
                        return
                    }
                    claimStep = 2;
                    claimT = tick;
                    sendOtp()
                }
            })
        } else if (isWin && claimStep == 2) {
            BT.push({
                id: 'vo',
                x: cx - w * .3,
                y: cy + h * .27,
                w: w * .6,
                h: h * .12,
                fn: () => {
                    if (document.getElementById('fOtp').value.trim() != otpCode) {
                        toast('Invalid OTP');
                        return
                    }
                    claimStep = 3;
                    claimT = tick;
                    sfx('win');
                    const code = 'SANTA' + (last.n >= 3 ? 100 : last.n == 2 ? 50 : 25);
                    showIosNotif('Candy Santa', 'Reward Claimed! Code: ' + code + '. Next time share this code with retailer to avail discount.', () => {
                        try {
                            navigator.clipboard?.writeText(code)
                        } catch (err) {}
                        toast('Code ' + code + ' copied!')
                    })
                }
            })
        } else if (!isWin) {
            BT.push({
                id: 'vf',
                x: cx - w * .34,
                y: cy + h * .2,
                w: w * .68,
                h: h * .22,
                fn: () => {
                    claimStep = 0;
                    newRun()
                }
            })
        }
    }
}

function completePanel() {
    voucherPanel(1, won - 30)
}

function failedPanel() {
    voucherPanel(0, lost - 40)
}

function levelsPanel() {
    const t = tick - atTick;
    dim(.5);
    const p = panel('panel_levels', 225, 336, t);
    if (!p) return;
    const d = p.d,
        c = d.cover,
        S = d.slots;
    rr(p.x + c[0] * p.s, p.y + c[1] * p.s, c[2] * p.s, c[3] * p.s, 8 * p.s, c[4]);
    S.forEach((r, i) => {
        const x = p.x + r[0] * p.s,
            y = p.y + r[1] * p.s,
            w = r[2] * p.s,
            h = r[3] * p.s;
        if (!i) {
            const g = ctx.createLinearGradient(0, y, 0, y + h);
            g.addColorStop(0, '#ffe168');
            g.addColorStop(1, '#f2a01c');
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 10 * p.s);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.lineWidth = 3 * p.s;
            ctx.strokeStyle = '#a85d12';
            ctx.stroke();
            ptxt('1', x + w / 2, y + h * .38, w * .6, 40 * p.s, '#fff', '#a85d12');
            for (let k = 0; k < 3; k++) {
                const f = UI[k < (save.stars[0] || 0) ? 'star_on' : 'star_off'],
                    sz = w * .27;
                if (f.w) ctx.drawImage(f.img, x + w / 2 + (k - 1) * sz * 1.05 - sz / 2, y + h * .68, sz, sz)
            }
        } else {
            const q = d.lockSrc;
            ctx.drawImage(p.f.img, q[0], q[1], q[2], q[3], x, y, w, h);
            ptxt(String(i + 1), x + w / 2, y + h * .16, w * .5, 18 * p.s, '#fff', '#4a3f3a')
        }
    });
    const tr = d.tree;
    if (UI.levels_tree.w) ctx.drawImage(UI.levels_tree.img, p.x + tr[0] * p.s, p.y + tr[1] * p.s, tr[2] * p.s, tr[3] * p.s);
    if (p.live) {
        zone('l0', p.x, p.y, p.s, S[0], newRun);
        for (let i = 1; i < 3; i++) zone('l' + i, p.x, p.y, p.s, S[i], () => toast('Level ' + (i + 1) + ' is locked'))
    }
    const e = eo((t - 6) / 14);
    if (t > 6) {
        btn('lh', 'ic_home', 70, 412 + (1 - e) * 60, .5, () => scr = 'menu');
        btn('lp', 'btn_play', 150, 414 + (1 - e) * 60, .5, newRun)
    }
}

function menuScreen() {
    const T0 = tick * .05;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    [
        ['CANDY', 66, '#fff', '#ffe3f1'],
        ['SANTA RUN', 114, '#ffd24a', '#fff6b8']
    ].forEach(([t, y, c, c2], i) => {
        ctx.font = `900 ${i?40:50}px system-ui`;
        y += Math.sin(T0 * 2 + i) * 3;
        const sc = 1 + Math.sin(T0 * 2.4 + i * 1.3) * .03,
            rot = Math.sin(T0 * 1.3 + i) * .022;
        ctx.save();
        ctx.translate(VW / 2, y);
        ctx.rotate(rot);
        ctx.scale(sc, sc);
        ctx.shadowColor = i ? 'rgba(255,190,60,.7)' : 'rgba(255,110,160,.7)';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#8e1630';
        ctx.strokeText(t, 0, 3);
        ctx.shadowBlur = 0;
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#e8334a';
        ctx.strokeText(t, 0, 0);
        const sx = ((T0 * 90 + i * 70) % 340) - 170,
            g = ctx.createLinearGradient(sx - 45, 0, sx + 45, 0);
        g.addColorStop(0, c);
        g.addColorStop(.5, c2);
        g.addColorStop(1, c);
        ctx.fillStyle = g;
        ctx.fillText(t, 0, 0);
        ctx.restore()
    });
    for (let k = 0; k < 6; k++) {
        const a = Math.max(0, Math.sin(T0 * 3.2 + k * 1.4)),
            sx = 54 + k * 50 + Math.sin(k * 9) * 14,
            sy = 42 + (k % 2) * 84 + Math.cos(k * 7) * 8,
            r = 2.5 + a * 4.5;
        if (a < .1) continue;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = a * .9;
        ctx.fillStyle = '#fff9d6';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * .28, -r * .28);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * .28, r * .28);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * .28, r * .28);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * .28, -r * .28);
        ctx.closePath();
        ctx.fill();
        ctx.restore()
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    const bob = Math.abs(Math.sin(T0 * 3)) * 5;
    spr(SPR.run[Math.floor(tick * .12) % 6], VW / 2, 306 - bob, true, .27);
    if (UI.btn_play.w) {
        const w = UI.btn_play.w * .78;
        btn('play', 'btn_play', (VW - w) / 2 + Math.sin(T0 * 3) * 0, 292, .78, newRun)
    }
}

function drawBanner() {
    const f = HI['hint_' + HB.k];
    if (!f || !f.w) return;
    const w = 136,
        h = f.h * w / f.w,
        age = HB.d - HB.t,
        a = age < 16 ? eo(age / 16) : HB.t < 14 ? HB.t / 14 : 1;
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.drawImage(f.img, VW - w - 6, 40 - (1 - a) * (h + 50), w, h);
    ctx.globalAlpha = 1
}

function drawBubble() {
    if (BUB.t <= 0 || P.dead || scr != 'play') return;
    const f = HI['bubble_' + BUB.k];
    if (!f || !f.w) return;
    const w = 50,
        h = f.h * w / f.w,
        e = eo(BUB.age / 10),
        k = BUB.t < 8 ? BUB.t / 8 : 1,
        bob = Math.sin(tick * .15) * 2,
        fl = P.face == -1 ? -1 : 1;
    ctx.save();
    ctx.translate(P.x + P.w / 2 + fl * 8, P.y - 2 + bob);
    ctx.scale(fl * e, e);
    ctx.globalAlpha = k;
    ctx.drawImage(f.img, -6, -h, w, h);
    ctx.restore();
    ctx.globalAlpha = 1
}

function drawFx() {
    drawBubble();
    for (const s of sparks) {
        s.l--;
        const f = UI.fx_spark;
        if (!f.w) continue;
        const k = 24 * (1 + (24 - s.l) / 10);
        ctx.globalAlpha = Math.max(0, s.l / 24);
        ctx.drawImage(f.img, s.x - k / 2, s.y - k / 2 - (24 - s.l), k, k)
    }
    ctx.globalAlpha = 1;
    sparks = sparks.filter(s => s.l > 0);
    if (scr != 'play' || P.dead) return;
    if (inv > 110 && UI.fx_glow.w) {
        const f = UI.fx_glow,
            w = 90;
        ctx.globalAlpha = Math.min(1, (inv - 110) / 25);
        ctx.drawImage(f.img, P.x + P.w / 2 - w / 2, P.y + P.h - w * f.h / f.w * .62, w, w * f.h / f.w);
        ctx.globalAlpha = 1
    }
    if (inv > 0 && (inv > 40 || inv % 8 < 5)) {
        const cx = P.x + P.w / 2,
            cy = P.y + P.h / 2,
            pu = 1 + Math.sin(tick * .2) * .04;
        ctx.beginPath();
        ctx.arc(cx, cy, 34 * pu, 0, 7);
        ctx.fillStyle = 'rgba(120,190,255,.16)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(150,210,255,.75)';
        ctx.stroke();
        const f = UI.shield;
        if (f.w) {
            ctx.globalAlpha = .7;
            ctx.drawImage(f.img, cx - 10, cy - 48, 20, 20 * f.h / f.w);
            ctx.globalAlpha = 1
        }
    }
}

function drawUI() {
    BT = [];
    syncClaimForm();
    document.getElementById('ctl').style.display = (scr == 'play' && !paused && !won && !lost) ? 'block' : 'none';
    if (scr == 'menu' || scr == 'levels') {
        if (scr == 'menu') menuScreen()
    } else {
        hudPlayer();
        if (hint > 0 && hint <= 200 && HB.t <= 0 && !won && !lost && !paused) {
            ctx.globalAlpha = Math.min(1, hint / 40);
            rr(60, 140, 240, 28, 14, 'rgba(0,0,0,.6)');
            ptxt('Hold DASH to cross wide gaps', VW / 2, 154, 230, 13, '#fff', '#000');
            ctx.globalAlpha = 1
        }
        if (HB.t > 0 && !paused && !won && !lost) drawBanner();
        if (!won && !lost) {
            const sx = VW - 78,
                sy = 10,
                sw = 68,
                sh = 28;
            rr(sx, sy, sw, sh, 14, 'rgba(0,0,0,.65)');
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(255,255,255,.55)';
            ctx.beginPath();
            ctx.roundRect(sx, sy, sw, sh, 14);
            ctx.stroke();
            ptxt('SKIP ▶', sx + sw / 2, sy + sh / 2 + 1, sw - 10, 11, '#fff', 'rgba(0,0,0,0)');
            BT.push({
                id: 'skl',
                x: sx,
                y: sy,
                w: sw,
                h: sh,
                fn: () => {
                    won = 31;
                    finish();
                    sfx('win')
                }
            })
        }
    }
    if (scr == 'play') {
        const ov = won > 30 || lost > 40;
        if (ov) BT = [];
        if (won > 30) completePanel();
        else if (lost > 40) failedPanel()
    } else if (scr == 'levels') {
        BT = [];
        levelsPanel()
    }
    if (tt > 0) {
        tt--;
        const a = Math.min(1, tt / 20);
        ctx.globalAlpha = a;
        ctx.font = '700 13px system-ui';
        const w = ctx.measureText(tmsg).width + 28;
        rr((VW - w) / 2, 486, w, 28, 14, 'rgba(0,0,0,.78)');
        ptxt(tmsg, VW / 2, 500, w, 13, '#fff', 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1
    }
}
Promise.all(PR).then(start);