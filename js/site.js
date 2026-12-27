document.addEventListener('DOMContentLoaded', function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    function closeMenu() {
      nav.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); btn.focus(); }
    });
  }
  document.querySelectorAll('[data-quiz]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = form.querySelector('[data-quiz-note]');
      var whats = Array.prototype.map.call(form.querySelectorAll('input[name="what"]:checked'), function (el) { return el.value; });
      var whys = Array.prototype.map.call(form.querySelectorAll('input[name="why"]:checked'), function (el) { return el.value; });
      if (!whats.length) { note.textContent = 'Выберите, что нужно почистить.'; return; }
      note.textContent = 'Дальше оставьте телефон и фото, если оно есть.';
      var target = document.getElementById('zayavka');
      if (target) target.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth', block: 'start' });
      var item = document.querySelector('[name="item"]');
      if (item) {
        var text = whats.join(', ');
        if (whys.length) { var w = whys.join(', '); text += (text ? '. ' : '') + w.charAt(0).toUpperCase() + w.slice(1); }
        text = text.charAt(0).toUpperCase() + text.slice(1);
        var cur = item.value;
        var prev = item.dataset.quiz || '';
        if (prev && cur.indexOf(prev) !== -1) cur = cur.replace(prev, text);
        else { cur = cur.trim(); cur = cur ? cur + '. ' + text : text; }
        item.value = cur;
        item.dataset.quiz = text;
      }
    });
  });
  document.querySelectorAll('[data-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = form.querySelector('[data-form-note]');
      var consent = form.querySelector('[name="consent"]');
      var phone = form.querySelector('[name="phone"]');
      note.hidden = false;
      if (!phone.value.trim()) { note.textContent = 'Укажите телефон.'; return; }
      if (phone.value.replace(/\D/g, '').length < 11) { note.textContent = 'Введите номер полностью: +7 (___) ___-__-__'; phone.focus(); return; }
      if (!consent.checked) { note.textContent = 'Нужно согласие на обработку персональных данных.'; return; }
      note.textContent = '';
      var msg = document.createTextNode('Онлайн-заявка скоро заработает. Позвоните или напишите: ');
      var a = document.createElement('a');
      a.href = 'tel:+79115168257';
      a.textContent = '+7 911 516-82-57';
      note.appendChild(msg);
      note.appendChild(a);
      note.appendChild(document.createTextNode('.'));
    });
  });

  document.querySelectorAll('[data-ba]').forEach(function (box) {
    var range = box.querySelector('.ba-range');
    var target = Number(range.value), raf = 0, drag = false;
    function apply() {
      raf = 0;
      box.style.setProperty('--pos', target.toFixed(2) + '%');
      range.value = String(target);
      range.setAttribute('aria-valuetext', 'До ' + Math.round(target) + '%, после ' + Math.round(100 - target) + '%');
    }
    function setPos(v) {
      target = Math.max(0, Math.min(100, Number(v)));
      if (!raf) raf = requestAnimationFrame(apply);
    }
    apply();
    range.addEventListener('input', function () { setPos(range.value); });
    function fromPointer(e) {
      var r = box.getBoundingClientRect();
      setPos((e.clientX - r.left) / r.width * 100);
    }
    box.addEventListener('pointerdown', function (e) {
      drag = true; box.setPointerCapture(e.pointerId); box.classList.add('is-drag'); fromPointer(e);
    });
    box.addEventListener('pointermove', function (e) { if (drag) fromPointer(e); });
    function end() { drag = false; box.classList.remove('is-drag'); }
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('lostpointercapture', end);
  });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealTargets = [];
  document.querySelectorAll('.panel, .card, .pair, .review, .faq details, .hero-grid > div').forEach(function (el, i) {
    el.classList.add('reveal');
    el.style.setProperty('--d', ((i % 4) * 70) + 'ms');
    revealTargets.push(el);
  });

  if (reduce) {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
    return;
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  }

  var mascot = document.querySelector('.hero-logo');
  if (mascot) {
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = Math.max(-28, Math.min(28, window.scrollY * 0.06));
        mascot.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
        ticking = false;
      });
    }
    mascot.style.transition = 'transform .45s ease-out';
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function digitsOf(value) {
    var d = String(value || '').replace(/\D/g, '');
    if (d.charAt(0) === '8') d = '7' + d.slice(1);
    if (d.charAt(0) !== '7') d = '7' + d;
    return d.slice(0, 11);
  }
  function formatPhone(value) {
    var d = digitsOf(value).slice(1);
    var out = '+7';
    if (!d.length) return out;
    out += ' (' + d.slice(0, 3);
    if (d.length >= 3) out += ')';
    if (d.length > 3) out += ' ' + d.slice(3, 6);
    if (d.length > 6) out += '-' + d.slice(6, 8);
    if (d.length > 8) out += '-' + d.slice(8, 10);
    return out;
  }
  document.querySelectorAll('input[name="phone"]').forEach(function (input) {
    input.setAttribute('inputmode', 'tel');
    input.setAttribute('autocomplete', 'tel');
    input.addEventListener('input', function () {
      input.value = formatPhone(input.value);
    });
    input.addEventListener('blur', function () {
      if (digitsOf(input.value).length <= 1) input.value = '';
    });
  });
});
