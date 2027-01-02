(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = src;
    });
  }

  function setup(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = '1';
    var stage = root.querySelector('.game-stage');
    var canvas = root.querySelector('.game-canvas');
    var foam = root.querySelector('.game-foam');
    var after = root.querySelector('.game-after');
    var cursor = root.querySelector('.game-cursor');
    var doneBox = root.querySelector('.game-done');
    var label = root.querySelector('[data-game-label]');
    var fill = root.querySelector('[data-game-fill]');
    var bar = root.querySelector('.game-bar');
    var resetBtn = root.querySelector('[data-game-reset]');
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var lifehack = root.hasAttribute('data-lifehack');
    var keyboardPoint = null;
    var fctx = foam.getContext('2d');
    var beforeImg = null;
    var bubbles = [];
    var drawing = false;
    var finished = false;
    var dissolving = false;
    var last = null;
    var progress = 0;
    var dpr = 1;
    var cssW = 0, cssH = 0;

    function sizeCanvas() {
      var r = stage.getBoundingClientRect();
      cssW = Math.max(1, Math.round(r.width));
      cssH = Math.max(1, Math.round(r.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      [canvas, foam].forEach(function (c) {
        c.width = Math.round(cssW * dpr);
        c.height = Math.round(cssH * dpr);
        c.style.width = cssW + 'px';
        c.style.height = cssH + 'px';
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function paintBefore() {
      if (!beforeImg) return;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.drawImage(beforeImg, 0, 0, cssW, cssH);
    }

    function setProgress(n) {
      progress = Math.max(0, Math.min(100, n));
      var shown = Math.round(progress);
      label.textContent = (lifehack ? 'Пройдено ' : 'Чисто на ') + shown + '%';
      fill.style.width = shown + '%';
      bar.setAttribute('aria-valuenow', String(shown));
    }

    function measure() {
      var w = canvas.width, h = canvas.height;
      if (!w || !h) return 0;
      var data = ctx.getImageData(0, 0, w, h).data;
      var step = Math.max(4, Math.round(Math.min(w, h) / 48)) * 4;
      var total = 0, clean = 0;
      for (var y = 0; y < h; y += step / 4) {
        for (var x = 0; x < w; x += step / 4) {
          var a = data[(y * w + x) * 4 + 3];
          total++;
          if (a < 40) clean++;
        }
      }
      return total ? clean / total * 100 : 0;
    }

    function brush(x, y) {
      var radius = Math.max(22, Math.min(cssW, cssH) * 0.09);
      var g = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      if (!reduce && !lifehack) spawnBubbles(x, y, radius);
    }

    function stroke(x, y) {
      if (!last) { brush(x, y); last = { x: x, y: y }; return; }
      var dx = x - last.x, dy = y - last.y;
      var dist = Math.hypot(dx, dy);
      var step = Math.max(8, Math.min(cssW, cssH) * 0.035);
      var n = Math.max(1, Math.ceil(dist / step));
      for (var i = 1; i <= n; i++) brush(last.x + dx * i / n, last.y + dy * i / n);
      last = { x: x, y: y };
    }

    function spawnBubbles(x, y, radius) {
      for (var i = 0; i < 3; i++) {
        bubbles.push({
          x: x + (Math.random() - 0.5) * radius,
          y: y + (Math.random() - 0.5) * radius * 0.6,
          r: 3 + Math.random() * 7,
          vy: -0.3 - Math.random() * 0.6,
          vx: (Math.random() - 0.5) * 0.4,
          life: 1
        });
      }
      if (bubbles.length > 80) bubbles.splice(0, bubbles.length - 80);
      if (!foam.dataset.run) {
        foam.dataset.run = '1';
        requestAnimationFrame(tickFoam);
      }
    }

    function tickFoam() {
      fctx.clearRect(0, 0, cssW, cssH);
      bubbles = bubbles.filter(function (b) { return b.life > 0; });
      bubbles.forEach(function (b) {
        b.x += b.vx; b.y += b.vy; b.life -= 0.025;
        fctx.beginPath();
        fctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        fctx.fillStyle = 'rgba(255,255,255,' + (0.28 * b.life) + ')';
        fctx.fill();
        fctx.lineWidth = 1.2;
        fctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * b.life) + ')';
        fctx.stroke();
      });
      if (bubbles.length) requestAnimationFrame(tickFoam);
      else foam.dataset.run = '';
    }

    function point(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function moveCursor(e) {
      var p = point(e);
      cursor.hidden = false;
      var cw = cursor.offsetWidth || 46;
      var ch = cursor.offsetHeight || 50;
      var x = Math.max(2, Math.min(cssW - cw - 2, p.x - cw / 2));
      var y = Math.max(2, Math.min(cssH - ch - 2, p.y - ch - 6));
      cursor.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }

    function finish() {
      if (finished || dissolving) return;
      dissolving = true;
      doneBox.hidden = false;
      root.classList.add('is-done');
      if (reduce) {
        ctx.clearRect(0, 0, cssW, cssH);
        setProgress(100);
        finished = true;
        dissolving = false;
        return;
      }
      var start = performance.now();
      function fade(now) {
        var t = Math.min(1, (now - start) / 700);
        canvas.style.opacity = String(1 - t);
        setProgress(progress + (100 - progress) * 0.2);
        if (t < 1) requestAnimationFrame(fade);
        else {
          ctx.clearRect(0, 0, cssW, cssH);
          canvas.style.opacity = '1';
          setProgress(100);
          finished = true;
          dissolving = false;
        }
      }
      requestAnimationFrame(fade);
    }

    function check() {
      if (finished || dissolving) return;
      var n = measure();
      setProgress(n);
      if (n >= 85) finish();
    }

    function reset() {
      finished = false;
      dissolving = false;
      last = null;
      bubbles = [];
      canvas.style.opacity = '1';
      doneBox.hidden = true;
      root.classList.remove('is-done');
      fctx.clearRect(0, 0, cssW, cssH);
      paintBefore();
      setProgress(0);
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (finished || dissolving || !beforeImg) return;
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      last = null;
      var p = point(e);
      moveCursor(e);
      stroke(p.x, p.y);
      check();
    });
    canvas.addEventListener('pointermove', function (e) {
      moveCursor(e);
      if (!drawing || finished || dissolving) return;
      var p = point(e);
      stroke(p.x, p.y);
      check();
    });
    function stop() { drawing = false; last = null; cursor.hidden = true; }
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', function () { cursor.hidden = true; });
    resetBtn.addEventListener('click', reset);
    if (lifehack) {
      canvas.addEventListener('keydown', function (e) {
        if (!beforeImg || finished || dissolving) return;
        if (!keyboardPoint) keyboardPoint = { x: cssW / 2, y: cssH / 2 };
        var stepX = Math.max(18, cssW * .09), stepY = Math.max(18, cssH * .09);
        var handled = true;
        if (e.key === 'ArrowLeft') keyboardPoint.x -= stepX;
        else if (e.key === 'ArrowRight') keyboardPoint.x += stepX;
        else if (e.key === 'ArrowUp') keyboardPoint.y -= stepY;
        else if (e.key === 'ArrowDown') keyboardPoint.y += stepY;
        else if (e.key === ' ' || e.key === 'Enter') { brush(keyboardPoint.x, keyboardPoint.y); check(); }
        else handled = false;
        if (!handled) return;
        e.preventDefault();
        keyboardPoint.x = Math.max(0, Math.min(cssW, keyboardPoint.x));
        keyboardPoint.y = Math.max(0, Math.min(cssH, keyboardPoint.y));
        cursor.hidden = false;
        cursor.style.transform = 'translate(' + Math.max(2, Math.min(cssW - cursor.offsetWidth - 2, keyboardPoint.x - cursor.offsetWidth / 2)) + 'px,' + Math.max(2, Math.min(cssH - cursor.offsetHeight - 2, keyboardPoint.y - cursor.offsetHeight + 4)) + 'px)';
      });
      canvas.addEventListener('focus', function () {
        if (!beforeImg) return;
        if (!keyboardPoint) keyboardPoint = { x: cssW / 2, y: cssH / 2 };
        cursor.hidden = false;
        cursor.style.transform = 'translate(' + (keyboardPoint.x - cursor.offsetWidth / 2) + 'px,' + (keyboardPoint.y - cursor.offsetHeight + 4) + 'px)';
      });
    }
    var showBtn = root.querySelector('[data-game-show]');
    if (showBtn) showBtn.addEventListener('click', function () {
      finish();
      showBtn.hidden = true;
      doneBox.focus();
    });
    if (showBtn && resetBtn) resetBtn.addEventListener('click', function () { showBtn.hidden = false; });
    window.addEventListener('resize', function () {
      if (!beforeImg) return;
      var keep = finished;
      sizeCanvas();
      if (keep) ctx.clearRect(0, 0, cssW, cssH);
      else paintBefore();
    });

    var small = window.matchMedia('(max-width: 700px)').matches;
    var beforeSrc = small ? canvas.dataset.beforeSmall : canvas.dataset.before;
    if (after.dataset.src) {
      after.srcset = after.dataset.srcset;
      after.src = after.dataset.src;
    }
    loadImage(beforeSrc).then(function (img) {
      beforeImg = img;
      sizeCanvas();
      paintBefore();
      setProgress(0);
      root.classList.add('is-ready');
    }).catch(function () {
      root.classList.add('is-error');
    });
  }

  function boot() {
    var games = document.querySelectorAll('[data-game]');
    if (!games.length) return;
    if (!('IntersectionObserver' in window)) {
      games.forEach(setup);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          setup(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '240px 0px' });
    games.forEach(function (g) { io.observe(g); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
