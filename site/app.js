(function () {
  'use strict';

  var characters = Array.isArray(window.SILVER_PALACE_CHARACTERS)
    ? window.SILVER_PALACE_CHARACTERS
    : [];

  var TEAM_KEY = 'sp-team';
  var TEAM_SIZE = 4;

  var els = {
    search: document.getElementById('search'),
    rarity: document.getElementById('filter-rarity'),
    element: document.getElementById('filter-element'),
    role: document.getElementById('filter-role'),
    count: document.getElementById('count'),
    list: document.getElementById('list'),
    browser: document.getElementById('browser'),
    detail: document.getElementById('detail'),
    teamFull: document.getElementById('team-full'),
    tabCharacters: document.getElementById('tab-characters'),
    tabTeam: document.getElementById('tab-team'),
    team: document.getElementById('team'),
    teamSelected: document.getElementById('team-selected'),
    teamMembers: document.getElementById('team-members'),
    teamStatus: document.getElementById('team-status'),
    teamSummary: document.getElementById('team-summary'),
    teamClear: document.getElementById('team-clear')
  };

  var state = {
    query: '',
    rarity: 'all',
    element: 'all',
    role: 'all'
  };

  var activeTab = 'characters';
  var currentDetail = null;
  var team = loadTeam();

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

  function findCharacter(id) {
    for (var i = 0; i < characters.length; i++) {
      if (String(characters[i].id) === String(id)) {
        return characters[i];
      }
    }
    return null;
  }

  function positions(c) {
    return Array.isArray(c.battle_positions_en) ? c.battle_positions_en : [];
  }

  function loadTeam() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(TEAM_KEY);
    } catch (e) {
      return [];
    }
    if (!raw) {
      return [];
    }
    var parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      return [];
    }
    if (!Array.isArray(parsed)) {
      return [];
    }
    var out = [];
    parsed.forEach(function (id) {
      var c = findCharacter(id);
      if (c && out.indexOf(c.id) === -1 && out.length < TEAM_SIZE) {
        out.push(c.id);
      }
    });
    return out;
  }

  function saveTeam() {
    try {
      window.localStorage.setItem(TEAM_KEY, JSON.stringify(team));
    } catch (e) {
      /* storage is blocked: the team still works for this session */
    }
  }

  function inTeam(id) {
    return team.indexOf(id) !== -1;
  }

  function teamIsFull() {
    return team.length >= TEAM_SIZE;
  }

  function addToTeam(c) {
    if (inTeam(c.id) || teamIsFull()) {
      return;
    }
    team.push(c.id);
    saveTeam();
    refreshTeamUi();
  }

  function removeFromTeam(id) {
    team = team.filter(function (x) {
      return x !== id;
    });
    saveTeam();
    refreshTeamUi();
  }

  function clearTeam() {
    team = [];
    saveTeam();
    refreshTeamUi();
  }

  function teamButton(c) {
    var inTeamNow = inTeam(c.id);
    var label = inTeamNow ? '− Из команды' : '+ В команду';
    var btn = el('button', 'team-btn' + (inTeamNow ? ' in-team' : ''), label);
    btn.type = 'button';
    btn.disabled = !inTeamNow && teamIsFull();
    btn.addEventListener('click', function () {
      if (inTeam(c.id)) {
        removeFromTeam(c.id);
      } else {
        addToTeam(c);
      }
    });
    return btn;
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
      var card = el('article', 'card');

      var open = el('button', 'card-open');
      open.type = 'button';

      var top = el('div', 'card-top');
      top.appendChild(el('span', 'card-name', c.name_ru || ''));
      top.appendChild(el('span', 'stars', stars(c.rarity)));
      open.appendChild(top);

      var meta = [c.element_ru, c.identity_ru];
      var pos = positions(c);
      if (pos.length > 0) {
        meta.push(pos[0]);
      }
      open.appendChild(el('div', 'card-meta', meta.filter(Boolean).join(' · ')));

      var skillCount = Array.isArray(c.skills) ? c.skills.length : 0;
      open.appendChild(el('div', 'card-skills', 'Навыков: ' + skillCount));

      open.addEventListener('click', function () {
        openDetail(c);
      });
      card.appendChild(open);
      card.appendChild(teamButton(c));
      els.list.appendChild(card);
    });
  }

  function addFact(list, label, value) {
    list.appendChild(el('dt', null, label));
    list.appendChild(el('dd', null, value === undefined || value === null || value === '' ? '—' : value));
  }

  function renderDetail(c, scroll) {
    els.detail.textContent = '';

    var back = el('button', 'back', '← Назад к списку');
    back.type = 'button';
    back.addEventListener('click', closeDetail);
    els.detail.appendChild(back);

    var head = el('div', 'detail-head');
    head.appendChild(el('h2', 'detail-name', c.name_ru || ''));
    head.appendChild(el('span', 'stars', stars(c.rarity)));
    els.detail.appendChild(head);

    els.detail.appendChild(teamButton(c));
    if (teamIsFull() && !inTeam(c.id)) {
      els.detail.appendChild(el('p', 'team-full', 'В команде уже 4 персонажа'));
    }

    var facts = el('dl', 'facts');
    addFact(facts, 'Имя (EN)', c.name_en);
    addFact(facts, 'Код', c.code_name);
    addFact(facts, 'Редкость', stars(c.rarity));
    addFact(facts, 'Элемент', c.element_ru);
    addFact(facts, 'Роль', c.identity_ru);
    addFact(facts, 'Позиция', positions(c).join(', '));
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

    if (scroll) {
      window.scrollTo(0, 0);
    }
  }

  function openDetail(c) {
    currentDetail = c;
    renderDetail(c, true);
    els.browser.hidden = true;
    els.detail.hidden = false;
  }

  function closeDetail() {
    currentDetail = null;
    els.detail.hidden = true;
    if (activeTab === 'characters') {
      els.browser.hidden = false;
      renderList();
    }
  }

  function summaryText(key) {
    var order = [];
    var counts = {};
    team.forEach(function (id) {
      var c = findCharacter(id);
      if (!c || !c[key]) {
        return;
      }
      var v = c[key];
      if (!counts[v]) {
        counts[v] = 0;
        order.push(v);
      }
      counts[v] += 1;
    });
    return order.map(function (v) {
      return counts[v] > 1 ? v + ' ×' + counts[v] : v;
    }).join(', ');
  }

  function renderTeam() {
    els.tabTeam.textContent = 'Команда (' + team.length + ')';
    els.teamSelected.textContent = 'Выбрано: ' + team.length + ' из ' + TEAM_SIZE;
    els.teamClear.disabled = team.length === 0;
    els.teamMembers.textContent = '';
    els.teamSummary.textContent = '';

    if (team.length === 0) {
      els.teamMembers.appendChild(el('p', 'empty', 'Команда пуста. Добавь персонажей на вкладке «Персонажи».'));
    } else {
      team.forEach(function (id) {
        var c = findCharacter(id);
        if (!c) {
          return;
        }
        var row = el('article', 'member');
        var info = el('div', 'member-info');

        var top = el('div', 'card-top');
        top.appendChild(el('span', 'card-name', c.name_ru || ''));
        top.appendChild(el('span', 'stars', stars(c.rarity)));
        info.appendChild(top);

        var meta = [c.element_ru, c.identity_ru];
        var pos = positions(c);
        if (pos.length > 0) {
          meta.push(pos[0]);
        }
        info.appendChild(el('div', 'card-meta', meta.filter(Boolean).join(' · ')));
        row.appendChild(info);

        var remove = el('button', 'team-btn', 'Убрать');
        remove.type = 'button';
        remove.addEventListener('click', function () {
          removeFromTeam(c.id);
        });
        row.appendChild(remove);

        els.teamMembers.appendChild(row);
      });

      els.teamSummary.appendChild(el('p', 'summary-line', 'Элементы: ' + summaryText('element_ru')));
      els.teamSummary.appendChild(el('p', 'summary-line', 'Роли: ' + summaryText('identity_ru')));
    }

    els.teamStatus.hidden = !teamIsFull();
    els.teamFull.hidden = !teamIsFull();
  }

  function refreshTeamUi() {
    renderList();
    if (currentDetail) {
      renderDetail(currentDetail, false);
    }
    renderTeam();
  }

  function setTab(tab) {
    activeTab = tab;
    els.tabCharacters.classList.toggle('is-active', tab === 'characters');
    els.tabTeam.classList.toggle('is-active', tab === 'team');

    if (tab === 'team') {
      els.browser.hidden = true;
      els.detail.hidden = true;
      els.team.hidden = false;
      renderTeam();
    } else {
      els.team.hidden = true;
      if (currentDetail) {
        els.browser.hidden = true;
        els.detail.hidden = false;
      } else {
        els.detail.hidden = true;
        els.browser.hidden = false;
        renderList();
      }
    }
    window.scrollTo(0, 0);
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

    els.tabCharacters.addEventListener('click', function () {
      setTab('characters');
    });
    els.tabTeam.addEventListener('click', function () {
      setTab('team');
    });
    els.teamClear.addEventListener('click', clearTeam);

    renderList();
    renderTeam();
    setTab('characters');
  }

  init();
})();
