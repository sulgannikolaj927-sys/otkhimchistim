(function () {
  'use strict';
  var root = document.getElementById('konstruktor');
  if (!root) return;
  var names = {"sofa-straight": "Диван прямой", "sofa-book": "Диван-книжка / еврокнижка", "sofa-corner": "Диван угловой", "sofa-bed": "Диван-кровать", "sofa-module": "Диван модульный", "arm-regular": "Кресло обычное", "arm-rocking": "Кресло-качалка", "arm-bag": "Кресло-мешок", "arm-office": "Кресло офисное", "chair-noarms": "Стул без подлокотников", "chair-arms": "Стул с подлокотниками", "chair-bar": "Стул барный", "mat-single": "Матрас односпальный", "mat-double": "Матрас двуспальный", "mat-child": "Матрас детский", "rug-door": "Коврик у двери", "rug-child": "Ковёр детский", "rug-room": "Ковёр в комнату", "rug-palas": "Палас", "other-puf": "Пуф", "other-head": "Изголовье кровати", "other-kitchen": "Кухонный уголок"};
  var fabrics = ["Не знаю", "Велюр / микровелюр", "Рогожка", "Микрофибра", "Шенилл", "Флок", "Жаккард", "Экокожа", "Натуральная кожа", "Букле", "Вельвет / кордрой (рубчик)", "Гобелен", "Искусственная замша (экозамша, алькантара)", "Натуральная замша", "Лён", "Хлопок", "Шёлк и атлас", "Мебельный бархат", "Твид", "Антикоготь", "Термопринт / принт", "Кожзам на тканевой основе", "Искусственный мех / тедди", "Смесовые ткани (полиэстер + хлопок)", "Клетка / шотландка", "Мебельный трикотаж", "Натуральный нубук"];
  var stains = ["Ничего особенного", "Сок", "Вино", "Кофе / чай", "Животное (моча)", "Кровь", "Жир / еда", "Ручка / маркер", "Слайм", "Запах", "Общая грязь", "Другое"];
  var state = {};
  var selected = document.getElementById('kb-selected');
  var details = document.getElementById('kb-details');
  var summary = document.getElementById('kb-summary');
  var send = document.getElementById('kb-send');
  var toast = document.getElementById('kb-toast');
  var manual = document.getElementById('kb-manual');
  var manualText = document.getElementById('kb-manual-text');
  var timer;
  var MAX = 30;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function checkbox(id) { return root.querySelector('[data-kb-item="' + id + '"]'); }
  function unit() { return {fabric:'Не знаю', stain:'Ничего особенного', note:''}; }
  function active() { return Object.keys(names).filter(function (id) { return state[id] && state[id].on; }); }

  function buildText() {
    var ids = active();
    if (!ids.length) return '';
    var lines = ['Здравствуйте! Хочу заказать химчистку:', ''];
    var count = 0;
    ids.forEach(function (id) {
      var st = state[id];
      lines.push(names[id] + ' — ' + st.count + ' шт.');
      for (var i = 0; i < st.count; i++) {
        var u = st.units[i];
        count++;
        lines.push('  ' + names[id] + ' №' + (i + 1));
        lines.push('    Ткань: ' + u.fabric);
        lines.push('    Что случилось: ' + u.stain);
        var note = u.note.trim();
        if (note) lines.push('    Комментарий: ' + note);
      }
      lines.push('');
    });
    lines.push('Всего предметов: ' + count + '.');
    return lines.join('\n');
  }

  function updateSummary() {
    var text = buildText();
    summary.textContent = text || 'Пока ничего не выбрано. Отметьте предметы выше.';
    send.setAttribute('aria-disabled', text ? 'false' : 'true');
    manual.hidden = true;
  }

  function field(id, i, key, labelText, options) {
    var wrap = el('div', 'kb-field');
    var fid = 'kb-' + id + '-' + i + '-' + key;
    var label = el('label', '', labelText);
    label.htmlFor = fid;
    var input;
    if (options) {
      input = el('select');
      options.forEach(function (v) {
        var o = el('option', '', v);
        o.value = v;
        input.appendChild(o);
      });
    } else {
      input = el('input');
      input.type = 'text';
      input.maxLength = 120;
      input.placeholder = 'Например, пятно на подлокотнике';
      input.autocomplete = 'off';
    }
    input.id = fid;
    input.value = state[id].units[i][key];
    input.addEventListener(options ? 'change' : 'input', function () {
      state[id].units[i][key] = input.value;
      updateSummary();
    });
    wrap.appendChild(label);
    wrap.appendChild(input);
    return wrap;
  }

  function render(focus) {
    selected.replaceChildren();
    var ids = active();
    details.hidden = !ids.length;
    ids.forEach(function (id) {
      var st = state[id];
      var card = el('div', 'kb-card');
      card.dataset.kbCard = id;
      var top = el('div', 'kb-card-top');
      top.appendChild(el('h4', '', names[id]));
      var stepper = el('div', 'kb-stepper');
      stepper.setAttribute('role', 'group');
      stepper.setAttribute('aria-label', names[id] + ': количество');
      var minus = el('button', '', '−');
      minus.type = 'button';
      minus.dataset.action = 'minus';
      minus.setAttribute('aria-label', st.count === 1 ? 'Убрать: ' + names[id] : 'Уменьшить количество: ' + names[id]);
      var value = el('span', 'kb-count', String(st.count));
      value.setAttribute('aria-live', 'polite');
      var plus = el('button', '', '+');
      plus.type = 'button';
      plus.dataset.action = 'plus';
      plus.setAttribute('aria-label', 'Увеличить количество: ' + names[id]);
      plus.disabled = st.count >= MAX;
      minus.addEventListener('click', function () {
        if (st.count > 1) {
          st.count--;
          render({id:id, action:'minus'});
        } else {
          st.on = false;
          checkbox(id).checked = false;
          render();
          checkbox(id).focus({preventScroll:true});
        }
      });
      plus.addEventListener('click', function () {
        if (st.count >= MAX) return;
        st.count++;
        if (!st.units[st.count - 1]) st.units[st.count - 1] = unit();
        render({id:id, action:'plus'});
      });
      stepper.appendChild(minus);
      stepper.appendChild(value);
      stepper.appendChild(plus);
      top.appendChild(stepper);
      card.appendChild(top);
      var units = el('div', 'kb-units');
      for (var i = 0; i < st.count; i++) {
        var u = el('fieldset', 'kb-unit');
        u.appendChild(el('legend', '', names[id] + ' №' + (i + 1)));
        var fields = el('div', 'kb-fields');
        fields.appendChild(field(id, i, 'fabric', 'Ткань', fabrics));
        fields.appendChild(field(id, i, 'stain', 'Что случилось', stains));
        fields.appendChild(field(id, i, 'note', 'Комментарий (необязательно)', null));
        u.appendChild(fields);
        units.appendChild(u);
      }
      card.appendChild(units);
      selected.appendChild(card);
    });
    updateSummary();
    if (focus) {
      var b = root.querySelector('[data-kb-card="' + focus.id + '"] [data-action="' + focus.action + '"]');
      if (b && !b.disabled) b.focus({preventScroll:true});
    }
  }

  root.querySelectorAll('[data-kb-item]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      var id = cb.dataset.kbItem;
      if (!state[id]) state[id] = {on:false, count:1, units:[unit()]};
      state[id].on = cb.checked;
      render();
    });
  });

  function showToast(message) {
    clearTimeout(timer);
    toast.textContent = message;
    toast.hidden = false;
    timer = setTimeout(function () { toast.hidden = true; }, 4500);
  }

  function fallbackCopy(text) {
    var t = el('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.top = '0';
    t.style.left = '0';
    t.style.width = '1px';
    t.style.height = '1px';
    t.style.minHeight = '0';
    t.style.opacity = '0';
    document.body.appendChild(t);
    var ok = false;
    try {
      t.focus({preventScroll:true});
      t.select();
      t.setSelectionRange(0, t.value.length);
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    t.remove();
    try { send.focus({preventScroll:true}); } catch (_) {}
    return ok;
  }

  send.addEventListener('click', function (event) {
    var text = buildText();
    if (!text) {
      event.preventDefault();
      showToast('Сначала выберите, что нужно почистить');
      return;
    }
    function done(ok) {
      if (ok) {
        showToast('Текст скопирован — вставьте в чат');
      } else {
        manual.hidden = false;
        manualText.value = text;
        showToast('Не удалось скопировать. Скопируйте текст заявки вручную.');
      }
    }
    // Copy synchronously during the click when the modern API is unavailable.
    if (!navigator.clipboard || !window.isSecureContext || !navigator.clipboard.writeText) {
      done(fallbackCopy(text));
      return;
    }
    var promise;
    try {
      promise = navigator.clipboard.writeText(text);
    } catch (_) {
      done(fallbackCopy(text));
      return;
    }
    promise.then(function () { done(true); }, function () { done(fallbackCopy(text)); });
  });

  render();
})();
