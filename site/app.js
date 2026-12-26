(function () {
  'use strict';

  var characters = Array.isArray(window.SILVER_PALACE_CHARACTERS)
    ? window.SILVER_PALACE_CHARACTERS
    : [];

  var teams = Array.isArray(window.SILVER_PALACE_TEAMS)
    ? window.SILVER_PALACE_TEAMS
    : [];

  var reference = (window.SILVER_PALACE_REFERENCE && typeof window.SILVER_PALACE_REFERENCE === 'object')
    ? window.SILVER_PALACE_REFERENCE
    : { elements: [], roles: [], team_roles: [] };

  var TEAM_KEY = 'sp-team';
  var OWNED_KEY = 'sp-owned';
  var TEAM_SIZE = 4;

  var combat = (window.SILVER_PALACE_COMBAT && typeof window.SILVER_PALACE_COMBAT === 'object')
    ? window.SILVER_PALACE_COMBAT
    : {};

  var builds = (window.SILVER_PALACE_BUILDS && typeof window.SILVER_PALACE_BUILDS === 'object')
    ? window.SILVER_PALACE_BUILDS
    : {};

  var guides = (window.SILVER_PALACE_GUIDES && typeof window.SILVER_PALACE_GUIDES === 'object')
    ? window.SILVER_PALACE_GUIDES
    : {};

  var heroGuidesData = (window.SILVER_PALACE_HERO_GUIDES && typeof window.SILVER_PALACE_HERO_GUIDES === 'object')
    ? window.SILVER_PALACE_HERO_GUIDES
    : { characters: [], general: [] };

  // Append the build stamp to a local asset URL so phones fetch the fresh file
  // after a deploy. Hero-guide images live under a build-stamped directory
  // (path-based, so path-keyed caches cannot serve stale files); everything
  // else keeps a ?v= query. URLs without a stamp (or external URLs) stay unchanged.
  function versionedUrl(url) {
    if (typeof url !== 'string' || !url || /^(https?:|data:|\/\/)/.test(url)) {
      return url;
    }
    if (url.indexOf('?') !== -1) {
      return url;
    }
    var build = (typeof window !== 'undefined' && window.BUILD) ? window.BUILD : '';
    if (!build) {
      return url;
    }
    var m = url.match(/^(.*\/)?hero-guides\/((?:pieces\/)?[^\/]+\.webp)$/);
    if (m) {
      var prefix = m[1] || '';
      return prefix + 'hero-guides/' + build + '/' + m[2];
    }
    return url + '?v=' + encodeURIComponent(build);
  }

  var l10n = (window.SILVER_PALACE_L10N && typeof window.SILVER_PALACE_L10N === 'object' &&
    window.SILVER_PALACE_L10N.terms) ? window.SILVER_PALACE_L10N.terms : {};

  // Terms by length, so "Burning Stone History" wins over "Burning Stone".
  var L10N_KEYS = Object.keys(l10n).sort(function (a, b) {
    return b.length - a.length;
  });
  var L10N_RULES = L10N_KEYS.map(function (key) {
    var escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return {
      re: new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'giu'),
      ru: l10n[key]
    };
  });

  function localizeText(s) {
    if (typeof s !== 'string' || !s) {
      return s;
    }
    var out = s;
    for (var i = 0; i < L10N_RULES.length; i++) {
      out = out.replace(L10N_RULES[i].re, L10N_RULES[i].ru);
    }
    return out;
  }

  function nameOf(c) {
    if (!c) {
      return '';
    }
    return c.name_ru ? c.name_ru : 'Имя уточняется (' + c.id + ')';
  }

  // Styles in display order.
  var COMBAT_STYLES = ['Урон навыками', 'Урон резонансом', 'Оглушение', 'Поддержка', 'Лечение'];

  function combatOf(id) {
    return combat[String(id)] || null;
  }

  // Role icons. Files come from the game CDN, stored in the repo.
  var ROLE_ICONS = {
    'Герой': 'assets/roles/role-05.png',
    'Страж': 'assets/roles/role-01.png',
    'Свидетель': 'assets/roles/role-06.png',
    'Отступник': 'assets/roles/role-04.png',
    'Спаситель': 'assets/roles/role-02.png',
    'Жертва': 'assets/roles/role-03.png'
  };

  var els = {
    search: document.getElementById('search'),
    filtersToggle: document.getElementById('filters-toggle'),
    filters: document.getElementById('filters'),
    rarity: document.getElementById('filter-rarity'),
    element: document.getElementById('filter-element'),
    role: document.getElementById('filter-role'),
    style: document.getElementById('filter-style'),
    count: document.getElementById('count'),
    list: document.getElementById('list'),
    detail: document.getElementById('detail'),
    viewCharacters: document.getElementById('view-characters'),
    viewTeams: document.getElementById('view-teams'),
    viewReference: document.getElementById('view-reference'),
    viewGuides: document.getElementById('view-guides'),
    viewHeroes: document.getElementById('view-heroes'),
    tabGuides: document.getElementById('tab-guides'),
    tabHeroes: document.getElementById('tab-heroes'),
    guideCharacter: document.getElementById('guide-filter-character'),
    guideRole: document.getElementById('guide-filter-role'),
    guideCount: document.getElementById('guide-count'),
    guidesList: document.getElementById('guides-list'),
    guideSort: document.getElementById('guide-sort'),
    guideModal: document.getElementById('guide-modal'),
    guideModalBody: document.getElementById('guide-modal-body'),
    guideModalClose: document.getElementById('guide-modal-close'),
    heroGuidesList: document.getElementById('hero-guides-list'),
    heroGuidesGeneral: document.getElementById('hero-guides-general'),
    heroInfoModal: document.getElementById('hero-info-modal'),
    heroInfoModalBody: document.getElementById('hero-info-body'),
    heroInfoModalClose: document.getElementById('hero-info-close'),
    tabCharacters: document.getElementById('tab-characters'),
    tabTeams: document.getElementById('tab-teams'),
    tabReference: document.getElementById('tab-reference'),
    sidebarRoster: document.getElementById('sidebar-roster'),
    rosterBadge: document.getElementById('roster-badge'),
    rosterCount: document.getElementById('roster-count'),
    rosterEmpty: document.getElementById('roster-empty'),
    pickTeam: document.getElementById('pick-team'),
    pickNote: document.getElementById('pick-note'),
    pickResult: document.getElementById('pick-result'),
    teamSlots: document.getElementById('team-slots'),
    teamStatus: document.getElementById('team-status'),
    teamSummary: document.getElementById('team-summary'),
    teamClear: document.getElementById('team-clear'),
    teamsList: document.getElementById('teams-list'),
    refElements: document.getElementById('ref-elements'),
    refElementsSource: document.getElementById('ref-elements-source'),
    refStun: document.getElementById('ref-stun'),
    refStunTitle: document.getElementById('ref-stun-title'),
    refStunSources: document.getElementById('ref-stun-sources'),
    refRoles: document.getElementById('ref-roles'),
    refRolesSource: document.getElementById('ref-roles-source'),
    refTeamRoles: document.getElementById('ref-team-roles'),
    refTeamRolesSource: document.getElementById('ref-team-roles-source')
  };

  var state = {
    query: '',
    rarity: 'all',
    element: 'all',
    role: 'all',
    style: 'all',
    guideCharacter: 'all',
    guideRole: 'all',
    guideSort: 'new'
  };

  // Team roles in display order, used by the guides filter.
  var GUIDE_ROLES = ['Основной урон', 'Оглушение', 'Поддержка', 'Лечение'];

  var activeTab = 'characters';
  var currentDetail = null;
  var guideModalReturnFocus = null;
  var heroInfoReturnFocus = null;
  var VARIANT_OF = { '1002': '1001' };
  function canonicalId(id) {
    return VARIANT_OF[String(id)] || id;
  }
  var team = loadTeam();
  var owned = loadOwned();
  var suggestion = null;

  function stars(rarity) {
    return rarity ? rarity + '★' : '';
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = localizeText(String(text));
    }
    return node;
  }

  function findCharacter(id) {
    var cid = canonicalId(id);
    for (var i = 0; i < characters.length; i++) {
      if (String(characters[i].id) === String(cid)) {
        return characters[i];
      }
    }
    return null;
  }
  function isVariant(c) {
    return !!(c && c.variant_of);
  }

  function roleName(id) {
    var info = combatOf(id);
    return info && info.team_role ? info.team_role : '';
  }

  function styleName(id) {
    var info = combatOf(id);
    return info && info.battle_style_ru ? info.battle_style_ru : '';
  }

  function damageName(id) {
    var info = combatOf(id);
    if (!info || !info.damage_type) {
      return '';
    }
    return info.damage_type === 'resonance' ? 'резонансом' : 'навыками';
  }

  /* Storage */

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
      var cid = c ? c.id : canonicalId(id);
      if (c && out.indexOf(cid) === -1 && out.length < TEAM_SIZE) {
        out.push(cid);
      }
    });
    return out;
  }

  function loadOwned() {
    var out = [];
    loadIds(OWNED_KEY).forEach(function (id) {
      var c = findCharacter(id);
      var cid = c ? c.id : canonicalId(id);
      if (c && out.indexOf(cid) === -1) {
        out.push(cid);
      }
    });
    return out;
  }

  function saveTeam() {
    saveIds(TEAM_KEY, team);
  }

  function saveOwned() {
    saveIds(OWNED_KEY, owned);
  }

  function isOwned(id) {
    return owned.indexOf(canonicalId(id)) !== -1;
  }

  function toggleOwned(id) {
    id = canonicalId(id);
    if (isOwned(id)) {
      owned = owned.filter(function (x) {
        return x !== id;
      });
    } else {
      owned.push(id);
    }
    saveOwned();
    suggestion = null;
    refreshAll();
  }

  function inTeam(id) {
    return team.indexOf(canonicalId(id)) !== -1;
  }

  function teamIsFull() {
    return team.length >= TEAM_SIZE;
  }

  function addToTeam(id) {
    id = canonicalId(id);
    if (inTeam(id) || teamIsFull() || !findCharacter(id)) {
      return;
    }
    team.push(id);
    saveTeam();
    refreshAll();
  }

  function removeFromTeam(id) {
    id = canonicalId(id);
    team = team.filter(function (x) {
      return x !== id;
    });
    saveTeam();
    refreshAll();
  }

  function setTeam(ids) {
    var out = [];
    ids.forEach(function (id) {
      if (findCharacter(id) && out.indexOf(id) === -1 && out.length < TEAM_SIZE) {
        out.push(id);
      }
    });
    team = out;
    saveTeam();
    refreshAll();
  }

  function clearTeam() {
    setTeam([]);
  }

  /* Small builders */

  function portrait(c, className, size) {
    var px = size || 128;
    var img = el('img', className);
    img.src = versionedUrl(typeof c.portrait === 'string' && c.portrait
      ? c.portrait
      : 'assets/portraits/' + c.id + '.png');
    img.alt = nameOf(c);
    img.width = px;
    img.height = px;
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }

  function roleIcon(role, size) {
    var src = ROLE_ICONS[role];
    if (!src) {
      return null;
    }
    var img = el('img', 'role-icon');
    var px = size || 20;
    img.src = versionedUrl(src);
    img.alt = '';
    img.title = role;
    img.width = px;
    img.height = px;
    img.decoding = 'async';
    return img;
  }

  function roleLine(role, size, text, className) {
    var node = el('div', className);
    var icon = roleIcon(role, size);
    if (icon) {
      node.appendChild(icon);
    }
    node.appendChild(document.createTextNode(text));
    return node;
  }

  function ownedButton(c, className) {
    var ownedNow = isOwned(c.id);
    var btn = el(
      'button',
      'btn ' + (className || '') + (ownedNow ? ' is-owned' : ''),
      ownedNow ? 'У меня есть' : 'У меня нет'
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', ownedNow ? 'true' : 'false');
    btn.addEventListener('click', function () {
      toggleOwned(c.id);
    });
    return btn;
  }

  function teamButton(c, className) {
    var inTeamNow = inTeam(c.id);
    var btn = el('button', 'btn ' + (className || '') + (inTeamNow ? 'in-team' : ''), inTeamNow ? '✓ В команде' : 'В команду');
    btn.type = 'button';
    btn.disabled = !inTeamNow && teamIsFull();
    btn.addEventListener('click', function () {
      if (inTeam(c.id)) {
        removeFromTeam(c.id);
      } else {
        addToTeam(c.id);
      }
    });
    return btn;
  }

  /* Team helpers */

  function slotList(t) {
    var slots = [];
    slots.push(Array.isArray(t.lead_ids) ? t.lead_ids.slice() : []);
    (Array.isArray(t.member_ids) ? t.member_ids : []).forEach(function (id) {
      slots.push([id]);
    });
    return slots;
  }

  function resolveLead(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      return null;
    }
    if (ids.length === 1) {
      return ids[0];
    }
    if (isOwned(ids[0])) {
      return ids[0];
    }
    if (isOwned(ids[1])) {
      return ids[1];
    }
    return ids[0];
  }

  function resolveTeamIds(t) {
    var ids = [];
    var lead = resolveLead(t.lead_ids);
    if (lead !== null) {
      ids.push(lead);
    }
    (Array.isArray(t.member_ids) ? t.member_ids : []).forEach(function (id) {
      ids.push(id);
    });
    return ids;
  }

  function teamMatch(t) {
    var matched = 0;
    var missing = [];
    slotList(t).forEach(function (slot) {
      var hit = false;
      for (var i = 0; i < slot.length; i++) {
        if (isOwned(slot[i])) {
          hit = true;
          break;
        }
      }
      if (hit) {
        matched += 1;
      } else if (slot.length) {
        var c = findCharacter(slot[0]);
        if (c) {
          missing.push(nameOf(c));
        }
      }
    });
    return { matched: matched, missing: missing };
  }

  function bestTeam() {
    if (!teams.length || owned.length === 0) {
      return null;
    }
    var best = null;
    var bestScore = -1;
    teams.forEach(function (t) {
      var score = teamMatch(t).matched;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    });
    return best;
  }

  /* Characters tab */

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
    if (state.style !== 'all' && styleName(c.id) !== state.style) {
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
    var avatar = el('div', 'card-avatar');
    var cardPortrait = portrait(c, 'card-portrait', 128);
    avatar.appendChild(cardPortrait);
    var forms = (c.forms && c.forms.length) ? c.forms : [{ id: c.id, code_name: c.code_name, name_ru: c.name_ru, gender_ru: '', portrait: (typeof c.portrait === 'string' && c.portrait) ? c.portrait : 'assets/portraits/' + c.id + '.png' }];
    if (forms.length > 1) {
      var switcher = el('div', 'portrait-switcher');
      forms.forEach(function (f, idx) {
        var label = (f.gender_ru ? f.gender_ru + ' · ' : '') + (f.name_ru || '');
        var btn = el('button', 'portrait-switch-btn' + (idx === 0 ? ' is-active' : ''), label);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          cardPortrait.src = versionedUrl(f.portrait);
          var bs = switcher.querySelectorAll('.portrait-switch-btn');
          for (var i = 0; i < bs.length; i++) {
            bs[i].classList.toggle('is-active', i === idx);
          }
        });
        switcher.appendChild(btn);
      });
      avatar.appendChild(switcher);
    }
    var badge = roleIcon(c.identity_ru, 24);
    if (badge) {
      badge.classList.add('card-role-badge');
      avatar.appendChild(badge);
    }
    main.appendChild(avatar);

    var info = el('div', 'card-info');
    var top = el('div', 'card-top');
    var displayName = c.card_name_ru || nameOf(c);
    var name = el('span', 'card-name', displayName);
    if (ownedNow) {
      name.appendChild(el('span', 'owned-label', 'В ростере'));
    }
    top.appendChild(name);
    top.appendChild(el('span', 'stars', stars(c.rarity)));
    info.appendChild(top);

    var meta = el('div', 'card-meta');
    var metaParts = [c.element_ru, c.identity_ru].filter(Boolean);
    metaParts.forEach(function (part, i) {
      if (i > 0) {
        meta.appendChild(document.createTextNode('·'));
      }
      meta.appendChild(document.createTextNode(part));
    });
    info.appendChild(meta);
    var style = styleName(c.id);
    if (style) {
      info.appendChild(el('div', 'card-style', 'Стиль: ' + style));
    }
    var skillList = Array.isArray(c.skills_ru) ? c.skills_ru : [];
    info.appendChild(el('div', 'card-skills', 'Навыков: ' + skillList.length));
    if (c.detective_note_ru) {
      info.appendChild(el('div', 'card-note', c.detective_note_ru));
    }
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
    var found = characters.filter(matches).filter(function (c) {
      return !isVariant(c);
    });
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

  /* Detail */

  function renderDetail(c) {
    els.detail.textContent = '';

    var back = el('button', 'btn back', '← Назад к списку');
    back.type = 'button';
    back.addEventListener('click', closeDetail);
    els.detail.appendChild(back);

    var top = el('div', 'detail-top');
    var detailPortrait = portrait(c, 'detail-portrait', 168);
    top.appendChild(detailPortrait);
    var forms = (c.forms && c.forms.length) ? c.forms : [{ id: c.id, code_name: c.code_name, name_ru: c.name_ru, gender_ru: '', portrait: (typeof c.portrait === 'string' && c.portrait) ? c.portrait : 'assets/portraits/' + c.id + '.png' }];
    if (forms.length > 1) {
      var dSwitcher = el('div', 'portrait-switcher');
      forms.forEach(function (f, idx) {
        var label = (f.gender_ru ? f.gender_ru + ' · ' : '') + (f.name_ru || '');
        var btn = el('button', 'portrait-switch-btn' + (idx === 0 ? ' is-active' : ''), label);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          detailPortrait.src = versionedUrl(f.portrait);
          var bs = dSwitcher.querySelectorAll('.portrait-switch-btn');
          for (var i = 0; i < bs.length; i++) {
            bs[i].classList.toggle('is-active', i === idx);
          }
        });
        dSwitcher.appendChild(btn);
      });
      top.appendChild(dSwitcher);
    }
    var info = el('div', 'detail-info');
    info.appendChild(el('h2', 'detail-name', c.card_name_ru || nameOf(c)));
    var meta = el('div', 'detail-meta');
    [stars(c.rarity), c.element_ru, c.identity_ru].filter(Boolean).forEach(function (part, i) {
      if (i > 0) {
        meta.appendChild(document.createTextNode('·'));
      }
      if (part === c.identity_ru) {
        var icon = roleIcon(part, 24);
        if (icon) {
          meta.appendChild(icon);
        }
      }
      meta.appendChild(document.createTextNode(part));
    });
    info.appendChild(meta);
    var style = styleName(c.id) || c.battle_style_ru || '';
    if (style) {
      info.appendChild(el('div', 'detail-meta', 'Стиль боя: ' + style));
    }
    var damage = damageName(c.id);
    if (damage) {
      info.appendChild(el('div', 'detail-meta', 'Урон: ' + damage));
    }
    var skillList = Array.isArray(c.skills_ru) ? c.skills_ru : [];
    info.appendChild(el('div', 'detail-meta', 'Навыков: ' + skillList.length));
    top.appendChild(info);
    els.detail.appendChild(top);

    var actions = el('div', 'detail-actions');
    actions.appendChild(ownedButton(c));
    actions.appendChild(teamButton(c));
    els.detail.appendChild(actions);
    if (teamIsFull() && !inTeam(c.id)) {
      els.detail.appendChild(el('p', 'note', 'В команде уже 4 персонажа'));
    }

    if (c.detective_note_ru) {
      els.detail.appendChild(el('p', 'detail-note', c.detective_note_ru));
    }

    var priorityBlock = el('section', 'block');
    priorityBlock.appendChild(el('h3', 'block-title', 'Что качать в первую очередь'));
    priorityBlock.appendChild(el('p', 'priority-main', c.priority_ru || '—'));
    if (c.priority_note_ru) {
      priorityBlock.appendChild(el('p', 'priority-note', c.priority_note_ru));
    }
    els.detail.appendChild(priorityBlock);

    var related = teams.filter(function (t) {
      var ids = resolveTeamIds(t);
      return ids.indexOf(c.id) !== -1;
    });
    if (related.length) {
      var teamBlock = el('section', 'block');
      teamBlock.appendChild(el('h3', 'block-title', 'Команды с этим персонажем'));
      var chips = el('div', 'detail-teams');
      related.forEach(function (t) {
        chips.appendChild(el('span', 'team-chip', t.name_ru || 'Название уточняется (' + t.id + ')'));
      });
      teamBlock.appendChild(chips);
      els.detail.appendChild(teamBlock);
    }

    var skillsBlock = el('section', 'block');
    skillsBlock.appendChild(el('h3', 'block-title', 'Навыки'));
    var skillsBox = el('div', 'skills');
    if (skillList.length === 0) {
      skillsBox.appendChild(el('p', 'priority-note', 'Нет данных о навыках.'));
    }
    skillList.forEach(function (s) {
      var item = el('article', 'skill');
      var kind = s.kind_ru || '';
      item.appendChild(el('h4', 'skill-kind', kind));
      var desc = typeof s.description_ru === 'string' && s.description_ru.trim()
        ? s.description_ru
        : 'Русское описание пока не готово';
      var firstLine = true;
      desc.split(/\r?\n/).forEach(function (line) {
        var text = line.trim();
        if (!text) {
          return;
        }
        var isFirst = firstLine;
        firstLine = false;
        if (isFirst && kind && text.toLowerCase() === kind.trim().toLowerCase()) {
          return;
        }
        item.appendChild(el('p', 'skill-desc', text));
      });
      skillsBox.appendChild(item);
    });
    skillsBlock.appendChild(skillsBox);
    els.detail.appendChild(skillsBlock);

    renderBuild(c);
  }

  function buildPart(title) {
    var part = el('div', 'build-part');
    part.appendChild(el('h4', 'build-part-title', title));
    return part;
  }

  function buildList(items) {
    var list = el('ul', 'build-list');
    items.forEach(function (item) {
      list.appendChild(el('li', null, item));
    });
    return list;
  }

  function renderBuild(c) {
    var build = builds[String(c.id)];
    if (!build) {
      return;
    }

    var box = el('section', 'block build-block');
    var head = el('h3', 'block-title', 'Сборка');
    box.appendChild(head);
    if (build.title_ru) {
      box.appendChild(el('p', 'priority-main', build.title_ru));
    }
    if (build.style_ru) {
      box.appendChild(el('p', 'priority-note', build.style_ru));
    }

    if (build.motive) {
      var weapon = buildPart('Мотив');
      weapon.appendChild(el('p', 'priority-main', build.motive.best || ''));
      if (build.motive.best_note_ru) {
        weapon.appendChild(el('p', 'priority-note', build.motive.best_note_ru));
      }
      if (Array.isArray(build.motive.alternatives) && build.motive.alternatives.length) {
        weapon.appendChild(el('p', 'build-label', 'Альтернативы:'));
        weapon.appendChild(buildList(build.motive.alternatives));
      }
      if (build.motive.alternatives_note_ru) {
        weapon.appendChild(el('p', 'priority-note', build.motive.alternatives_note_ru));
      }
      box.appendChild(weapon);
    }

    if (build.epiphany) {
      var epiphany = buildPart('Озарение');
      epiphany.appendChild(el('p', 'priority-note', build.epiphany));
      box.appendChild(epiphany);
    }

    if (build.gear) {
      var gear = buildPart('Сет');
      gear.appendChild(el('p', 'priority-note', build.gear));
      box.appendChild(gear);
    }

    if (Array.isArray(build.talents) && build.talents.length) {
      var talents = buildPart('Таланты');
      var order = buildList(build.talents);
      order.className = 'build-list build-order';
      talents.appendChild(order);
      if (build.talents_note_ru) {
        talents.appendChild(el('p', 'priority-note', build.talents_note_ru));
      }
      box.appendChild(talents);
    }

    if (Array.isArray(build.rotation) && build.rotation.length) {
      var rotation = buildPart('Ротация');
      var steps = el('ol', 'build-list build-order');
      build.rotation.forEach(function (step) {
        steps.appendChild(el('li', null, step));
      });
      rotation.appendChild(steps);
      if (build.rotation_note_ru) {
        rotation.appendChild(el('p', 'priority-note', build.rotation_note_ru));
      }
      box.appendChild(rotation);
    }

    if (build.team && Array.isArray(build.team.core) && build.team.core.length) {
      var teamBox = buildPart('Команда');
      var names = el('p', 'build-team');
      build.team.core.forEach(function (id, i) {
        var member = findCharacter(id);
        if (!member) {
          return;
        }
        if (i > 0) {
          names.appendChild(document.createTextNode(', '));
        }
        names.appendChild(buildLink(member));
      });
      teamBox.appendChild(names);
      if (build.team.note_ru) {
        teamBox.appendChild(el('p', 'priority-note', build.team.note_ru));
      }
      box.appendChild(teamBox);
    }

    if (build.dupes_ru) {
      var dupes = buildPart('Дубли');
      dupes.appendChild(el('p', 'priority-note', build.dupes_ru));
      box.appendChild(dupes);
    }

    if (Array.isArray(build.sources) && build.sources.length) {
      var sources = buildPart('Источники');
      sources.className = 'build-part build-sources';
      sources.appendChild(buildList(build.sources));
      box.appendChild(sources);
    }

    els.detail.appendChild(box);
  }

  function buildLink(c) {
    var link = el('button', 'build-link', nameOf(c));
    link.type = 'button';
    link.addEventListener('click', function () {
      openDetail(c);
    });
    return link;
  }

  function openDetail(c) {
    currentDetail = c;
    renderDetail(c);
    els.viewCharacters.hidden = true;
    els.viewTeams.hidden = true;
    els.viewReference.hidden = true;
    if (els.viewGuides) {
      els.viewGuides.hidden = true;
    }
    els.detail.hidden = false;
    window.scrollTo(0, 0);
  }

  function closeDetail() {
    currentDetail = null;
    els.detail.hidden = true;
    if (activeTab === 'characters') {
      els.viewCharacters.hidden = false;
      renderList();
    }
  }

  /* Manual team */

  function slotNode(id) {
    var slot = el('div', 'slot');
    var c = id === null ? null : findCharacter(id);

    if (!c) {
      slot.appendChild(el('span', 'slot-empty', 'Свободное место'));
      return slot;
    }

    slot.classList.add('is-filled');
    slot.appendChild(portrait(c, 'slot-portrait', 52));
    var info = el('div', 'slot-info');
    var role = roleName(c.id);
    info.appendChild(roleLine(c.identity_ru, 20, c.team_name_ru || nameOf(c), 'slot-name'));
    if (role) {
      info.appendChild(el('div', 'slot-role', role));
    }
    slot.appendChild(info);

    var btn = el('button', 'icon-btn', '×');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Убрать из команды');
    btn.addEventListener('click', function () {
      removeFromTeam(c.id);
    });
    slot.appendChild(btn);
    return slot;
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
    els.teamSlots.textContent = '';
    for (var i = 0; i < TEAM_SIZE; i++) {
      els.teamSlots.appendChild(slotNode(typeof team[i] === 'number' ? team[i] : null));
    }

    els.teamClear.disabled = team.length === 0;
    els.teamStatus.hidden = !teamIsFull();

    els.teamSummary.textContent = '';
    if (team.length) {
      els.teamSummary.appendChild(el('p', 'summary-line', 'Элементы: ' + summaryText('element_ru')));
      els.teamSummary.appendChild(el('p', 'summary-line', 'Роли: ' + summaryText('identity_ru')));
    } else {
      els.teamSummary.appendChild(el('p', 'summary-line', 'Команда пуста.'));
    }
  }

  function memberBadge(c) {
    var box = el('div', 'team-member');
    var avatar = el('div', 'team-member-avatar');
    avatar.appendChild(portrait(c, 'team-member-portrait', 62));
    var icon = roleIcon(c.identity_ru, 14);
    if (icon) {
      icon.classList.add('team-member-badge');
      avatar.appendChild(icon);
    }
    box.appendChild(avatar);
    box.appendChild(el('div', 'team-member-name', c.team_name_ru || nameOf(c)));
    var role = roleName(c.id);
    if (role) {
      box.appendChild(el('div', 'team-member-role', role));
    }
    return box;
  }

  function memberBox(ids) {
    var box = el('div', 'team-members');
    ids.forEach(function (id) {
      var c = findCharacter(id);
      if (c) {
        box.appendChild(memberBadge(c));
      }
    });
    return box;
  }

  function detailLine(label, value) {
    var p = el('p', 'detail-line');
    p.appendChild(el('b', null, label + ': '));
    p.appendChild(document.createTextNode(localizeText(String(value))));
    return p;
  }

  function renderPick() {
    els.rosterCount.textContent = 'В ростере: ' + owned.length;
    els.rosterEmpty.hidden = owned.length !== 0;
    els.pickTeam.disabled = owned.length === 0;

    els.pickResult.textContent = '';
    els.pickResult.hidden = true;
    els.pickNote.hidden = true;

    if (suggestion === null) {
      return;
    }

    var match = teamMatch(suggestion);
    var ids = resolveTeamIds(suggestion);

    var head = el('h3', 'pick-team-name', suggestion.name_ru || 'Название уточняется (' + suggestion.id + ')');
    els.pickResult.appendChild(head);

    var members = el('div', 'team-members');
    ids.forEach(function (id) {
      var c = findCharacter(id);
      if (c) {
        members.appendChild(memberBadge(c));
      }
    });
    els.pickResult.appendChild(members);

    var facts = el('div', 'pick-team-details');
    facts.appendChild(detailLine('Стихии', suggestion.element_ru || '—'));
    facts.appendChild(detailLine('Урон', suggestion.damage_ru || '—'));
    facts.appendChild(detailLine('Куда', suggestion.best_ru || '—'));
    facts.appendChild(
      detailLine(
        'Совпало',
        match.matched + ' из ' + TEAM_SIZE + (match.missing.length ? '' : ' (все в ростере)')
      )
    );
    if (match.missing.length) {
      facts.appendChild(detailLine('Не хватает', match.missing.join(', ')));
    }
    var apply = el('button', 'btn primary', 'Поставить в команду');
    apply.type = 'button';
    apply.addEventListener('click', function () {
      setTeam(ids);
    });
    facts.appendChild(apply);
    els.pickResult.appendChild(facts);

    els.pickResult.hidden = false;
    els.pickNote.hidden = owned.length >= TEAM_SIZE;
  }

  /* Ready teams list */

  function renderTeams() {
    els.teamsList.textContent = '';

    if (!teams.length) {
      els.teamsList.appendChild(el('p', 'empty', 'Нет команд.'));
      return;
    }

    teams.forEach(function (t) {
      var card = el('article', 'team-card');
      card.appendChild(el('h3', 'team-card-name', t.name_ru || 'Название уточняется (' + t.id + ')'));

      var ids = resolveTeamIds(t);
      card.appendChild(memberBox(ids));

      var facts = el('div', 'team-facts');
      if (t.element_ru) {
        facts.appendChild(el('p', null, 'Стихии: ' + t.element_ru));
      }
      if (t.damage_ru) {
        facts.appendChild(el('p', null, 'Урон: ' + t.damage_ru));
      }
      if (t.best_ru) {
        facts.appendChild(el('p', null, 'Куда: ' + t.best_ru));
      }
      if (t.source) {
        facts.appendChild(el('p', null, 'Источник: ' + t.source));
      }
      card.appendChild(facts);

      var foot = el('div', 'team-card-foot');
      foot.appendChild(
        el('span', 'team-match', teamMatch(t).matched + ' из ' + TEAM_SIZE + ' в ростере')
      );
      var btn = el('button', 'btn', 'В команду');
      btn.type = 'button';
      btn.addEventListener('click', function () {
        setTeam(ids);
      });
      foot.appendChild(btn);
      card.appendChild(foot);

      els.teamsList.appendChild(card);
    });
  }

  /* Reference */

  function refCard(item, fitText) {
    var card = el('article', 'ref-card');
    card.appendChild(el('h3', 'ref-name', item.name_ru || 'Название уточняется'));
    card.appendChild(el('p', 'ref-desc', item.description_ru || ''));
    if (fitText) {
      card.appendChild(el('p', 'ref-fit', fitText));
    }
    return card;
  }

  function renderReference() {
    var elements = Array.isArray(reference.elements) ? reference.elements : [];
    var roles = Array.isArray(reference.roles) ? reference.roles : [];
    var teamRoles = Array.isArray(reference.team_roles) ? reference.team_roles : [];

    els.refElements.textContent = '';
    elements.forEach(function (item) {
      els.refElements.appendChild(refCard(item, null));
    });
    els.refElementsSource.textContent = reference.elements_source
      ? 'Источник: ' + reference.elements_source
      : '';

    els.refRoles.textContent = '';
    roles.forEach(function (item) {
      els.refRoles.appendChild(refCard(item, null));
    });
    els.refRolesSource.textContent = reference.roles_source
      ? 'Источник: ' + reference.roles_source
      : '';

    els.refTeamRoles.textContent = '';
    teamRoles.forEach(function (item) {
      var names = [];
      characters.forEach(function (c) {
        var info = combatOf(c.id);
        if (info && info.team_role === item.name_ru && c.name_ru) {
          names.push(c.name_ru);
        }
      });
      els.refTeamRoles.appendChild(
        refCard(item, names.length ? 'Подходят: ' + names.join(', ') : '')
      );
    });
    els.refTeamRolesSource.textContent = [
      reference.team_roles_note || '',
      reference.team_roles_source ? 'Источник: ' + reference.team_roles_source : ''
    ].filter(Boolean).join(' ');

    renderStunMechanics(reference.stun_mechanics || {});
  }

  function renderStunMechanics(stun) {
    if (!els.refStun) {
      return;
    }
    els.refStun.textContent = '';
    els.refStunTitle.textContent = stun.title_ru || 'Механика оглушения';
    if (stun.intro_ru) {
      els.refStun.appendChild(el('p', 'ref-desc', stun.intro_ru));
    }
    var points = Array.isArray(stun.points_ru) ? stun.points_ru : [];
    points.forEach(function (text) {
      els.refStun.appendChild(el('p', 'ref-desc', text));
    });
    if (stun.note_ru) {
      els.refStun.appendChild(el('p', 'ref-fit', stun.note_ru));
    }

    els.refStunSources.textContent = '';
    var sources = Array.isArray(stun.sources) ? stun.sources : [];
    if (!sources.length) {
      return;
    }
    els.refStunSources.appendChild(document.createTextNode('Источники: '));
    sources.forEach(function (item, index) {
      if (index > 0) {
        els.refStunSources.appendChild(document.createTextNode(' · '));
      }
      if (!item || !item.url) {
        return;
      }
      var link = el('a', '', item.name || item.url);
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      els.refStunSources.appendChild(link);
    });
  }

  /* Guides */

  function formatDate(iso) {
    if (typeof iso !== 'string') {
      return '';
    }
    var parts = iso.split('-');
    if (parts.length !== 3) {
      return iso;
    }
    return parts[2] + '.' + parts[1] + '.' + parts[0];
  }

  function guideList() {
    return Object.keys(guides).map(function (key) {
      return guides[key];
    }).filter(function (g) {
      return g && typeof g === 'object';
    });
  }

  function guideMatchesCharacter(g) {
    if (state.guideCharacter === 'all') {
      return true;
    }
    var target = String(canonicalId(state.guideCharacter));
    var ids = Array.isArray(g.character_ids) ? g.character_ids : [];
    return ids.some(function (id) {
      return String(canonicalId(id)) === target;
    });
  }

  function guideMatchesRole(g) {
    if (state.guideRole === 'all') {
      return true;
    }
    var slots = Array.isArray(g.slots) ? g.slots : [];
    var teams = Array.isArray(g.teams) ? g.teams : [];
    if (Array.isArray(g.gifts) && g.gifts.length) {
      return true;
    }
    var groups = [slots].concat(teams.map(function (team) {
      return team && Array.isArray(team.slots) ? team.slots : [];
    }));
    for (var t = 0; t < groups.length; t++) {
      for (var i = 0; i < groups[t].length; i++) {
        if (groups[t][i] && groups[t][i].role_ru === state.guideRole) {
          return true;
        }
      }
    }
    if (state.guideCharacter !== 'all') {
      return roleName(state.guideCharacter) === state.guideRole;
    }
    return false;
  }

  function confidenceLabel(value) {
    if (value === 'video+text') {
      return 'Видео и текст';
    }
    if (value === 'text') {
      return 'Только текст';
    }
    if (value === 'video') {
      return 'Только видео';
    }
    return '';
  }

  function renderGuideSlot(slot) {
    var c = findCharacter(slot.character_id);
    if (!c) {
      return null;
    }
    var item = el('li', 'guide-slot');
    item.appendChild(portrait(c, 'guide-portrait', 52));
    var info = el('div', 'guide-slot-info');
    var head = el('div', 'guide-slot-head');
    head.appendChild(el('span', 'guide-slot-name', nameOf(c)));
    if (slot.role_ru) {
      head.appendChild(el('span', 'guide-slot-role', slot.role_ru));
    }
    info.appendChild(head);
    if (slot.why_ru) {
      info.appendChild(el('p', 'guide-slot-why', slot.why_ru));
    }
    if (slot.gives_ru) {
      info.appendChild(el('p', 'guide-slot-gives', 'Даёт: ' + slot.gives_ru));
    }
    item.appendChild(info);
    return item;
  }

  function renderGuideSlotList(slots) {
    var box = el('ul', 'guide-slots');
    slots.forEach(function (slot) {
      var item = renderGuideSlot(slot);
      if (item) {
        box.appendChild(item);
      }
    });
    return box.children.length ? box : null;
  }

  // Team row: one portrait per slot, name under each portrait.
  function renderGuideTeamRow(slots) {
    var row = el('ul', 'guide-team-row');
    slots.forEach(function (slot) {
      var c = findCharacter(slot.character_id);
      if (!c) {
        return;
      }
      var member = el('li', 'guide-team-member');
      member.appendChild(portrait(c, 'guide-team-portrait', 64));
      member.appendChild(el('span', 'guide-team-name', nameOf(c)));
      row.appendChild(member);
    });
    return row;
  }

  function renderGuideTeam(team) {
    var block = el('div', 'guide-team');
    if (team.title_ru) {
      block.appendChild(el('h4', 'guide-team-title', team.title_ru));
    }
    var slots = Array.isArray(team.slots) ? team.slots : [];
    if (!slots.length) {
      return null;
    }
    block.appendChild(renderGuideTeamRow(slots));
    var list = renderGuideSlotList(slots);
    if (list) {
      block.appendChild(list);
    }
    return block;
  }

  function youtubeVideoId(url) {
    if (typeof url !== 'string') {
      return null;
    }
    var match = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{6,20})/
    );
    return match ? match[1] : null;
  }

  function firstGuideCharacter(g) {
    var slots = Array.isArray(g.slots) ? g.slots : [];
    var i;
    var c = null;
    for (i = 0; i < slots.length; i++) {
      if (slots[i] && slots[i].character_id) {
        c = findCharacter(slots[i].character_id);
        if (c) {
          return c;
        }
      }
    }
    var teamsInGuide = Array.isArray(g.teams) ? g.teams : [];
    for (i = 0; i < teamsInGuide.length; i++) {
      var teamSlots = teamsInGuide[i] && Array.isArray(teamsInGuide[i].slots)
        ? teamsInGuide[i].slots
        : [];
      for (var j = 0; j < teamSlots.length; j++) {
        c = findCharacter(teamSlots[j] && teamSlots[j].character_id);
        if (c) {
          return c;
        }
      }
    }
    var ids = Array.isArray(g.character_ids) ? g.character_ids : [];
    for (i = 0; i < ids.length; i++) {
      c = findCharacter(ids[i]);
      if (c) {
        return c;
      }
    }
    return null;
  }

  // Square cover: local thumbnail by guide id, then first portrait, then placeholder.
  function guideCover(g) {
    var cover = el('span', 'guide-cover');
    cover.setAttribute('aria-hidden', 'true');
    var placeholder = el('span', 'guide-cover-placeholder');
    placeholder.innerHTML =
      '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.6C10.2 4.3 7.6 3.8 4.5 4v13.2c3.1-.2 5.7.3 7.5 1.6 1.8-1.3 4.4-1.8 7.5-1.6V4c-3.1-.2-5.7.3-7.5 1.6Z"/><path d="M12 5.6v13.2"/></svg>';
    cover.appendChild(placeholder);

    var steps = [];
    if (typeof g.cover === 'string' && g.cover) {
      steps.push(versionedUrl(g.cover));
    }
    var first = firstGuideCharacter(g);
    if (first) {
      steps.push(
        typeof first.portrait === 'string' && first.portrait
          ? versionedUrl(first.portrait)
          : versionedUrl('assets/portraits/' + first.id + '.png')
      );
    }
    if (steps.length) {
      var img = el('img', 'guide-cover-img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      var stepIndex = 0;
      var applyStep = function () {
        if (stepIndex >= steps.length) {
          img.remove();
          return;
        }
        img.onerror = function () {
          stepIndex += 1;
          applyStep();
        };
        img.src = steps[stepIndex];
      };
      cover.appendChild(img);
      applyStep();
    }
    return cover;
  }

  function guideSourceLine(g, className) {
    if (!g.source) {
      return null;
    }
    var author = g.source.author || 'Автор уточняется';
    var text = author + (g.source.date ? ' · ' + formatDate(g.source.date) : '');
    if (g.source.url) {
      var link = el('a', className, text);
      link.href = g.source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }
    if (g.source.author) {
      return el('span', className, text);
    }
    return null;
  }

  function renderGuideCard(g) {
    var card = el('article', 'guide-card');
    var title = g.title_ru || 'Название уточняется';

    var open = el('button', 'guide-open');
    open.type = 'button';
    open.setAttribute('aria-label', title);
    open.appendChild(guideCover(g));
    open.appendChild(el('span', 'guide-card-title', title));
    open.addEventListener('click', function () {
      openGuideModal(g, open);
    });
    card.appendChild(open);

    var meta = el('div', 'guide-meta');
    var badge = confidenceLabel(g.confidence);
    if (badge) {
      meta.appendChild(el('span', 'guide-badge', badge));
    }
    var sourceLine = guideSourceLine(g, 'guide-source');
    if (sourceLine) {
      meta.appendChild(sourceLine);
    }
    card.appendChild(meta);
    return card;
  }

  // Full guide body, shown inside the modal.
  function renderGuideDetail(g) {
    var box = el('div', 'guide-detail');
    var title = el('h2', 'guide-modal-title', g.title_ru || 'Название уточняется');
    title.id = 'guide-modal-title';
    box.appendChild(title);

    var meta = el('div', 'guide-modal-meta');
    var badge = confidenceLabel(g.confidence);
    if (badge) {
      meta.appendChild(el('span', 'guide-badge', badge));
    }
    var sourceLine = guideSourceLine(g, 'guide-source');
    if (sourceLine) {
      meta.appendChild(sourceLine);
    }
    box.appendChild(meta);

    if (g.confidence === 'video') {
      box.appendChild(el('p', 'guide-disclaimer', 'Мнение автора одного видео.'));
    }

    if (g.summary_ru) {
      box.appendChild(el('p', 'guide-summary', g.summary_ru));
    }

    var giftRows = Array.isArray(g.gifts) ? g.gifts : [];
    if (giftRows.length) {
      var wrap = el('div', 'gift-table-wrap');
      var table = document.createElement('table');
      table.className = 'gift-table';
      var thead = document.createElement('thead');
      var hrow = document.createElement('tr');
      var th1 = document.createElement('th');
      th1.textContent = 'Персонаж';
      var th2 = document.createElement('th');
      th2.textContent = 'Любимые подарки';
      hrow.appendChild(th1);
      hrow.appendChild(th2);
      thead.appendChild(hrow);
      table.appendChild(thead);
      var tbody = document.createElement('tbody');
      giftRows.forEach(function (row) {
        var c = findCharacter(row.character_id);
        if (!c) {
          return;
        }
        var tr = document.createElement('tr');
        var td1 = document.createElement('td');
        td1.textContent = localizeText(nameOf(c));
        var td2 = document.createElement('td');
        var names = Array.isArray(row.gifts_ru) ? row.gifts_ru : [];
        td2.textContent = names.length
          ? names.map(function (x) { return localizeText(x); }).join(', ')
          : '—';
        tr.appendChild(td1);
        tr.appendChild(td2);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      box.appendChild(wrap);
    }

    var slots = Array.isArray(g.slots) ? g.slots : [];
    var teamsInGuide = Array.isArray(g.teams) ? g.teams : [];
    if (slots.length) {
      // A guide with several teams shows one row per team below.
      if (!teamsInGuide.length) {
        box.appendChild(renderGuideTeamRow(slots));
      }
      var slotBox = renderGuideSlotList(slots);
      if (slotBox) {
        box.appendChild(slotBox);
      }
    }
    teamsInGuide.forEach(function (team) {
      if (!team || typeof team !== 'object') {
        return;
      }
      var block = renderGuideTeam(team);
      if (block) {
        box.appendChild(block);
      }
    });

    var sections = Array.isArray(g.sections) ? g.sections : [];
    sections.forEach(function (section) {
      if (!section || typeof section !== 'object' || !section.title_ru) {
        return;
      }
      var sectionBox = el('div', 'guide-section');
      sectionBox.appendChild(el('h4', 'guide-subtitle', section.title_ru));
      var sectionList = el('ul', 'guide-note-list');
      var items = Array.isArray(section.items_ru) ? section.items_ru : [];
      items.forEach(function (item) {
        sectionList.appendChild(el('li', null, item));
      });
      sectionBox.appendChild(sectionList);
      if (typeof section.image === 'string' && section.image) {
        var sectionImg = el('img', 'guide-section-img');
        sectionImg.src = versionedUrl(section.image);
        sectionImg.alt = typeof section.image_alt_ru === 'string' ? section.image_alt_ru : '';
        sectionImg.loading = 'lazy';
        sectionImg.decoding = 'async';
        sectionBox.appendChild(sectionImg);
        if (typeof section.image_caption_ru === 'string' && section.image_caption_ru) {
          sectionBox.appendChild(el('p', 'guide-section-caption', section.image_caption_ru));
        }
      }
      box.appendChild(sectionBox);
    });

    var notes = Array.isArray(g.notes_ru) ? g.notes_ru : [];
    if (notes.length) {
      var noteBox = el('div', 'guide-notes');
      noteBox.appendChild(el('h4', 'guide-subtitle', 'Заметки'));
      var noteList = el('ul', 'guide-note-list');
      notes.forEach(function (note) {
        noteList.appendChild(el('li', null, note));
      });
      noteBox.appendChild(noteList);
      box.appendChild(noteBox);
    }

    if (g.updated_at) {
      box.appendChild(el('p', 'guide-updated', 'Обновлено: ' + formatDate(g.updated_at)));
    }
    return box;
  }

  function openGuideModal(g, trigger) {
    if (!els.guideModal || !els.guideModalBody) {
      return;
    }
    guideModalReturnFocus = trigger || document.activeElement;
    els.guideModalBody.textContent = '';
    els.guideModalBody.appendChild(renderGuideDetail(g));
    els.guideModal.hidden = false;
    document.body.classList.add('modal-open');
    var panel = els.guideModal.querySelector('.guide-modal-panel');
    if (panel) {
      panel.scrollTop = 0;
    }
    if (els.guideModalClose) {
      els.guideModalClose.focus();
    }
  }

  function closeGuideModal() {
    if (!els.guideModal || els.guideModal.hidden) {
      return;
    }
    els.guideModal.hidden = true;
    document.body.classList.remove('modal-open');
    if (guideModalReturnFocus && guideModalReturnFocus.isConnected) {
      guideModalReturnFocus.focus();
    }
    guideModalReturnFocus = null;
  }

  function sortGuides(list) {
    var direction = state.guideSort === 'old' ? 1 : -1;
    return list
      .map(function (g, index) {
        return { guide: g, index: index };
      })
      .sort(function (a, b) {
        var da = a.guide.source && a.guide.source.date ? String(a.guide.source.date) : '';
        var db = b.guide.source && b.guide.source.date ? String(b.guide.source.date) : '';
        if (da === '' && db === '') {
          return a.index - b.index;
        }
        if (da === '') {
          return 1;
        }
        if (db === '') {
          return -1;
        }
        if (da !== db) {
          return (da < db ? -1 : 1) * direction;
        }
        return a.index - b.index;
      })
      .map(function (item) {
        return item.guide;
      });
  }

  function renderGuides() {
    if (!els.guidesList || !els.guideCount) {
      return;
    }
    var found = sortGuides(
      guideList().filter(function (g) {
        return guideMatchesCharacter(g) && guideMatchesRole(g);
      })
    );
    els.guideCount.textContent = 'Найдено: ' + found.length;
    els.guidesList.textContent = '';
    if (found.length === 0) {
      els.guidesList.appendChild(el('p', 'empty', 'Гайдов не найдено'));
      return;
    }
    found.forEach(function (g) {
      els.guidesList.appendChild(renderGuideCard(g));
    });
  }

  function fillGuideFilters() {
    if (els.guideCharacter) {
      characters.forEach(function (c) {
        if (!c.name_ru || isVariant(c)) {
          return;
        }
        var opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = c.card_name_ru || c.name_ru;
        els.guideCharacter.appendChild(opt);
      });
    }
    if (els.guideRole) {
      GUIDE_ROLES.forEach(function (role) {
        var opt = document.createElement('option');
        opt.value = role;
        opt.textContent = role;
        els.guideRole.appendChild(opt);
      });
    }
  }

  /* Hero guides */

  function heroGuideCharacterMap() {
    var map = {};
    (Array.isArray(heroGuidesData.characters) ? heroGuidesData.characters : []).forEach(function (hg) {
      var c = null;
      var nameRu = (hg.name_ru || '').trim();
      var nameEn = (hg.name_en || '').trim().toLowerCase();
      for (var i = 0; i < characters.length; i++) {
        if (nameRu && characters[i].name_ru === nameRu) {
          c = characters[i];
          break;
        }
      }
      if (!c && nameEn) {
        for (var j = 0; j < characters.length; j++) {
          if ((characters[j].name_en || '').trim().toLowerCase() === nameEn) {
            c = characters[j];
            break;
          }
        }
      }
      if (c) {
        map[String(c.id)] = { hero: hg, character: c };
      }
    });
    return map;
  }

  function openHeroInfoModal(payload, trigger) {
    if (!els.heroInfoModal || !els.heroInfoModalBody) {
      return;
    }
    heroInfoReturnFocus = trigger || document.activeElement;
    els.heroInfoModalBody.textContent = '';
    var title = el('h2', 'hero-info-title', payload.title || 'Информация');
    title.id = 'hero-info-title';
    els.heroInfoModalBody.appendChild(title);
    if (payload.en) {
      els.heroInfoModalBody.appendChild(el('p', 'hero-info-en', payload.en));
    }
    if (payload.note) {
      els.heroInfoModalBody.appendChild(el('p', 'hero-info-note', payload.note));
    }
    if (payload.lore) {
      els.heroInfoModalBody.appendChild(el('p', 'hero-info-lore', payload.lore));
    }
    if (payload.src) {
      var img = el('img', 'hero-info-image');
      img.src = versionedUrl(payload.src);
      img.alt = payload.title || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      els.heroInfoModalBody.appendChild(img);
    }
    if (Array.isArray(payload.pieces) && payload.pieces.length) {
      var captions = ['Голова', 'Шея', 'Вспомогательное оружие', 'Аксессуар'];
      var piecesWrap = el('div', 'hero-info-pieces');
      for (var pi = 0; pi < payload.pieces.length; pi++) {
        var piece = el('div', 'hero-info-piece');
        var pieceImg = el('img', 'hero-info-piece-img');
        pieceImg.src = versionedUrl(payload.pieces[pi]);
        pieceImg.alt = captions[pi] || ('Предмет ' + (pi + 1));
        pieceImg.loading = 'lazy';
        pieceImg.decoding = 'async';
        piece.appendChild(pieceImg);
        piece.appendChild(el('div', 'hero-info-piece-caption', captions[pi] || ('Предмет ' + (pi + 1))));
        piecesWrap.appendChild(piece);
      }
      els.heroInfoModalBody.appendChild(piecesWrap);
    }
    els.heroInfoModal.hidden = false;
    document.body.classList.add('modal-open');
    if (els.heroInfoModalClose) {
      els.heroInfoModalClose.focus();
    }
  }

  function closeHeroInfoModal() {
    if (!els.heroInfoModal || els.heroInfoModal.hidden) {
      return;
    }
    els.heroInfoModal.hidden = true;
    if (!els.guideModal || els.guideModal.hidden) {
      document.body.classList.remove('modal-open');
    }
    if (heroInfoReturnFocus && heroInfoReturnFocus.isConnected) {
      heroInfoReturnFocus.focus();
    }
    heroInfoReturnFocus = null;
  }

  function heroArtButton(src, alt, className, payload) {
    var btn = el('button', 'hero-art-btn ' + (className || ''));
    btn.type = 'button';
    btn.setAttribute('aria-label', payload && payload.title ? ('Открыть: ' + payload.title) : alt);
    var img = el('img', 'hero-art-img');
    img.src = src;
    img.alt = alt || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    btn.appendChild(img);
    btn.addEventListener('click', function () {
      openHeroInfoModal(payload, btn);
    });
    return btn;
  }

  function heroGuideRow(label, valueRu, valueEn, artNode) {
    var row = el('div', 'hero-guide-row');
    var text = el('div', 'hero-guide-row-text');
    text.appendChild(el('div', 'hero-guide-label', label));
    text.appendChild(el('div', 'hero-guide-value', valueRu || '—'));
    if (valueEn) {
      text.appendChild(el('div', 'hero-guide-sub', valueEn));
    }
    row.appendChild(text);
    if (artNode) {
      var art = el('div', 'hero-guide-row-art');
      art.appendChild(artNode);
      row.appendChild(art);
    }
    return row;
  }

  function heroInsigniaArt(hg) {
    var slug = (hg.insignia_slug || '').trim();
    var rawSrc = 'assets/hero-guides/set-' + slug + '.webp';
    var rawPieces = [];
    for (var i = 1; i <= 4; i++) {
      rawPieces.push('assets/hero-guides/pieces/' + slug + '-' + i + '.webp');
    }
    var title = hg.insignia_ru || 'Инсигния';
    return heroArtButton(versionedUrl(rawSrc), title, 'hero-art-btn--insignia-set', {
      title: title,
      en: hg.insignia_en || '',
      note: 'Бонус комплекта (4 предмета): ' + (hg.insignia_bonus_ru || ''),
      lore: hg.insignia_lore_ru || '',
      src: rawSrc,
      pieces: rawPieces
    });
  }

  function heroCatalystArt(hg) {
    var wrap = el('div', 'hero-catalyst-row');
    var listRu = Array.isArray(hg.catalysts_ru) ? hg.catalysts_ru : [];
    var listEn = Array.isArray(hg.catalysts_en) ? hg.catalysts_en : [];
    for (var i = 0; i < listRu.length; i++) {
      (function (index) {
        var src = versionedUrl('assets/hero-guides/' + hg.slug + '-cat' + (index + 1) + '.webp');
        var ru = listRu[index] || '';
        var en = listEn[index] || '';
        wrap.appendChild(heroArtButton(src, ru, 'hero-art-btn--catalyst', {
          title: ru,
          en: en,
          note: 'Катализатор реактора',
          src: src
        }));
      })(i);
    }
    return wrap;
  }

  function renderHeroGuideCard(hg, c) {
    var card = el('article', 'hero-guide-card');
    var head = el('div', 'hero-guide-card-head');
    if (c) {
      head.appendChild(portrait(c, 'hero-guide-portrait', 72));
    } else {
      var ph = el('div', 'hero-guide-portrait hero-guide-portrait--empty');
      ph.setAttribute('aria-hidden', 'true');
      head.appendChild(ph);
    }
    var titleBox = el('div', 'hero-guide-titlebox');
    titleBox.appendChild(el('div', 'hero-guide-stars', (hg.stars || 4) + '★'));
    titleBox.appendChild(el('h3', 'hero-guide-name', hg.name_ru || 'Имя уточняется'));
    if (hg.name_en) {
      titleBox.appendChild(el('div', 'hero-guide-name-en', hg.name_en));
    }
    if (hg.line_ru) {
      titleBox.appendChild(el('div', 'hero-guide-line', hg.line_ru));
    }
    head.appendChild(titleBox);
    card.appendChild(head);

    var body = el('div', 'hero-guide-body');
    var motifSrc = versionedUrl('assets/hero-guides/' + hg.slug + '-motif.webp');
    body.appendChild(heroGuideRow('Мотив', hg.motif_ru, hg.motif_en,
      heroArtButton(motifSrc, hg.motif_ru || 'Мотив', 'hero-art-btn--motif', {
        title: hg.motif_ru || 'Мотив', en: hg.motif_en || '', note: 'Мотив', src: motifSrc
      })
    ));

    var insigniaLabel = 'Инсигнии · ' + (hg.insignia_count || 4) + ' предмета';
    var insigniaRow = heroGuideRow(insigniaLabel, hg.insignia_ru, hg.insignia_en, heroInsigniaArt(hg));
    if (hg.insignia_bonus_ru) {
      var bonusText = insigniaRow.querySelector('.hero-guide-row-text');
      if (bonusText) {
        var bonus = el('p', 'hero-guide-insignia-bonus');
        bonus.appendChild(el('span', 'hero-guide-insignia-bonus-label', 'Бонус комплекта (4 предмета):'));
        bonus.appendChild(document.createTextNode(' ' + hg.insignia_bonus_ru));
        bonusText.appendChild(bonus);
      }
    }
    body.appendChild(insigniaRow);

    var epSrc = versionedUrl('assets/hero-guides/' + hg.slug + '-epiphany.webp');
    body.appendChild(heroGuideRow('Озарение', hg.epiphany_ru, hg.epiphany_en,
      heroArtButton(epSrc, hg.epiphany_ru || 'Озарение', 'hero-art-btn--epiphany', {
        title: hg.epiphany_ru || 'Озарение', en: hg.epiphany_en || '', note: 'Озарение', src: epSrc
      })
    ));

    var catRu = Array.isArray(hg.catalysts_ru) ? hg.catalysts_ru.join(' + ') : '';
    var catEn = Array.isArray(hg.catalysts_en) ? hg.catalysts_en.join(' + ') : '';
    body.appendChild(heroGuideRow('Катализаторы · реактор', catRu, catEn, heroCatalystArt(hg)));

    body.appendChild(heroGuideRow('Что качать', hg.priority_ru, '', null));
    body.appendChild(heroGuideRow('Как играть', hg.how_to_play_ru, '', null));
    card.appendChild(body);
    return card;
  }

  function renderHeroGuidePlaceholder(c) {
    var card = el('article', 'hero-guide-card hero-guide-card--empty');
    var head = el('div', 'hero-guide-card-head');
    var img = portrait(c, 'hero-guide-portrait', 56);
    head.appendChild(img);
    var titleBox = el('div', 'hero-guide-titlebox');
    titleBox.appendChild(el('div', 'hero-guide-stars', stars(c.rarity)));
    titleBox.appendChild(el('h3', 'hero-guide-name', c.card_name_ru || nameOf(c)));
    if (c.name_en) {
      titleBox.appendChild(el('div', 'hero-guide-name-en', c.name_en));
    }
    var forms = Array.isArray(c.forms) ? c.forms : null;
    if (forms && forms.length > 1) {
      var switcher = el('div', 'portrait-switcher');
      forms.forEach(function (f, idx) {
        var btn = el('button', 'portrait-switch-btn' + (idx === 0 ? ' is-active' : ''), f.gender_ru || f.name_ru || '');
        btn.type = 'button';
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          img.src = versionedUrl(f.portrait);
          var bs = switcher.querySelectorAll('.portrait-switch-btn');
          for (var i = 0; i < bs.length; i++) {
            bs[i].classList.toggle('is-active', i === idx);
          }
        });
        switcher.appendChild(btn);
      });
      titleBox.appendChild(switcher);
    }
    head.appendChild(titleBox);
    card.appendChild(head);
    card.appendChild(el('p', 'hero-guide-empty-label', 'Гайд пока не готов'));
    return card;
  }

  function renderHeroGuideGeneral() {
    if (!els.heroGuidesGeneral) {
      return;
    }
    els.heroGuidesGeneral.textContent = '';
    var blocks = Array.isArray(heroGuidesData.general) ? heroGuidesData.general : [];
    blocks.forEach(function (block) {
      if (!block || typeof block !== 'object') {
        return;
      }
      var panel = el('div', 'hero-general');
      var head = el('div', 'hero-general-head');
      head.appendChild(el('h3', 'hero-general-title', block.title_ru || 'Где всё найти'));
      if (block.subtitle_ru) {
        head.appendChild(el('p', 'hero-general-sub muted', block.subtitle_ru));
      }
      panel.appendChild(head);
      var list = el('ol', 'hero-general-list');
      var items = Array.isArray(block.items) ? block.items : [];
      items.forEach(function (item) {
        if (!item) {
          return;
        }
        var li = el('li', 'hero-general-item');
        var num = el('span', 'hero-general-num', item.num || '');
        li.appendChild(num);
        var textBox = el('div', 'hero-general-text');
        textBox.appendChild(el('div', 'hero-general-item-title', item.title_ru || ''));
        textBox.appendChild(el('p', 'hero-general-item-text', item.text_ru || ''));
        li.appendChild(textBox);
        list.appendChild(li);
      });
      panel.appendChild(list);
      els.heroGuidesGeneral.appendChild(panel);
    });
  }

  function renderHeroGuides() {
    if (!els.heroGuidesList) {
      return;
    }
    els.heroGuidesList.textContent = '';
    var map = heroGuideCharacterMap();
    var guidesList = Array.isArray(heroGuidesData.characters) ? heroGuidesData.characters : [];

    // Render guides in source order.
    guidesList.forEach(function (hg) {
      var c = null;
      var nameRu = (hg.name_ru || '').trim();
      var nameEn = (hg.name_en || '').trim().toLowerCase();
      for (var i = 0; i < characters.length; i++) {
        if (nameRu && characters[i].name_ru === nameRu) { c = characters[i]; break; }
      }
      if (!c && nameEn) {
        for (var j = 0; j < characters.length; j++) {
          if ((characters[j].name_en || '').trim().toLowerCase() === nameEn) { c = characters[j]; break; }
        }
      }
      if (state.guideCharacter !== 'all' && (!c || String(canonicalId(c.id)) !== String(canonicalId(state.guideCharacter)))) {
        return;
      }
      els.heroGuidesList.appendChild(renderHeroGuideCard(hg, c));
    });

    // Placeholders for characters without a hero guide, as a compact grid.
    var missing = [];
    characters.forEach(function (c) {
      if (isVariant(c)) {
        return;
      }
      if (map[String(canonicalId(c.id))]) {
        return;
      }
      if (state.guideCharacter !== 'all' && String(canonicalId(c.id)) !== String(canonicalId(state.guideCharacter))) {
        return;
      }
      missing.push(c);
    });
    if (missing.length) {
      var missingWrap = el('div', 'hero-guide-missing');
      missingWrap.appendChild(el('h3', 'hero-guide-missing-title', 'Гайды пока не готовы'));
      var missingGrid = el('div', 'hero-guide-missing-grid');
      missing.forEach(function (c) {
        missingGrid.appendChild(renderHeroGuidePlaceholder(c));
      });
      missingWrap.appendChild(missingGrid);
      els.heroGuidesList.appendChild(missingWrap);
    }

    renderHeroGuideGeneral();
    if (els.heroGuidesGeneral) {
      els.heroGuidesGeneral.hidden = state.guideCharacter !== 'all';
    }
  }

  /* Tabs */

  function renderBadges() {
    els.sidebarRoster.textContent = 'Мой ростер: ' + owned.length;
    els.rosterBadge.textContent = 'Ростер: ' + owned.length;
  }

  function setTab(tab) {
    closeGuideModal();
    activeTab = tab;
    currentDetail = null;
    els.detail.hidden = true;
    els.viewCharacters.hidden = tab !== 'characters';
    els.viewTeams.hidden = tab !== 'teams';
    els.viewReference.hidden = tab !== 'reference';
    if (els.viewGuides) {
      els.viewGuides.hidden = tab !== 'guides';
    }
    if (els.viewHeroes) {
      els.viewHeroes.hidden = tab !== 'heroes';
    }

    els.tabCharacters.classList.toggle('is-active', tab === 'characters');
    els.tabTeams.classList.toggle('is-active', tab === 'teams');
    els.tabReference.classList.toggle('is-active', tab === 'reference');
    if (els.tabGuides) {
      els.tabGuides.classList.toggle('is-active', tab === 'guides');
    }
    if (els.tabHeroes) {
      els.tabHeroes.classList.toggle('is-active', tab === 'heroes');
    }

    els.filtersToggle.hidden = tab !== 'characters';
    els.filters.hidden = tab !== 'characters';

    if (tab === 'characters') {
      renderList();
    } else if (tab === 'teams') {
      renderTeam();
      renderTeams();
      renderPick();
    } else if (tab === 'heroes') {
      renderHeroGuides();
    } else if (tab === 'guides') {
      renderGuides();
    } else {
      renderReference();
    }
    window.scrollTo(0, 0);
  }

  function refreshAll() {
    renderBadges();
    renderList();
    renderTeam();
    renderTeams();
    renderPick();
    renderHeroGuides();
    renderGuides();
    if (currentDetail) {
      renderDetail(currentDetail);
    }
  }

  function init() {
    fillSelect(els.element, uniqueValues('element_ru'));
    fillSelect(els.role, uniqueValues('identity_ru'));
    fillSelect(els.style, COMBAT_STYLES);
    fillGuideFilters();

    var searchTimer = null;
    els.search.addEventListener('input', function () {
      state.query = els.search.value;
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
      if (activeTab !== 'characters') {
        setTab('characters');
        return;
      }
      searchTimer = setTimeout(function () {
        searchTimer = null;
        renderList();
      }, 150);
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
    els.style.addEventListener('change', function () {
      state.style = els.style.value;
      renderList();
    });

    els.filtersToggle.addEventListener('click', function () {
      var open = els.filters.hidden;
      els.filters.hidden = !open;
      els.filtersToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    els.tabCharacters.addEventListener('click', function () {
      setTab('characters');
    });
    els.tabTeams.addEventListener('click', function () {
      setTab('teams');
    });
    els.tabReference.addEventListener('click', function () {
      setTab('reference');
    });
    if (els.tabGuides) {
      els.tabGuides.addEventListener('click', function () {
        setTab('guides');
      });
    }
    if (els.tabHeroes) {
      els.tabHeroes.addEventListener('click', function () {
        setTab('heroes');
      });
    }
    if (els.guideCharacter) {
      els.guideCharacter.addEventListener('change', function () {
        state.guideCharacter = els.guideCharacter.value;
        renderHeroGuides();
        renderGuides();
      });
    }
    if (els.guideRole) {
      els.guideRole.addEventListener('change', function () {
        state.guideRole = els.guideRole.value;
        renderGuides();
      });
    }
    if (els.guideSort) {
      els.guideSort.addEventListener('change', function () {
        state.guideSort = els.guideSort.value === 'old' ? 'old' : 'new';
        renderGuides();
      });
    }
    if (els.guideModalClose) {
      els.guideModalClose.addEventListener('click', closeGuideModal);
    }
    if (els.guideModal) {
      var backdrop = els.guideModal.querySelector('[data-guide-close]');
      if (backdrop) {
        backdrop.addEventListener('click', closeGuideModal);
      }
    }
    if (els.heroInfoModalClose) {
      els.heroInfoModalClose.addEventListener('click', closeHeroInfoModal);
    }
    if (els.heroInfoModal) {
      var heroBackdrop = els.heroInfoModal.querySelector('[data-hero-info-close]');
      if (heroBackdrop) {
        heroBackdrop.addEventListener('click', closeHeroInfoModal);
      }
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeGuideModal();
        closeHeroInfoModal();
      }
    });

    els.teamClear.addEventListener('click', clearTeam);

    els.pickTeam.addEventListener('click', function () {
      suggestion = bestTeam();
      renderPick();
    });

    refreshAll();
    setTab('characters');
  }

  init();
})();
