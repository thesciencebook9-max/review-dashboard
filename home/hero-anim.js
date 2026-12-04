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
  /* Upper animation: a school of tiny fish. Boids (stay apart, swim together,
     move as one) chasing a slow wandering point; they scatter from a finger or pointer. */
  function school() {
    var W, H, f = [], CELL = 28, grid = {}, MAXV = 70, R = TOUCH ? 90 : 75;
    function tgt(time) {
      return [W * (0.5 + 0.46 * Math.sin(time * 0.11) * Math.cos(time * 0.037)),
              H * (0.5 + 0.34 * Math.sin(time * 0.23 + 1.3))];
    }
    return {
      resize: function (w, h) {
        var oldW = W, oldH = H; W = w; H = h;
        var n = W < 600 ? 170 : W < 1000 ? 260 : 340;
        if (f.length && oldW) { for (var k = 0; k < f.length; k++) { f[k].x *= W / oldW; f[k].y *= H / oldH; } }
        while (f.length < n) {
          var a = Math.random() * 6.283, r = Math.random() * 60;
          f.push({ x: W * 0.3 + Math.cos(a) * r, y: H * 0.5 + Math.sin(a) * r, vx: 40 + Math.random() * 10, vy: (Math.random() - 0.5) * 10,
                   l: 3 + Math.random() * 2.2, ph: Math.random() * 6.283 });
        }
        f.length = n;
      },
      step: function (dt, time, ptr) {
        var on = hasPtr(ptr), T = tgt(time), i, j, b, key;
        grid = {};
        for (i = 0; i < f.length; i++) { b = f[i]; key = ((b.x / CELL) | 0) + "," + ((b.y / CELL) | 0); (grid[key] || (grid[key] = [])).push(b); }
        for (i = 0; i < f.length; i++) {
          b = f[i];
          var cx = (b.x / CELL) | 0, cy = (b.y / CELL) | 0, n = 0, ax = 0, ay = 0, mx = 0, my = 0, sx = 0, sy = 0;
          for (var gx = cx - 1; gx <= cx + 1; gx++) for (var gy = cy - 1; gy <= cy + 1; gy++) {
            var cellA = grid[gx + "," + gy]; if (!cellA) continue;
            for (j = 0; j < cellA.length; j++) {
              var o = cellA[j]; if (o === b) continue;
              var dx = o.x - b.x, dy = o.y - b.y, d2 = dx * dx + dy * dy;
              if (d2 > CELL * CELL) continue;
              n++; ax += o.vx; ay += o.vy; mx += o.x; my += o.y;
              if (d2 < 196) { var inv = 1 / (d2 + 1); sx -= dx * inv; sy -= dy * inv; }
            }
          }
          var fx = 0, fy = 0;
          if (n) { fx += (ax / n - b.vx) * 1.6 + (mx / n - b.x) * 0.35; fy += (ay / n - b.vy) * 1.6 + (my / n - b.y) * 0.35; }
          fx += sx * 1400; fy += sy * 1400;
          var tx = T[0] - b.x, ty = T[1] - b.y, td = Math.sqrt(tx * tx + ty * ty) || 1;
          fx += tx / td * 38; fy += ty / td * 38;
          fx += Math.sin(time * 1.7 + b.ph) * 14; fy += Math.cos(time * 1.3 + b.ph) * 14;
          if (on) { var px = b.x - ptr.x, py = b.y - ptr.y, pd = Math.sqrt(px * px + py * py); if (pd < R && pd > 0.5) { var push = (1 - pd / R) * 2600; fx += px / pd * push; fy += py / pd * push; } }
          if (b.y < 8) fy += 300; if (b.y > H - 8) fy -= 300; if (b.x < -20) fx += 300; if (b.x > W + 20) fx -= 300;
          b.vx += fx * dt; b.vy += fy * dt;
          var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy), mxv = on ? MAXV * 2.2 : MAXV;
          if (sp > mxv) { b.vx *= mxv / sp; b.vy *= mxv / sp; } else if (sp < 22) { b.vx *= 22 / (sp || 1); b.vy *= 22 / (sp || 1); }
          b.x += b.vx * dt; b.y += b.vy * dt;
        }
      },
      draw: function (ctx, w, h, time) {
        ctx.lineCap = "round";
        for (var q = 0; q < NB; q++) {
          ctx.strokeStyle = bcol[q]; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.5; ctx.beginPath();
          for (var i = 0; i < f.length; i++) {
            var b = f[i], bk = Math.min(NB - 1, Math.max(0, (b.x / W * NB) | 0));
            if (bk !== q) continue;
            var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, wig = Math.sin(time * 14 + b.ph) * 0.6;
            ctx.moveTo(b.x + ux * b.l * 0.5, b.y + uy * b.l * 0.5);
            ctx.lineTo(b.x - ux * b.l * 0.5 - uy * wig, b.y - uy * b.l * 0.5 + ux * wig);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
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
        var D2 = D * D, FD = D * 1.7;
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
        ctx.strokeStyle = theme.accent; ctx.lineWidth = 1.4;
        for (i = 0; i < fl.length; i++) { ctx.globalAlpha = 0.65 * fl[i].f; ctx.beginPath(); ctx.moveTo(ptr.x, ptr.y); ctx.lineTo(fl[i].a.x, fl[i].a.y); ctx.stroke(); }
        ctx.globalAlpha = 0.95;
        for (var b = 0; b < NB; b++) {
          ctx.fillStyle = bcol[b]; ctx.beginPath();
          for (i = 0; i < nodes.length; i++) { var p = nodes[i]; if (p.b !== b || p.a < 0.1) continue; var r = p.r * p.a; ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, 6.283); }
          ctx.fill();
        }
        if (ptr.x > -1000) { ctx.globalAlpha = 0.9; ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.arc(ptr.x, ptr.y, 4, 0, 6.283); ctx.fill(); ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(ptr.x, ptr.y, 12, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    };
  }

  function mount(stage, factory) {
    var cv = stage.querySelector("canvas"), ctx = cv.getContext("2d"), v = factory();
    var dprCap = TOUCH ? 1.5 : 2, slow = 0, ema = 0.016;
    var W = 0, H = 0, running = false, visible = false, last = 0, time = 0, ptr = { x: -9999, y: -9999 };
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
    function setPtr(cx, cy) { var r = stage.getBoundingClientRect(); ptr.x = cx - r.left; ptr.y = cy - r.top; }
    var area = stage.parentElement;
    area.addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; setPtr(e.clientX, e.clientY); });
    area.addEventListener("pointerleave", function (e) { if (e.pointerType === "touch") return; ptr.x = ptr.y = -9999; });
    function onTouch(e) { var t = e.touches[0]; if (t) setPtr(t.clientX, t.clientY); }
    area.addEventListener("touchstart", onTouch, { passive: true });
    area.addEventListener("touchmove", onTouch, { passive: true });
    function endTouch() { ptr.x = ptr.y = -9999; }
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
