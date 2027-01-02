/* ОТХИМЧИСТИМ — приём заявок и аналитика.
 * Настройка: /500k/lead-capture.md и /500k/analytics.md
 */
window.OTKHIM_CONFIG = Object.assign({
  enableOnlineSubmit: false,
  leadEndpoint: '/.netlify/functions/lead',
  metrikaId: 0
}, window.OTKHIM_CONFIG || {});

document.documentElement.classList.add('js');

(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const config = window.OTKHIM_CONFIG;
  const cookieKey = 'otkhim_cookie_ok';
  const utmKey = 'otkhim_utm';
  const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  let accepted = false;
  let utm = {};

  try {
    accepted = localStorage.getItem(cookieKey) === '1';
  } catch (_) {}

  function captureUtm() {
    if (!accepted) return;

    const params = new URLSearchParams(location.search);
    const current = {};

    for (const key of utmKeys) {
      const value = params.get(key);
      if (value) current[key] = value.slice(0, 120);
    }

    if (Object.keys(current).length) {
      utm = current;
      try {
        sessionStorage.setItem(utmKey, JSON.stringify(utm));
      } catch (_) {}
      return;
    }

    try {
      const saved = JSON.parse(sessionStorage.getItem(utmKey) || '{}');
      for (const key of utmKeys) {
        if (typeof saved?.[key] === 'string') {
          utm[key] = saved[key].slice(0, 120);
        }
      }
    } catch (_) {}
  }

  function trackGoal(name, params = {}) {
    const id = Number(config.metrikaId);
    if (!accepted || !name || !Number.isInteger(id) || id <= 0) return;
    if (typeof window.ym !== 'function') return;

    try {
      window.ym(id, 'reachGoal', name, params);
    } catch (_) {}
  }

  function initCookies() {
    const bar = $('.cookie-bar, [data-cookie-bar]');

    if (accepted) captureUtm();
    if (!bar) return;

    bar.hidden = accepted;
    if (accepted) return;

    if (!bar.hasAttribute('role')) bar.setAttribute('role', 'region');
    if (!bar.hasAttribute('aria-label') && !bar.hasAttribute('aria-labelledby')) {
      bar.setAttribute('aria-label', 'Использование файлов cookie');
    }

    $('[data-cookie-ok]', bar)?.addEventListener('click', event => {
      event.preventDefault();
      accepted = true;
      bar.hidden = true;

      try {
        localStorage.setItem(cookieKey, '1');
      } catch (_) {}

      captureUtm();
    }, { once: true });
  }

  function initMenu() {
    const button = $('.burger, .menu-btn');
    const nav = $('.nav, #nav');
    if (!button || !nav) return;

    if (!nav.id) nav.id = 'site-navigation';
    button.setAttribute('aria-controls', nav.id);

    if (button.tagName === 'BUTTON') button.type = 'button';

    let opened = false;

    function setOpen(value, restoreFocus = false) {
      opened = value;
      button.setAttribute('aria-expanded', String(value));
      button.classList.toggle('is-active', value);
      nav.classList.toggle('open', value);
      nav.classList.toggle('is-open', value);

      if (restoreFocus) button.focus({ preventScroll: true });
    }

    setOpen(false);

    button.addEventListener('click', event => {
      event.preventDefault();
      setOpen(!opened, opened);
    });

    document.addEventListener('click', event => {
      if (!opened || !(event.target instanceof Element)) return;
      const target = event.target;

      if (button.contains(target)) return;
      if (!nav.contains(target) || target.closest('a[href]')) {
        setOpen(false, true);
      }
    });

    document.addEventListener('keydown', event => {
      if (!opened || event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false, true);
    });
  }

  function initReveal() {
    const elements = $$('.reveal');
    if (!elements.length) return;

    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const reveal = element => element.classList.add('is-in', 'in');

    if (motion?.matches || typeof window.IntersectionObserver !== 'function') {
      elements.forEach(reveal);
      return;
    }

    // Первое уведомление IO включает уже видимые элементы без чтения layout.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        reveal(entry.target);
      }
    }, { threshold: 0, rootMargin: '0px 0px 64px 0px' });

    elements.forEach(element => observer.observe(element));

    motion?.addEventListener?.('change', event => {
      if (!event.matches) return;
      observer.disconnect();
      elements.forEach(reveal);
    });
  }

  function initSlider(box) {
    const range = $('.ba-range', box);
    if (!range) return;

    let frame = 0;
    let tracked = false;

    if (!range.hasAttribute('aria-label') && !range.hasAttribute('aria-labelledby')
      && !range.labels?.length) {
      range.setAttribute('aria-label', 'Сравнение до и после чистки');
    }

    function render() {
      frame = 0;

      const min = Number(range.min || 0);
      const max = Number(range.max || 100);
      const value = Number(range.value);
      const ratio = max > min ? (value - min) / (max - min) : 0.5;
      const pos = Math.min(100, Math.max(0, ratio * 100));
      const before = Math.round(pos);

      box.style.setProperty('--pos', `${pos.toFixed(2)}%`);
      range.setAttribute('aria-valuetext', `До ${before}%, после ${100 - before}%`);
    }

    render();

    range.addEventListener('input', () => {
      if (!frame) frame = requestAnimationFrame(render);
      if (!tracked) {
        tracked = true;
        trackGoal('ba_interact');
      }
    }, { passive: true });
  }

  function initForm(form, index) {
    const panes = $$('.quiz-pane, [data-step-pane]', form);
    const buttons = $$('.quiz-step-btn, [data-step-btn]', form);
    const summary = $('[data-quiz-summary]', form);
    const file = $('.file-input, input[type="file"]', form);
    const fileName = $('.file-name', form);
    const phone = $('[name="phone"]', form);
    const consent = $('input[type="checkbox"][name="consent"]', form);
    const photoUrl = $('[name="photo_url"]', form);
    const submit = $('[type="submit"]', form);
    const note = $('[data-form-note]', form) || document.createElement('div');

    let step = 1;
    let busy = false;

    if (!note.isConnected || note.closest('.quiz-pane, [data-step-pane]')) {
      form.append(note);
    }

    note.setAttribute('data-form-note', '');
    note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    note.setAttribute('aria-atomic', 'true');
    note.hidden = true;

    // Проверяем и скрытые шаги до вызова нативной валидации.
    form.noValidate = true;

    if (consent) {
      consent.defaultChecked = false;
      consent.checked = false;
      consent.required = true;
    }

    const value = name => $(`[name="${name}"]`, form)?.value.trim() || '';
    const selected = name => $$(`input[name="${name}"]:checked`, form)
      .map(input => input.value);

    function message(text = '') {
      note.textContent = text;
      note.hidden = !text;
    }

    function fallback(text) {
      message(text);

      const link = (href, label, goal) => {
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.textContent = label;
        anchor.dataset.goal = goal;
        anchor.rel = 'noopener';
        return anchor;
      };

      note.append(
        ' Позвоните: ',
        link('tel:+79115168257', '+7 911 516-82-57', 'call_click'),
        ' или напишите в ',
        link('https://vk.ru/otximchist', 'ВКонтакте', 'vk_click'),
        '.'
      );
    }

    function updateSummary() {
      const filename = file?.files?.[0]?.name || '';
      if (fileName) fileName.textContent = filename || 'Фото не выбрано';
      if (!summary) return;

      const what = selected('what');
      const why = selected('why');
      const parts = [];

      if (what.length) parts.push(`Что чистим: ${what.join(', ')}`);
      if (why.length) parts.push(`Задача: ${why.join(', ')}`);
      if (filename) parts.push(`Фото: ${filename}`);
      if (photoUrl?.value.trim()) parts.push('Ссылка на фото приложена');

      const label = document.createElement('strong');
      label.textContent = 'Вы выбрали:';
      summary.textContent = '';
      summary.append(label, ' ', parts.join(' · ') || 'Опишите задачу ниже или позвоните нам.');
    }

    function showStep(target, focus = false) {
      if (!panes.length) return;
      step = Math.max(1, Math.min(panes.length, target));

      panes.forEach((pane, i) => {
        pane.hidden = i + 1 !== step;
        pane.classList.toggle('is-active', !pane.hidden);
      });

      buttons.forEach((button, i) => {
        const number = Number(button.dataset.stepBtn) || i + 1;
        const active = number === step;

        button.classList.toggle('is-active', active);
        button.classList.toggle('is-done', number < step);

        if (active) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });

      updateSummary();

      if (focus) {
        const pane = panes[step - 1];
        const heading = $('h2, h3, h4, legend, [data-step-title]', pane) || pane;
        heading.tabIndex = -1;
        heading.focus();
      }
    }

    function invalid(text, field) {
      const paneIndex = panes.findIndex(pane => field && pane.contains(field));
      if (paneIndex >= 0 && paneIndex + 1 !== step) showStep(paneIndex + 1);

      message(text);
      field?.focus();
      return false;
    }

    function validateSelection() {
      const first = $('input[name="what"]', form);
      if (first && !selected('what').length) {
        return invalid('Выберите, что нужно почистить.', first);
      }
      return true;
    }

    panes.forEach((pane, i) => {
      if (!pane.id) pane.id = `quiz-${index + 1}-step-${i + 1}`;
    });

    buttons.forEach((button, i) => {
      const number = Number(button.dataset.stepBtn) || i + 1;
      const pane = panes[number - 1];
      if (pane) button.setAttribute('aria-controls', pane.id);
    });

    const controls = '.quiz-step-btn, [data-step-btn], [data-step-next], '
      + '[data-step-prev], [data-next-step], [data-prev-step]';

    $$(controls, form).forEach(control => {
      if (control.tagName === 'BUTTON') control.type = 'button';
    });

    if (panes.length) showStep(1);
    else updateSummary();

    form.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest(controls);
      if (!control || !form.contains(control)) return;

      event.preventDefault();
      if (busy || !panes.length) return;

      const data = control.dataset;
      let target;

      if (control.matches('[data-step-next], [data-next-step]')) {
        target = Number(data.stepNext || data.nextStep) || step + 1;
      } else if (control.matches('[data-step-prev], [data-prev-step]')) {
        target = Number(data.stepPrev || data.prevStep) || step - 1;
      } else {
        target = Number(data.stepBtn) || buttons.indexOf(control) + 1;
      }

      if (!Number.isInteger(target) || target < 1 || target > panes.length) return;
      if (target === step || (target > step && !validateSelection())) return;

      message();
      showStep(target, true);
      trackGoal(`quiz_step_${target}`);
    });

    form.addEventListener('change', event => {
      if (event.target === file && file.files?.length) trackGoal('photo_attach');
      updateSummary();
    });

    photoUrl?.addEventListener('input', updateSummary);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || !validateSelection()) return;

      if (panes.length && step < panes.length) {
        message();
        showStep(step + 1, true);
        trackGoal(`quiz_step_${step}`);
        return;
      }

      if (!phone?.value.trim()) {
        invalid('Укажите телефон для связи.', phone);
        return;
      }

      if (phone.value.replace(/\D/g, '').length < 11) {
        invalid('Введите номер полностью: +7 (___) ___-__-__.', phone);
        return;
      }

      if (!consent || consent.disabled || !consent.checked) {
        invalid('Необходимо согласие на обработку персональных данных (152-ФЗ).', consent);
        return;
      }

      const badField = Array.from(form.elements)
        .find(field => field.willValidate && !field.validity.valid);

      if (badField) {
        invalid(badField.validationMessage, badField);
        return;
      }

      if (value('website')) return;

      const service = selected('what');
      const goalParams = { service: service.join(', ') };

      if (!config.enableOnlineSubmit || !config.leadEndpoint) {
        trackGoal('form_submit_fallback', goalParams);
        fallback('Онлайн-отправка пока недоступна. Заявка не отправлена.');
        return;
      }

      const payload = {
        phone: phone.value.trim(),
        name: value('name'),
        service,
        issues: selected('why'),
        notes: value('item'),
        photoUrl: value('photo_url'),
        photoName: file?.files?.[0]?.name || '',
        consent: consent.checked,
        website: '',
        page: location.pathname,
        utm
      };

      busy = true;
      if (submit) submit.disabled = true;
      form.setAttribute('aria-busy', 'true');
      message('Отправляем заявку…');

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);

      try {
        const response = await fetch(config.leadEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        if (!response.ok || (await response.json())?.ok !== true) {
          fallback('Сервер не подтвердил отправку заявки.');
          return;
        }

        trackGoal('form_submit', goalParams);
        form.reset();
        consent.checked = false;
        if (panes.length) showStep(1);
        else updateSummary();

        message('Заявка отправлена. Свяжемся с вами в рабочее время (ежедневно с 08:00).');
      } catch (_) {
        fallback('Не удалось подтвердить отправку заявки.');
      } finally {
        clearTimeout(timer);
        busy = false;
        form.removeAttribute('aria-busy');
        if (submit) submit.disabled = false;
      }
    });
  }

  function init() {
    initReveal();
    initMenu();
    initCookies();

    $$('[data-lead-form]').forEach(initForm);
    $$('.ba-box, [data-ba]').forEach(initSlider);

    document.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;
      const goal = event.target.closest('[data-goal]')?.dataset.goal;

      if (goal && goal !== 'form_submit') {
        trackGoal(goal, { page: location.pathname });
      }
    }, { capture: true, passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

(() => {
  const bar = document.querySelector('.cookie-bar, [data-cookie-bar]');
  if (!bar) return;
  const sync = () => {
    let accepted = false;
    try { accepted = localStorage.getItem('otkhim_cookie_ok') === '1'; } catch (_) {}
    bar.hidden = accepted || window.scrollY < 200;
  };
  sync();
  window.addEventListener('scroll', sync, { passive: true });
  bar.querySelector('[data-cookie-ok]')?.addEventListener('click', () => { bar.hidden = true; });
})();

(() => {
  const mobile = window.matchMedia('(max-width: 768px)');
  const disclosures = Array.from(document.querySelectorAll('[data-mobile-more]'));
  const sync = () => disclosures.forEach(d => { d.open = !mobile.matches; });
  sync();
  if (mobile.addEventListener) mobile.addEventListener('change', sync);
  else mobile.addListener(sync);

  // Keeps desktop disclosures expanded if a link targets content inside them.
  const openTarget = () => {
    if (!location.hash || mobile.matches) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (target) {
      const parent = target.closest('[data-mobile-more]');
      if (parent) parent.open = true;
    }
  };
  window.addEventListener('hashchange', openTarget);

  const box = document.querySelector('[data-fabric-message]');
  if (!box) return;
  const text = box.querySelector('[data-fabric-text]');
  const status = box.querySelector('[data-copy-status]');
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('[data-fabric]');
    if (!link) return;
    box.hidden = false;
    text.value = 'Здравствуйте! Хочу получить оценку чистки по фото. Ткань: ' + link.dataset.fabric + '.';
    status.textContent = '';
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  });
  box.querySelector('[data-copy-message]')?.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('clipboard');
      await navigator.clipboard.writeText(text.value);
      status.textContent = 'Сообщение скопировано.';
    } catch (_) {
      text.focus();
      text.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) {}
      status.textContent = copied ? 'Сообщение скопировано.' : 'Текст выделен. Скопируйте его вручную.';
    }
  });
})();

(() => {
  document.querySelectorAll('[data-mobile-toggle]').forEach(button => {
    const grid = button.parentElement;
    grid.classList.add('mobile-toggle-ready');
    button.addEventListener('click', () => {
      const expanded = grid.classList.toggle('mobile-expanded');
      button.setAttribute('aria-expanded', String(expanded));
    });
  });
})();

(() => {
  const grid = document.getElementById('fabric-grid');
  const button = document.querySelector('.fabric-toggle[aria-controls="fabric-grid"]');
  if (!grid || !button) return;
  grid.classList.add('fabric-collapsible');
  button.parentElement.hidden = false;
  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    grid.classList.toggle('fabrics-expanded', expanded);
    button.textContent = expanded ? 'Свернуть список тканей' : 'Показать все ткани';
    if (expanded) {
      document.getElementById('first-extra-fabric')?.focus();
    } else {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  });
})();

/* Галереи тканей JS */

(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sliders = Array.from(document.querySelectorAll('[data-fabric-slider]'));
  const loaders = new Map();

  function load(img) {
    if (!img || !img.hasAttribute('data-src')) return;
    const srcset = img.getAttribute('data-srcset');
    const src = img.getAttribute('data-src');
    if (srcset) img.setAttribute('srcset', srcset);
    img.setAttribute('src', src);
    img.removeAttribute('data-src');
    img.removeAttribute('data-srcset');
  }

  sliders.forEach(slider => {
    const track = slider.querySelector('.fabric-track');
    const slides = Array.from(track.children);
    const prev = slider.querySelector('[data-fabric-prev]');
    const next = slider.querySelector('[data-fabric-next]');
    const dots = Array.from(slider.querySelectorAll('[data-fabric-dot]'));
    const status = slider.querySelector('[data-fabric-status]');
    let current = 0;
    let active = false;
    let timer = 0;

    function ensure() {
      load(slides[current]?.querySelector('img'));
      load(slides[current + 1]?.querySelector('img'));
    }
    function activate() { active = true; ensure(); }
    loaders.set(slider, activate);

    function update(announce = false) {
      const width = track.clientWidth;
      if (!width) return;
      const index = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / width)));
      const changed = index !== current;
      current = index;
      if (prev) prev.disabled = current === 0;
      if (next) next.disabled = current === slides.length - 1;
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === current)));
      slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== current)));
      if (active) ensure();
      if (announce && changed) status.textContent = 'Кадр ' + (current + 1) + ' из ' + slides.length;
    }

    function go(index) {
      index = Math.max(0, Math.min(slides.length - 1, index));
      active = true;
      // Load the destination and its successor before scrolling.
      load(slides[index]?.querySelector('img'));
      load(slides[index + 1]?.querySelector('img'));
      track.scrollTo({ left: index * track.clientWidth, behavior: reduced.matches ? 'instant' : 'smooth' });
    }

    prev?.addEventListener('click', () => go(current - 1));
    next?.addEventListener('click', () => go(current + 1));
    dots.forEach((dot, i) => dot.addEventListener('click', () => go(i)));
    track.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        go(current + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        go(event.key === 'Home' ? 0 : slides.length - 1);
      }
    });
    track.addEventListener('pointerdown', activate, { passive: true });
    track.addEventListener('touchstart', activate, { passive: true });
    track.addEventListener('scroll', () => {
      active = true;
      clearTimeout(timer);
      timer = setTimeout(() => update(true), 80);
      const width = track.clientWidth;
      if (width) {
        const index = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / width)));
        load(slides[index]?.querySelector('img'));
        load(slides[index + 1]?.querySelector('img'));
      }
    }, { passive: true });
    slider.addEventListener('focusin', activate);
    slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== 0)));

    let lastWidth = 0;
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        const width = track.clientWidth;
        if (width && width !== lastWidth) {
          lastWidth = width;
          track.scrollLeft = current * width;
        }
      }).observe(track);
    }
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          loaders.get(entry.target)?.();
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px' });
    sliders.forEach(slider => observer.observe(slider));
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    if (!event.target.closest('[data-fabric-unknown]')) return;
    const box = document.querySelector('[data-fabric-message]');
    if (!box) return;
    box.hidden = false;
    box.querySelector('[data-fabric-text]').value = 'Здравствуйте! Не знаю, какая у меня ткань. Хочу прислать фото для оценки чистки.';
    box.querySelector('[data-copy-status]').textContent = '';
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  });
})();

/* Каталоги и лайфхаки JS */

(() => {
  document.querySelectorAll('[data-catalog-toggle]').forEach(button => {
    const grid = document.getElementById(button.getAttribute('aria-controls'));
    if (!grid) return;
    grid.classList.add('fabric-collapsible');
    button.parentElement.hidden = false;
    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(expanded));
      grid.classList.toggle('fabrics-expanded', expanded);
      button.textContent = expanded ? button.dataset.close : button.dataset.open;
      if (expanded) grid.querySelector('[data-first-extra]')?.focus();
      else {
        button.focus({ preventScroll: true });
        button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });
  });

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('[data-message]');
    if (!link) return;
    const box = document.querySelector('[data-fabric-message]');
    if (!box) return;
    box.hidden = false;
    box.querySelector('[data-fabric-text]').value = link.dataset.message;
    box.querySelector('[data-copy-status]').textContent = '';
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  });

  const games = Array.from(document.querySelectorAll('[data-lifehack]'));
  if (games.length) {
    const script = document.querySelector('script[src$="site.min.js"]');
    let loaded = false;
    const loadGames = () => {
      if (loaded) return;
      loaded = true;
      const el = document.createElement('script');
      el.src = script ? script.getAttribute('src').replace(/site\.min\.js$/, 'game.min.js') : '../js/game.min.js';
      el.defer = true;
      document.body.appendChild(el);
    };
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
          observer.disconnect();
          loadGames();
        }
      }, { rootMargin: '200px 0px' });
      games.forEach(g => observer.observe(g));
    } else loadGames();
  }
})();
