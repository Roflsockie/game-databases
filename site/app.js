(function () {
  'use strict';

  var characters = Array.isArray(window.SILVER_PALACE_CHARACTERS)
    ? window.SILVER_PALACE_CHARACTERS
    : [];

  var els = {
    search: document.getElementById('search'),
    rarity: document.getElementById('filter-rarity'),
    element: document.getElementById('filter-element'),
    role: document.getElementById('filter-role'),
    count: document.getElementById('count'),
    list: document.getElementById('list'),
    browser: document.getElementById('browser'),
    detail: document.getElementById('detail')
  };

  var state = {
    query: '',
    rarity: 'all',
    element: 'all',
    role: 'all'
  };

  function stars(rarity) {
    return rarity ? rarity + '★' : '';
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  function uniqueValues(key) {
    var seen = {};
    var out = [];
    characters.forEach(function (c) {
      var v = c[key];
      if (v && !seen[v]) {
        seen[v] = true;
        out.push(v);
      }
    });
    return out;
  }

  function fillSelect(select, values) {
    values.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v;
      opt.textContent = v;
      select.appendChild(opt);
    });
  }

  function matches(c) {
    var q = state.query.trim().toLowerCase();
    if (q) {
      var found = [c.name_ru, c.name_en, c.code_name].some(function (v) {
        return typeof v === 'string' && v.toLowerCase().indexOf(q) !== -1;
      });
      if (!found) {
        return false;
      }
    }
    if (state.rarity !== 'all' && String(c.rarity) !== state.rarity) {
      return false;
    }
    if (state.element !== 'all' && c.element_ru !== state.element) {
      return false;
    }
    if (state.role !== 'all' && c.identity_ru !== state.role) {
      return false;
    }
    return true;
  }

  function renderList() {
    var found = characters.filter(matches);
    els.count.textContent = 'Найдено: ' + found.length;
    els.list.textContent = '';

    if (found.length === 0) {
      els.list.appendChild(el('p', 'empty', 'Ничего не найдено'));
      return;
    }

    found.forEach(function (c) {
      var card = el('button', 'card');
      card.type = 'button';

      var top = el('div', 'card-top');
      top.appendChild(el('span', 'card-name', c.name_ru || ''));
      top.appendChild(el('span', 'stars', stars(c.rarity)));
      card.appendChild(top);

      var meta = [c.element_ru, c.identity_ru];
      var positions = Array.isArray(c.battle_positions_en) ? c.battle_positions_en : [];
      if (positions.length > 0) {
        meta.push(positions[0]);
      }
      card.appendChild(el('div', 'card-meta', meta.filter(Boolean).join(' · ')));

      var skillCount = Array.isArray(c.skills) ? c.skills.length : 0;
      card.appendChild(el('div', 'card-skills', 'Навыков: ' + skillCount));

      card.addEventListener('click', function () {
        openDetail(c);
      });
      els.list.appendChild(card);
    });
  }

  function addFact(list, label, value) {
    list.appendChild(el('dt', null, label));
    list.appendChild(el('dd', null, value === undefined || value === null || value === '' ? '—' : value));
  }

  function openDetail(c) {
    els.detail.textContent = '';

    var back = el('button', 'back', '← Назад к списку');
    back.type = 'button';
    back.addEventListener('click', closeDetail);
    els.detail.appendChild(back);

    var head = el('div', 'detail-head');
    head.appendChild(el('h2', 'detail-name', c.name_ru || ''));
    head.appendChild(el('span', 'stars', stars(c.rarity)));
    els.detail.appendChild(head);

    var facts = el('dl', 'facts');
    addFact(facts, 'Имя (EN)', c.name_en);
    addFact(facts, 'Код', c.code_name);
    addFact(facts, 'Редкость', stars(c.rarity));
    addFact(facts, 'Элемент', c.element_ru);
    addFact(facts, 'Роль', c.identity_ru);
    var positions = Array.isArray(c.battle_positions_en) ? c.battle_positions_en : [];
    addFact(facts, 'Позиция', positions.join(', '));
    els.detail.appendChild(facts);

    var skills = Array.isArray(c.skills) ? c.skills : [];
    els.detail.appendChild(el('h3', 'skills-title', 'Навыки: ' + skills.length));

    var skillsBox = el('div', 'skills');
    skills.forEach(function (s) {
      var item = el('article', 'skill');
      item.appendChild(el('h4', 'skill-name', s.name_en || ''));
      if (s.description_en) {
        item.appendChild(el('p', 'skill-desc', s.description_en));
      }
      skillsBox.appendChild(item);
    });
    els.detail.appendChild(skillsBox);

    els.browser.hidden = true;
    els.detail.hidden = false;
    window.scrollTo(0, 0);
  }

  function closeDetail() {
    els.detail.hidden = true;
    els.browser.hidden = false;
    renderList();
  }

  function init() {
    fillSelect(els.element, uniqueValues('element_ru'));
    fillSelect(els.role, uniqueValues('identity_ru'));

    els.search.addEventListener('input', function () {
      state.query = els.search.value;
      renderList();
    });
    els.rarity.addEventListener('change', function () {
      state.rarity = els.rarity.value;
      renderList();
    });
    els.element.addEventListener('change', function () {
      state.element = els.element.value;
      renderList();
    });
    els.role.addEventListener('change', function () {
      state.role = els.role.value;
      renderList();
    });

    renderList();
  }

  init();
})();
