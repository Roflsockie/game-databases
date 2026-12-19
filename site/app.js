(function () {
  'use strict';

  var characters = Array.isArray(window.SILVER_PALACE_CHARACTERS)
    ? window.SILVER_PALACE_CHARACTERS
    : [];

  var TEAM_KEY = 'sp-team';
  var OWNED_KEY = 'sp-owned';
  var TEAM_SIZE = 4;

  // Role groups for the roster picker. Source: cybersport.metaratings.ru guide
  // "Персонажи Silver Palace: кого выбрать и лучшие стартовые команды".
  var ROLE_GROUPS = [
    { key: 'damage', ids: [1001, 1002, 1501, 1503, 1008] },
    { key: 'stun', ids: [1004, 1006, 1009] },
    { key: 'support', ids: [1005, 1007, 1504, 1505, 1016] },
    { key: 'defense', ids: [1003, 1502] }
  ];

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
    teamClear: document.getElementById('team-clear'),
    rosterCount: document.getElementById('roster-count'),
    rosterEmpty: document.getElementById('roster-empty'),
    pickTeam: document.getElementById('pick-team'),
    pickNote: document.getElementById('pick-note'),
    pickMembers: document.getElementById('pick-members'),
    pickApply: document.getElementById('pick-apply')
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
  var owned = loadOwned();
  var suggestion = [];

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

  function loadIds(key) {
    var raw = null;
    try {
      raw = window.localStorage.getItem(key);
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
    return parsed;
  }

  function saveIds(key, ids) {
    try {
      window.localStorage.setItem(key, JSON.stringify(ids));
    } catch (e) {
      /* storage is blocked: the list still works for this session */
    }
  }

  function loadTeam() {
    var out = [];
    loadIds(TEAM_KEY).forEach(function (id) {
      var c = findCharacter(id);
      if (c && out.indexOf(c.id) === -1 && out.length < TEAM_SIZE) {
        out.push(c.id);
      }
    });
    return out;
  }

  function saveTeam() {
    saveIds(TEAM_KEY, team);
  }

  function loadOwned() {
    var out = [];
    loadIds(OWNED_KEY).forEach(function (id) {
      var c = findCharacter(id);
      if (c && out.indexOf(c.id) === -1) {
        out.push(c.id);
      }
    });
    return out;
  }

  function saveOwned() {
    saveIds(OWNED_KEY, owned);
  }

  function isOwned(id) {
    return owned.indexOf(id) !== -1;
  }

  function toggleOwned(id) {
    if (isOwned(id)) {
      owned = owned.filter(function (x) {
        return x !== id;
      });
    } else {
      owned.push(id);
    }
    saveOwned();
    suggestion = [];
    refreshTeamUi();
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

  function portrait(c, className) {
    var img = el('img', className);
    img.src = typeof c.portrait === 'string' && c.portrait
      ? c.portrait
      : 'assets/portraits/' + c.id + '.png';
    img.alt = c.name_ru || '';
    img.loading = 'lazy';
    return img;
  }

  function ownedButton(c) {
    var ownedNow = isOwned(c.id);
    var btn = el(
      'button',
      'owned-btn' + (ownedNow ? ' is-owned' : ''),
      ownedNow ? 'У меня есть' : 'У меня нет'
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', ownedNow ? 'true' : 'false');
    btn.addEventListener('click', function () {
      toggleOwned(c.id);
    });
    return btn;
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

  function renderCard(c) {
    var ownedNow = isOwned(c.id);
    var card = el('article', 'card' + (ownedNow ? ' is-owned' : ''));

    var open = el('button', 'card-open');
    open.type = 'button';

    var main = el('div', 'card-main');
    main.appendChild(portrait(c, 'card-portrait'));

    var info = el('div', 'card-info');
    var top = el('div', 'card-top');
    var name = el('span', 'card-name', c.name_ru || '');
    if (ownedNow) {
      name.appendChild(el('span', 'owned-label', 'В ростере'));
    }
    top.appendChild(name);
    top.appendChild(el('span', 'stars', stars(c.rarity)));
    info.appendChild(top);

    info.appendChild(
      el('div', 'card-meta', [c.element_ru, c.identity_ru].filter(Boolean).join(' · '))
    );

    var skillList = Array.isArray(c.skills_ru) ? c.skills_ru : [];
    info.appendChild(el('div', 'card-skills', 'Навыков: ' + skillList.length));
    main.appendChild(info);

    open.appendChild(main);
    open.addEventListener('click', function () {
      openDetail(c);
    });
    card.appendChild(open);

    var actions = el('div', 'card-actions');
    actions.appendChild(ownedButton(c));
    actions.appendChild(teamButton(c));
    card.appendChild(actions);

    return card;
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
      els.list.appendChild(renderCard(c));
    });
  }

  function renderDetail(c, scroll) {
    els.detail.textContent = '';

    var back = el('button', 'back', '← Назад к списку');
    back.type = 'button';
    back.addEventListener('click', closeDetail);
    els.detail.appendChild(back);

    var top = el('div', 'detail-top');
    top.appendChild(portrait(c, 'detail-portrait'));
    var info = el('div', 'detail-info');
    info.appendChild(el('h2', 'detail-name', c.name_ru || ''));
    info.appendChild(el('p', 'detail-en', 'EN: ' + (c.name_en || '')));
    info.appendChild(
      el(
        'div',
        'detail-meta',
        [stars(c.rarity), c.element_ru, c.identity_ru].filter(Boolean).join(' · ')
      )
    );
    top.appendChild(info);
    els.detail.appendChild(top);

    var actions = el('div', 'detail-actions');
    actions.appendChild(ownedButton(c));
    actions.appendChild(teamButton(c));
    els.detail.appendChild(actions);
    if (teamIsFull() && !inTeam(c.id)) {
      els.detail.appendChild(el('p', 'team-full', 'В команде уже 4 персонажа'));
    }

    var priorityBlock = el('section', 'block');
    priorityBlock.appendChild(el('h3', 'block-title', 'Что качать в первую очередь'));
    priorityBlock.appendChild(el('p', 'priority-main', c.priority_ru || '—'));
    if (c.priority_note_ru) {
      priorityBlock.appendChild(el('p', 'priority-note', c.priority_note_ru));
    }
    els.detail.appendChild(priorityBlock);

    var skillsBlock = el('section', 'block');
    skillsBlock.appendChild(el('h3', 'block-title', 'Навыки'));
    var skillsBox = el('div', 'skills');
    var skills = Array.isArray(c.skills_ru) ? c.skills_ru : [];
    if (skills.length === 0) {
      skillsBox.appendChild(el('p', 'priority-note', 'Нет данных о навыках.'));
    }
    skills.forEach(function (s) {
      var item = el('article', 'skill');
      item.appendChild(el('h4', 'skill-kind', s.kind_ru || ''));
      var desc = typeof s.description_ru === 'string' ? s.description_ru : '';
      desc.split(/\r?\n/).forEach(function (line) {
        var text = line.trim();
        if (text) {
          item.appendChild(el('p', 'skill-desc', text));
        }
      });
      skillsBox.appendChild(item);
    });
    skillsBlock.appendChild(skillsBox);
    els.detail.appendChild(skillsBlock);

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

  function memberRow(c, buttonLabel, onClick) {
    var row = el('article', 'member');
    var main = el('div', 'member-main');
    main.appendChild(portrait(c, 'member-portrait'));

    var info = el('div', 'member-info');
    var top = el('div', 'card-top');
    top.appendChild(el('span', 'card-name', c.name_ru || ''));
    top.appendChild(el('span', 'stars', stars(c.rarity)));
    info.appendChild(top);
    info.appendChild(
      el('div', 'card-meta', [c.element_ru, c.identity_ru].filter(Boolean).join(' · '))
    );
    main.appendChild(info);
    row.appendChild(main);

    if (buttonLabel) {
      var btn = el('button', 'team-btn', buttonLabel);
      btn.type = 'button';
      btn.addEventListener('click', onClick);
      row.appendChild(btn);
    }
    return row;
  }

  function buildSuggestion() {
    var picked = [];

    ROLE_GROUPS.forEach(function (group) {
      for (var i = 0; i < group.ids.length; i++) {
        var id = group.ids[i];
        if (isOwned(id) && picked.indexOf(id) === -1) {
          picked.push(id);
          break;
        }
      }
    });

    characters.forEach(function (c) {
      if (picked.length < TEAM_SIZE && isOwned(c.id) && picked.indexOf(c.id) === -1) {
        picked.push(c.id);
      }
    });

    return picked.slice(0, TEAM_SIZE);
  }

  function renderPick() {
    els.rosterCount.textContent = 'В ростере: ' + owned.length + ' персонажей';
    var isEmpty = owned.length === 0;
    els.rosterEmpty.hidden = !isEmpty;
    els.pickTeam.disabled = isEmpty;

    if (isEmpty) {
      suggestion = [];
    }

    els.pickMembers.textContent = '';
    var pickedChars = [];
    suggestion.forEach(function (id) {
      var c = findCharacter(id);
      if (c) {
        pickedChars.push(c);
      }
    });

    els.pickMembers.hidden = pickedChars.length === 0;
    els.pickApply.hidden = pickedChars.length === 0;
    els.pickNote.hidden = isEmpty || pickedChars.length === 0 || owned.length >= TEAM_SIZE;

    pickedChars.forEach(function (c) {
      els.pickMembers.appendChild(memberRow(c, null, null));
    });
  }

  function renderTeam() {
    els.tabTeam.textContent = 'Команда (' + team.length + ')';
    els.teamSelected.textContent = 'Выбрано: ' + team.length + ' из ' + TEAM_SIZE;
    els.teamClear.disabled = team.length === 0;
    els.teamMembers.textContent = '';
    els.teamSummary.textContent = '';

    if (team.length === 0) {
      els.teamMembers.appendChild(
        el('p', 'empty', 'Команда пуста. Добавь персонажей на вкладке «Персонажи».')
      );
    } else {
      team.forEach(function (id) {
        var c = findCharacter(id);
        if (!c) {
          return;
        }
        els.teamMembers.appendChild(
          memberRow(c, 'Убрать', function () {
            removeFromTeam(c.id);
          })
        );
      });

      els.teamSummary.appendChild(el('p', 'summary-line', 'Элементы: ' + summaryText('element_ru')));
      els.teamSummary.appendChild(el('p', 'summary-line', 'Роли: ' + summaryText('identity_ru')));
    }

    els.teamStatus.hidden = !teamIsFull();
    els.teamFull.hidden = !teamIsFull();
    renderPick();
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

    els.pickTeam.addEventListener('click', function () {
      suggestion = buildSuggestion();
      renderPick();
    });
    els.pickApply.addEventListener('click', function () {
      if (suggestion.length === 0) {
        return;
      }
      team = suggestion.slice(0, TEAM_SIZE);
      saveTeam();
      refreshTeamUi();
    });

    renderList();
    renderTeam();
    setTab('characters');
  }

  init();
})();
