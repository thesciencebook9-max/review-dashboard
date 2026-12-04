/* Insivo Labs home: hero "Comets" and lower "Constellation" animations
   (from Oscar's chosen animation gallery, options 6 and 8), drawn larger. */
(function () {
  var TOUCH = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  var reduce = false; /* always animate, as in the gallery Oscar picked from */
  var SIZE = 1.45, NSIZE = 2.1; /* NSIZE: the lower constellation, made bigger again */ /* bigger than the gallery version */
  var STOPS = [[0, 214, 69, 122], [0.4, 234, 98, 80], [0.72, 242, 150, 58], [1, 246, 207, 63]];
  function rgbAt(t) {
    t = Math.max(0, Math.min(1, t));
    for (var i = 1; i < STOPS.length; i++) {
      if (t <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
      }
    }
    var e = STOPS[STOPS.length - 1]; return [e[1], e[2], e[3]];
  }
  function rgba(t, a) { var c = rgbAt(t); return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + a + ")"; }
  var NB = 18, bcol = [];
  for (var bi = 0; bi < NB; bi++) { var cc = rgbAt((bi + 0.5) / NB); bcol.push("rgb(" + Math.round(cc[0]) + "," + Math.round(cc[1]) + "," + Math.round(cc[2]) + ")"); }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  var theme = { accent: "#1f6feb" };
  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    theme.accent = cs.getPropertyValue("--acc").trim() || "#1f6feb";
  }
  readTheme();
  try { window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", readTheme); } catch (e) {}

  // The ribbon path used by the triangle flow and the data streams.
  var P_NARROW = [[-0.08, 0.97], [0.58, 0.98], [0.30, 0.02], [1.08, 0.05]]; /* phone: S-curve that uses the full panel height and ends inside the frame */
  var P_WIDE = [[-0.08, 0.96], [0.40, 1.10], [1.00, 0.98], [1.08, -0.02]];
  var STRAIGHT = 0.10; /* pull the curve 10% toward a straight line */
  /* paths start and end just past the screen edges */
  function makePath(W, flip) {
    var wide = W >= 760, P = wide ? P_WIDE : P_NARROW;
    P = P.map(function (q, i) { var k = i / 3, lx = P[0][0] + (P[3][0] - P[0][0]) * k, ly = P[0][1] + (P[3][1] - P[0][1]) * k; return [q[0] + (lx - q[0]) * STRAIGHT, q[1] + (ly - q[1]) * STRAIGHT]; });
    if (flip) P = P.map(function (q) { return [q[0], 1 - q[1]]; }); /* comets: sweep across the top, by the headline */
    return {
      yt: wide ? 0.05 : 0.10, ys: wide ? 0.90 : 0.80,
      bez: function (t) {
        var u = 1 - t, a = u * u * u, b2 = 3 * u * u * t, c2 = 3 * u * t * t, d = t * t * t;
        return [
          a * P[0][0] + b2 * P[1][0] + c2 * P[2][0] + d * P[3][0],
          a * P[0][1] + b2 * P[1][1] + c2 * P[2][1] + d * P[3][1],
          3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]),
          3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1])
        ];
      }
    };
  }

  /* ---------- New flow-style variants (3 to 9) ---------- */
  function rib(pa, W, H, t) {
    var q = pa.bez(t), tx = q[2] * W, ty = q[3] * H * pa.ys, len = Math.sqrt(tx * tx + ty * ty) || 1;
    return [q[0] * W, H * (pa.yt + pa.ys * q[1]), -ty / len, tx / len, Math.atan2(ty, tx)];
  }
  function gauss3() { var r = Math.random; return (r() + r() + r()) / 1.5 - 1; }
  function bucketOf(t) { return Math.min(NB - 1, Math.max(0, Math.floor(t * NB))); }
  function hasPtr(ptr) { return ptr.x > -1000; }
  /* Spring-damper offset around a base point. sign +1 pushes away from the pointer, -1 pulls toward it. Returns 0..1 closeness. */
  function spring(p, bx, by, ptr, on, R, F, dt, sign) {
    var near = 0;
    if (on) {
      var dx = bx + p.ox - ptr.x, dy = by + p.oy - ptr.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < R && d > 1) { near = 1 - d / R; var a = F * near * near * sign; p.vx += dx / d * a * dt; p.vy += dy / d * a * dt; }
    }
    p.vx -= p.ox * 7 * dt; p.vy -= p.oy * 7 * dt;
    var damp = Math.exp(-dt * 4.5); p.vx *= damp; p.vy *= damp;
    p.ox += p.vx * dt; p.oy += p.vy * dt;
    return near;
  }
  function triPath(ctx, x, y, a, s) {
    ctx.moveTo(x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.15);
    ctx.lineTo(x + Math.cos(a + 2.55) * s, y + Math.sin(a + 2.55) * s);
    ctx.lineTo(x + Math.cos(a - 2.55) * s, y + Math.sin(a - 2.55) * s);
    ctx.closePath();
  }
  /* ---------- 6. Comets ---------- */
  /* Upper animation: a huge swarm of tiny fish (tens of thousands of particles).
     It schools like real fish and streams toward every finger or the pointer,
     splitting between fingers on multi-touch. Drawn straight into pixels for speed. */
  function school() {
    var NCOL = 10, holeAge = 0, ST, DH, CI, SPR = null, W = 0, H = 0, N = 0, ACT = 0, X, Y, VX, VY, S, HX, HY, W1, GC = null, GX, GY, img = null, buf = null, IW = 0, IH = 0, scale = 1;
    var PAL = [], TAIL = [], NP = 64, slowF = 0, lastT = 0;
    (function () {
      var le = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
      for (var i = 0; i < NP; i++) {
        var r = 17, g = 17, b = 17; /* all fish black (Oscar, 2026-12-04) */
        PAL.push(le ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0);
        TAIL.push(le ? ((110 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 110) >>> 0);
      }
    })();
    function target() { return Math.max(400, Math.min(5000, Math.round(W * H * (W < 600 ? 0.0055 : 0.0056)))); /* count follows the banner's area */ }
    return {
      resize: function (w, h) {
        var oW = W, oH = H; W = w; H = h;
        var n = target();
        if (n !== N) {
          var nX = new Float32Array(n), nY = new Float32Array(n), nVX = new Float32Array(n), nVY = new Float32Array(n), nS = new Float32Array(n);
          for (var i = 0; i < n; i++) {
            if (i < N) { nX[i] = X[i] * W / oW; nY[i] = Y[i] * H / oH; nVX[i] = VX[i]; nVY[i] = VY[i]; nS[i] = S[i]; }
            else { nX[i] = Math.random() * W; nY[i] = Math.random() * H; nVX[i] = 20; nVY[i] = 0; nS[i] = 0.5 + Math.pow(Math.random(), 1.6) * 1.4; }
          }
          X = nX; Y = nY; VX = nVX; VY = nVY; S = nS; N = n; ACT = n;
          HX = new Float32Array(n); HY = new Float32Array(n); W1 = new Float32Array(n); CI = new Uint8Array(n); ST = new Float32Array(n).fill(1); DH = new Float32Array(n).fill(999);
          for (var hq = 0; hq < n; hq++) { var an = (Math.random() - 0.5) * 1.2; HX[hq] = Math.cos(an); HY[hq] = Math.sin(an); W1[hq] = Math.random() * 6.283; CI[hq] = (Math.random() * NCOL) | 0; }
        } else if (oW) { for (var k = 0; k < N; k++) { X[k] *= W / oW; Y[k] *= H / oH; } }
        img = null;
      },
      step: function (dt, time, ptr) {
        var now = performance.now();
        if (lastT) { var fr = now - lastT; if (fr > 34) { if (++slowF > 45 && ACT > 600) { ACT = Math.max(600, (ACT * 0.8) | 0); slowF = 0; } } else slowF = 0; }
        lastT = now;
        /* Fish-like schooling, done on a coarse grid so tens of thousands stay fast:
           each fish matches the heading of fish around it, drifts toward the crowd,
           keeps its distance when it gets crowded, turns gradually, and swims in bursts and glides. */
        var C = 30, gw = Math.ceil(W / C) + 2, gh = Math.ceil(H / C) + 2, gn = gw * gh, i, j;
        if (!GC || GC.length !== gn) { GC = new Float32Array(gn); GX = new Float32Array(gn); GY = new Float32Array(gn); }
        GC.fill(0); GX.fill(0); GY.fill(0);
        for (i = 0; i < ACT; i++) { var c0 = (((Y[i] / C) | 0) + 1) * gw + ((X[i] / C) | 0) + 1; if (c0 >= 0 && c0 < gn) { GC[c0]++; GX[c0] += HX[i]; GY[c0] += HY[i]; } }
        var cap = ACT / (gw * gh) * 2.2 + 2;
        var T = ptr.list || [], nt = T.length;
        holeAge = nt ? holeAge + dt : 0;
        var grow = Math.min(1, holeAge / 0.4), RH = 230 * grow, RH2 = RH * RH;
        var maxTurn = 2.0 * dt;
        for (i = 0; i < ACT; i++) {
          var x = X[i], y = Y[i], hx = HX[i], hy = HY[i], s = S[i];
          /* black hole: every touch opens one; fish inside its reach spiral in,
             speed up and stretch, then vanish and rejoin the school from the left edge */
          if (nt && grow > 0.05) {
            var bi = 0, bd = 1e12;
            for (j = 0; j < nt; j++) { var ex = T[j].x - x, ey = T[j].y - y, ed = ex * ex + ey * ey; if (ed < bd) { bd = ed; bi = j; } }
            if (bd < RH2) {
              var dd = Math.sqrt(bd) || 1, ux = (T[bi].x - x) / dd, uy = (T[bi].y - y) / dd, g = 26000 * grow / (dd + 25), sw = 0.6;
              if (dd < 90) { var kin = 1 - dd / 90; g += 260000 * grow * kin * kin / (dd + 25); sw = 0.6 - 0.45 * kin; } /* much stronger pull close in */
              /* sucked in: the pull keeps the swirl, and any speed carrying a fish back
                 out is cancelled, so nothing slingshots past the hole */
              var vx2 = VX[i] + (ux * g - uy * g * sw) * dt, vy2 = VY[i] + (uy * g + ux * g * sw) * dt;
              var vr = vx2 * ux + vy2 * uy;
              if (vr < 0) { vx2 -= ux * vr; vy2 -= uy * vr; }
              var tv = -vx2 * uy + vy2 * ux, tmax = 60 + dd * 2.2;
              if (Math.abs(tv) > tmax) { var cut = (Math.abs(tv) - tmax) * (tv > 0 ? 1 : -1); vx2 += uy * cut; vy2 -= ux * cut; }
              var net = 1;
              x += vx2 * dt; y += vy2 * dt;
              var k2 = 1 - dd / RH; ST[i] = 1 + 3.2 * k2 * k2 * k2; DH[i] = dd;
              if (dd < 14) { x = -8 - Math.random() * 30; y = Math.random() * H; vx2 = 40; vy2 = 0; ST[i] = 1; DH[i] = 999; }
              var vlen = Math.sqrt(vx2 * vx2 + vy2 * vy2) || 1;
              X[i] = x; Y[i] = y; VX[i] = vx2; VY[i] = vy2; HX[i] = vx2 / vlen; HY[i] = vy2 / vlen;
              continue;
            }
          }
          if (ST[i] > 1) { ST[i] = Math.max(1, ST[i] - dt * 3); } DH[i] = 999;
          var gx = ((x / C) | 0) + 1, gy = ((y / C) | 0) + 1, ci = gy * gw + gx;
          var ax = 0, ay = 0, cl = 0, cr = 0, cu = 0, cd = 0;
          if (gx > 1 && gx < gw - 2 && gy > 1 && gy < gh - 2) {
            for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) { var cc = ci + oy * gw + ox; ax += GX[cc]; ay += GY[cc]; }
            cl = GC[ci - 2] + GC[ci - 2 - gw] + GC[ci - 2 + gw]; cr = GC[ci + 2] + GC[ci + 2 - gw] + GC[ci + 2 + gw];
            cu = GC[ci - 2 * gw] + GC[ci - 2 * gw - 1] + GC[ci - 2 * gw + 1]; cd = GC[ci + 2 * gw] + GC[ci + 2 * gw - 1] + GC[ci + 2 * gw + 1];
          }
          var al = Math.sqrt(ax * ax + ay * ay) || 1, dx = ax / al * 1.0, dy = ay / al * 1.0;
          var crowd = GC[ci] || 0, coh = crowd > cap ? -0.9 : 0.5, tot = cl + cr + cu + cd + 1;
          dx += (cr - cl) / tot * coh * 2; dy += (cd - cu) / tot * coh * 1.6;
          var wa = W1[i] + time * 0.6; dx += Math.sin(wa) * 0.12 + 0.55; dy += Math.cos(wa * 1.3) * 0.12; /* steady left-to-right swim */
          if (y < 14) dy += (14 - y) * 0.12; else if (y > H - 14) dy -= (y - H + 14) * 0.12;
          var dl = Math.sqrt(dx * dx + dy * dy) || 1; dx /= dl; dy /= dl;
          var cross = hx * dy - hy * dx, dot = hx * dx + hy * dy, turn = cross;
          if (dot < 0) turn = cross < 0 ? -1 : 1;
          turn = Math.max(-maxTurn, Math.min(maxTurn, turn * maxTurn * 1.6));
          var nhx = hx - hy * turn, nhy = hy + hx * turn, nl = Math.sqrt(nhx * nhx + nhy * nhy) || 1; hx = nhx / nl; hy = nhy / nl;
          var ph = time * (1.6 + s) + W1[i] * 3, burst = Math.sin(ph); burst = burst > 0.55 ? 1.9 : 0.85;
          var sp = 55 * s * burst;
          var vx = VX[i] + (hx * sp - VX[i]) * Math.min(1, dt * 4), vy = VY[i] + (hy * sp - VY[i]) * Math.min(1, dt * 4);
          var wig = Math.sin(time * 11 + W1[i] * 7) * 0.8 * s;
          x += (vx - hy * wig) * dt; y += (vy + hx * wig) * dt;
          if (x > W + 4) x -= W + 8; else if (x < -4) x += W + 8;
          if (y < 1) y = 1; else if (y > H - 1) y = H - 1;
          X[i] = x; Y[i] = y; VX[i] = vx; VY[i] = vy; HX[i] = hx; HY[i] = hy;
        }
      },
      draw: function (ctx, w, h, time, ptr) {
        var T = (ptr && ptr.list) || [], grow = Math.min(1, holeAge / 0.4), hj;
        /* glow of the black hole's swirling disc, under the fish */
        if (T.length && grow > 0.05) for (hj = 0; hj < T.length; hj++) {
          var hr = 70 * grow, gg = ctx.createRadialGradient(T[hj].x, T[hj].y, 8, T[hj].x, T[hj].y, hr);
          gg.addColorStop(0, rgba(0.15, 0.55)); gg.addColorStop(0.35, rgba(0.6, 0.35)); gg.addColorStop(1, rgba(0.9, 0));
          ctx.globalAlpha = 1; ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(T[hj].x, T[hj].y, hr, 0, 6.283); ctx.fill();
        }
        /* each fish is a small pre-drawn sprite (pointed head, tapered body, forked tail),
           picked by heading and tail-beat phase, so thousands stay smooth */
        if (!SPR) SPR = makeSprites(Math.min(2, window.devicePixelRatio || 1), NCOL);
        var NA = SPR.na, NPH = SPR.nph, SZ = SPR.size;
        ctx.globalAlpha = 0.9;
        for (var i = 0; i < ACT; i++) {
          var x = X[i], y = Y[i]; if (x < -12 || x > W + 12) continue;
          var an = Math.atan2(VY[i], VX[i]), ai = Math.round((an / 6.2832 + 1) * NA) % NA;
          var ph = ((Math.sin(time * 12 + W1[i] * 7) + 1) * 0.5 * (NPH - 1) + 0.5) | 0;
          var d = SZ * S[i], st = ST[i], dh = DH[i];
          if (st > 1.04 || dh < 45) {
            /* stretched as it falls in, and shrinking at the edge of the hole */
            var shr = Math.min(1, dh / 45);
            ctx.save(); ctx.translate(x, y); ctx.rotate(an); ctx.scale(st * shr, shr / Math.sqrt(st));
            ctx.drawImage(SPR.cv, ph * SPR.px, CI[i] * SPR.px, SPR.px, SPR.px, -d / 2, -d / 2, d, d);
            ctx.restore();
          } else ctx.drawImage(SPR.cv, (ai * NPH + ph) * SPR.px, CI[i] * SPR.px, SPR.px, SPR.px, x - d / 2, y - d / 2, d, d);
        }
        /* the black hole itself, on top: a black core with a thin bright rim */
        if (T.length && grow > 0.05) for (hj = 0; hj < T.length; hj++) {
          var cr2 = (13 + Math.sin(time * 6 + hj) * 1.2) * grow;
          ctx.globalAlpha = 1; ctx.fillStyle = "#0b0b0f"; ctx.beginPath(); ctx.arc(T[hj].x, T[hj].y, cr2, 0, 6.283); ctx.fill();
          ctx.strokeStyle = rgba(0.75, 0.9); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(T[hj].x, T[hj].y, cr2 + 1.5, 0, 6.283); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
  }
  function makeSprites(dpr, ncol) {
    /* one row per colour, taken from the constellation's pink-to-yellow gradient */
    var NA = 32, NPH = 5, SIZE = 20, PX = Math.ceil(SIZE * dpr), cv = document.createElement("canvas");
    cv.width = PX * NA * NPH; cv.height = PX * ncol;
    var c = cv.getContext("2d");
    for (var k = 0; k < ncol; k++) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba((k + 0.5) / ncol, 1);
    for (var a = 0; a < NA; a++) for (var p = 0; p < NPH; p++) {
      c.setTransform(dpr, 0, 0, dpr, (a * NPH + p) * PX + PX / 2, k * PX + PX / 2);
      c.rotate(a / NA * 6.2832);
      var L = 15, B = L * 0.16, tb = (p / (NPH - 1) * 2 - 1) * L * 0.12;
      c.beginPath();
      c.moveTo(L * 0.5, 0);
      c.quadraticCurveTo(L * 0.1, B * 1.4, -L * 0.28, tb * 0.4 + B * 0.25);
      c.lineTo(-L * 0.5, tb + B * 1.3);
      c.lineTo(-L * 0.36, tb * 0.4);
      c.lineTo(-L * 0.5, tb - B * 1.3);
      c.lineTo(-L * 0.28, tb * 0.4 - B * 0.25);
      c.quadraticCurveTo(L * 0.1, -B * 1.4, L * 0.5, 0);
      c.fill();
    } }
    return { cv: cv, na: NA, nph: NPH, size: SIZE, px: PX };
  }
  function comets() {
    var W, H, pa, cs = [], baseW = 60, sc = 1, sx = -9999, sy = -9999, str = 0, TL = 14;
    function fresh(c) { c.speed = 0.09 + 0.09 * Math.random(); c.len = 0.16 + 0.1 * Math.random(); }
    return {
      resize: function (w, h) {
        W = w; H = h; pa = makePath(W, true); sc = Math.max(0.8, Math.min(1.2, W / 900)); baseW = Math.max(46, Math.min(120, W * 0.1)) * SIZE * (W < 760 ? 1.35 : 1); cs = [];
        var n = W < 600 ? 16 : 26;
        for (var i = 0; i < n; i++) { var c = { t: Math.random() * 1.1 - 0.1, o: (i / (n - 1)) * 2 - 1 + (Math.random() - 0.5) * 0.15, ph: Math.random() * 6.283, w: (2.8 + 2 * Math.random()) * sc * SIZE * (W < 760 ? 1.35 : 1) }; fresh(c); cs.push(c); }
      },
      step: function (dt, time, ptr) {
        var on = hasPtr(ptr);
        if (on) { if (str < 0.05) { sx = ptr.x; sy = ptr.y; } sx += (ptr.x - sx) * Math.min(1, dt * 14); sy += (ptr.y - sy) * Math.min(1, dt * 14); }
        str += ((on ? 1 : 0) - str) * Math.min(1, dt * 8);
        for (var i = 0; i < cs.length; i++) { var c = cs[i]; c.t += c.speed * dt; if (c.t > 1 + c.len) { c.t = -0.05 - Math.random() * 0.4; fresh(c); } }
      },
      draw: function (ctx, w, h, time) {
        var R = (TOUCH ? 140 : 105) * SIZE, px = [], py = [], pv = [], pt = [];
        ctx.lineCap = "round";
        for (var i = 0; i < cs.length; i++) {
          var c = cs[i], j;
          for (j = 0; j <= TL; j++) {
            var tt = c.t - c.len * j / TL;
            if (tt < 0 || tt > 1) { pv[j] = false; continue; }
            var f = rib(pa, W, H, tt), hw = baseW * (0.95 - 0.5 * smooth(tt)), off = c.o * hw + Math.sin(time * 0.9 + c.ph + tt * 9) * 4;
            var x = f[0] + f[2] * off, y = f[1] + f[3] * off;
            if (str > 0.01) { var dx = x - sx, dy = y - sy, d = Math.sqrt(dx * dx + dy * dy); if (d < R && d > 0.5) { var pu = Math.pow(1 - d / R, 2) * R * 0.55 * str; x += dx / d * pu; y += dy / d * pu; } }
            px[j] = x; py[j] = y; pv[j] = true; pt[j] = tt;
          }
          for (j = 1; j <= TL; j++) {
            if (!pv[j] || !pv[j - 1]) continue;
            var k = j / TL;
            ctx.strokeStyle = rgba(pt[j], 0.9 * (1 - k)); ctx.lineWidth = c.w * (1 - k) + 0.4;
            ctx.beginPath(); ctx.moveTo(px[j - 1], py[j - 1]); ctx.lineTo(px[j], py[j]); ctx.stroke();
          }
          if (pv[0]) {
            var fade = smooth(pt[0] / 0.05) * smooth((1 - pt[0]) / 0.05);
            ctx.fillStyle = rgba(pt[0], 0.2 * fade); ctx.beginPath(); ctx.arc(px[0], py[0], c.w * 3.2, 0, 6.283); ctx.fill();
            ctx.fillStyle = rgba(pt[0], fade); ctx.beginPath(); ctx.arc(px[0], py[0], c.w * 1.15, 0, 6.283); ctx.fill();
          }
        }
      }
    };
  }
  /* ---------- 8. Constellation ---------- */
  function constellation() {
    var gUntil = 0;
    var W, H, pa, nodes = [], links = [], sc = 1, baseW = 60, D = 70, fl = [];
    return {
      resize: function (w, h) {
        W = w; H = h; pa = makePath(W); sc = Math.max(0.8, Math.min(1.2, W / 900)); baseW = Math.max(48, Math.min(150, W * 0.13)) * NSIZE * (W < 760 ? 1.45 : 1);
        D = (W < 600 ? 58 : 78) * 1.55; nodes = [];
        var n = W < 600 ? 110 : 230;
        for (var i = 0; i < n; i++) { var r = Math.random; nodes.push({ t: r(), o: gauss3(), speed: 0.012 + 0.025 * r(), phase: r() * 6.283, r: (1.8 + 1.8 * r()) * sc * NSIZE * (W < 760 ? 1.45 : 1), ox: 0, oy: 0, vx: 0, vy: 0, x: 0, y: 0, b: 0, a: 1 }); }
      },
      step: function (dt, time, ptr) {
        var on = hasPtr(ptr), R = TOUCH ? 150 : 120, i, j;
        for (i = 0; i < nodes.length; i++) {
          var p = nodes[i];
          p.t += p.speed * dt;
          if (p.t > 1) { p.t -= 1; p.o = gauss3(); p.ox = p.oy = p.vx = p.vy = 0; }
          var f = rib(pa, W, H, p.t), hw = baseW * (0.55 + 0.6 * Math.sin(Math.PI * p.t)), wob = Math.sin(time * 0.7 + p.phase) * 7;
          var cx = f[0] + f[2] * (p.o * hw + wob), cy = f[1] + f[3] * (p.o * hw + wob) + Math.cos(time * 0.6 + p.phase) * 4;
          spring(p, cx, cy, ptr, on, R, 380, dt, -1);
          p.x = cx + p.ox; p.y = cy + p.oy; p.b = bucketOf(p.t); p.a = smooth(p.t / 0.06) * smooth((1 - p.t) / 0.06);
        }
        links = []; fl = [];
        var D2 = D * D, FD = D * 0.85; /* focus range halved (Oscar, 2026-12-05) */
        for (i = 0; i < nodes.length; i++) {
          var a = nodes[i];
          if (a.a < 0.1) continue;
          for (j = i + 1; j < nodes.length; j++) {
            var c = nodes[j]; if (c.a < 0.1) continue;
            var dx = a.x - c.x, dy = a.y - c.y, d2 = dx * dx + dy * dy;
            if (d2 < D2) links.push({ a: a, c: c, k: (d2 < D2 * 0.3 ? 0 : 1) * NB + a.b });
          }
          if (on) { var fx = a.x - ptr.x, fy = a.y - ptr.y, fd = Math.sqrt(fx * fx + fy * fy); if (fd < FD) fl.push({ a: a, f: 1 - fd / FD }); }
        }
      },
      draw: function (ctx, w, h, time, ptr) {
        var k, i, l;
        ctx.lineCap = "round";
        for (k = 0; k < 2 * NB; k++) {
          ctx.strokeStyle = bcol[k % NB]; ctx.globalAlpha = k < NB ? 0.6 : 0.28; ctx.lineWidth = k < NB ? 1.3 : 1; ctx.beginPath(); var any = false;
          for (i = 0; i < links.length; i++) { l = links[i]; if (l.k !== k) continue; ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.c.x, l.c.y); any = true; }
          if (any) ctx.stroke();
        }
        ctx.globalAlpha = 0.95;
        for (var b = 0; b < NB; b++) {
          ctx.fillStyle = bcol[b]; ctx.beginPath();
          for (i = 0; i < nodes.length; i++) { var p = nodes[i]; if (p.b !== b || p.a < 0.1) continue; var r = p.r * p.a; ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, 6.283); }
          ctx.fill();
        }
        /* focus lines, point and linked dots in black, with random white glitch flickers
           that hold for 0.5 s */
        var NOW = performance.now(), gR = Math.random();
        if (fl.length && gR < 0.004) gUntil = NOW + 500;            /* whole cluster turns white for 0.5 s */
        var gAll = NOW < gUntil, gShift = !gAll && gR > 0.97 ? (Math.random() - 0.5) * 14 : 0, gSlice = gR > 0.993;
        var GX = ptr.x + gShift;
        ctx.lineWidth = 1.4;
        for (i = 0; i < fl.length; i++) {
          var na = fl[i].a;
          if (Math.random() < 0.004) na.lw = NOW + 500;              /* a line turns white for 0.5 s */
          if (Math.random() < 0.006) { na.wu = NOW + 500; na.bar = Math.random() < 0.4; } /* a dot turns white for 0.5 s */
          var wl = gAll || NOW < (na.lw || 0);
          ctx.strokeStyle = wl ? "#fff" : "#111"; ctx.globalAlpha = wl ? 1 : 0.35 + 0.55 * fl[i].f;
          ctx.beginPath(); ctx.moveTo(GX, ptr.y); ctx.lineTo(na.x + gShift, na.y); ctx.stroke();
        }
        for (i = 0; i < fl.length; i++) {
          var fa = fl[i].a, fr2 = fa.r * fa.a; if (fa.a < 0.1) continue;
          var ox = gShift + (gSlice && (fa.y | 0) % 3 === 0 ? (Math.random() - 0.5) * 18 : 0), wd = gAll || NOW < (fa.wu || 0);
          ctx.globalAlpha = 1; ctx.fillStyle = wd ? "#fff" : "#111"; ctx.strokeStyle = "#111"; ctx.lineWidth = 1;
          if (wd && fa.bar && !gAll) { ctx.fillRect(fa.x + ox - fr2 * 1.6, fa.y - fr2 * 0.5, fr2 * 3.2, fr2); ctx.strokeRect(fa.x + ox - fr2 * 1.6, fa.y - fr2 * 0.5, fr2 * 3.2, fr2); }
          else { ctx.beginPath(); ctx.arc(fa.x + ox, fa.y, fr2, 0, 6.283); ctx.fill(); if (wd) ctx.stroke(); }
        }
        if (ptr.x > -1000) { ctx.globalAlpha = 0.9; ctx.fillStyle = gAll ? "#fff" : "#111"; ctx.beginPath(); ctx.arc(GX, ptr.y, 4, 0, 6.283); ctx.fill(); ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(GX, ptr.y, 12, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    };
  }

  function mount(stage, factory) {
    var cv = stage.querySelector("canvas"), ctx = cv.getContext("2d"), v = factory();
    var dprCap = TOUCH ? 1.5 : 2, slow = 0, ema = 0.016;
    var W = 0, H = 0, running = false, visible = false, last = 0, time = 0, ptr = { x: -9999, y: -9999, list: [] };
    function render() { ctx.clearRect(0, 0, W, H); v.draw(ctx, W, H, time, ptr); }
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(dprCap, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      v.resize(W, H);
      if (reduce) { for (var k = 0; k < 160; k++) { time += 0.05; v.step(0.05, time, ptr); } }
      else if (!running) { time += 0.016; v.step(0.016, time, ptr); }
      render();
    }
    function frame(now) {
      if (!running) return;
      var raw = (now - last) / 1000 || 0.016, dt = Math.min(0.05, raw); last = now; time += dt;
      ema += (raw - ema) * 0.05;
      if (dprCap > 1 && ema > 0.03) { if (++slow > 90) { dprCap = 1; slow = 0; size(); } } else slow = 0;
      v.step(dt, time, ptr); render(); requestAnimationFrame(frame);
    }
    function start() { if (running || reduce || !visible || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
    function stop() { running = false; }
    function setPtr(cx, cy) { var r = stage.getBoundingClientRect(); ptr.x = cx - r.left; ptr.y = cy - r.top; ptr.list = [{ x: ptr.x, y: ptr.y }]; }
    var area = stage.parentElement;
    area.addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; setPtr(e.clientX, e.clientY); });
    area.addEventListener("pointerleave", function (e) { if (e.pointerType === "touch") return; ptr.x = ptr.y = -9999; ptr.list = []; });
    function onTouch(e) {
      var t = e.touches[0]; if (!t) return; setPtr(t.clientX, t.clientY);
      var r = stage.getBoundingClientRect(); ptr.list = [];
      for (var i = 0; i < e.touches.length; i++) ptr.list.push({ x: e.touches[i].clientX - r.left, y: e.touches[i].clientY - r.top });
    }
    area.addEventListener("touchstart", onTouch, { passive: true });
    area.addEventListener("touchmove", onTouch, { passive: true });
    function endTouch(e) { if (e && e.touches && e.touches.length) { onTouch(e); return; } ptr.x = ptr.y = -9999; ptr.list = []; }
    area.addEventListener("touchend", endTouch, { passive: true });
    area.addEventListener("touchcancel", endTouch, { passive: true });
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(stage);
    else { visible = true; }
    if ("ResizeObserver" in window) new ResizeObserver(size).observe(stage); else window.addEventListener("resize", size);
    size(); start();
  }
  var a = document.getElementById("cometStage"), b = document.getElementById("netStage");
  /* the comets begin below the hero text, not behind it */
  function placeComets() {
    var bg = a.parentElement, tx = bg.querySelector(".hero > div:first-child");
    if (!tx) return;
    var top = Math.round(tx.getBoundingClientRect().bottom - bg.getBoundingClientRect().top + 12);
    a.style.top = top + "px";
  }
  if (a) { placeComets(); window.addEventListener("resize", placeComets); if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeComets); }
  if (a) mount(a, school);
  if (b) mount(b, constellation);
})();
