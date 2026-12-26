# Гайды на героев Silver Palace

Раздел «Гайды на героев» показывает 12 карточек сборок 4★ из гайдов @lamills._ и 9 заглушек для персонажей, по которым гайда ещё нет.

## Файлы

- `data/silver-palace/hero-guides.json` — исходные данные (источник, общие шаги, 12 героев).
- `site/data/hero-guides.js` — копия для сайта, генерируется скриптом.
- `scripts/build_hero_guides.py` — проверяет данные, проверяет файлы арта и собирает `site/data/hero-guides.js`.

## Как обновить сайт

1. Измените `data/silver-palace/hero-guides.json`.
2. Запустите `python3 scripts/build_hero_guides.py`.
3. Скрипт проверит, что каждый герой есть в `data/silver-palace/characters.json` (по `name_ru`, затем `name_en`), выведет персонажей без гайда и запишет `site/data/hero-guides.js`.
4. Проверьте локализацию: `python3 scripts/check_ru_localization.py`.

## Как добавить нового героя

Добавьте запись в массив `characters` файла `data/silver-palace/hero-guides.json`. Обязательные поля:

- `num` — номер карточки (например, `"13"`);
- `name_ru`, `name_en` — имена, как в `characters.json`;
- `slug` — имя файлов арта в `site/assets/hero-guides/` (`<slug>-motif.webp` и т.д.);
- `stars`, `line_ru`;
- `motif_ru`, `motif_en`;
- `insignia_ru`, `insignia_en`, `insignia_count`;
- `insignia_slug` — slug of the implement set (shared icon and piece paths);
- `insignia_bonus_ru` — official set bonus text from sp.encore.moe (RU), verbatim;
- `insignia_lore_ru` — official set flavor text from sp.encore.moe (RU), verbatim;
- `epiphany_ru`, `epiphany_en`;
- `catalysts_ru`, `catalysts_en`;
- `priority_ru`, `how_to_play_ru`.

После этого запустите `python3 scripts/build_hero_guides.py` и `python3 scripts/fetch_hero_icons.py`. Портрет берётся из `site/assets/portraits` по совпадению имени с `characters.json`.

## Иконки набора инсигний

Карточка героя показывает один значок набора `set-<insignia_slug>.webp` вместо четырёх обрезков. Бонус комплекта `insignia_bonus_ru` выводится на карточке под названием набора, а при нажатии на значок открывается модальное окно с бонусом, лором `insignia_lore_ru` и четырьмя официальными иконками предметов `pieces/<insignia_slug>-1..4.webp` (подписи: «Голова», «Шея», «Вспомогательное оружие», «Аксессуар»).

Источники:

- бонус и лор, а также иконки четырёх предметов берутся из официальной базы sp.encore.moe (RU, игра 1.0.1.0);
- значок набора берётся из игровых ассетов hakosilverpalace.com (`https://hakosilverpalace.com/art/ts/sets/<slug>.webp`), для `flora-and-fate` используется официальная иконка головного предмета из sp.encore.moe, так как отдельной карточки набора нет.

## Иконки предметов

Иконки берутся с вики Silver Palace (прозрачный RGBA webp):

- implements: `https://www.silverpalace-wiki.wiki/items/implements`
- motives: `https://www.silverpalace-wiki.wiki/items/motives`
- epiphanies: `https://www.silverpalace-wiki.wiki/items/epiphanies`
- catalysts: `https://www.silverpalace-wiki.wiki/items/catalysts`

После добавления героя запустите:

```
python3 scripts/fetch_hero_icons.py
```

Скрипт прочитает имена из `hero-guides.json`, найдёт URL иконок на вики и скачает их в `site/assets/hero-guides/` под существующими именами (`<slug>-motif.webp`, `<slug>-ins1..4.webp`, `<slug>-epiphany.webp`, `<slug>-cat1..N.webp`). Источники записываются в `site/assets/hero-guides/icon-sources.json`. Если иконка не найдена, скрипт сообщает об этом и сохраняет постерную обрезку как запасной вариант.

Приоритет источников для insignia и catalysts:

- `ins1..4` и `cat1..N` берутся из постерных обрезок (они уже есть в `site/assets/hero-guides/`), если файлы присутствуют — скрипт их не перезаписывает. На вики у набора один значок на весь сет, а постер даёт 4 разных предмета; именно постерные обрезки показываются в карточке.
- Значок набора с вики (прозрачный RGBA) записывается в `icon-sources.json` как `insignia` (set emblem) и используется только если постерных обрезок нет (запасной вариант).
- Катализаторы: если постерная обрезка `catN` есть, используется она; иначе иконка по типу (omni/fulmen/ignis/gravitas) с вики по имени катализатора.
- Мотивы с вики отсутствуют для 5 героев (Adolescence, Would-Be Adult, Duplicity, Sleeping Beauty, Snow White) — остаётся постерная обрезка, у которой удаляется светлая подложка (яркие пиксели делаются прозрачными).

## Заглушки

Если персонажа нет в `hero-guides.json`, сайт показывает карточку «Гайд пока не готов» без выдуманного текста. В карточке указаны места в игре, где можно собрать информацию:

- меню «Симуляция»: вкладка открывается после «Умственного прорыва: I», для теста нужна репутация 20;
- фарм комплекта: «Повестка дня» → испытания детектива → «Ревизия инсигний»;
- реактор: «Напарники» → «Настроить реактор».

## Версия сборки (cache busting)

Телефоны кэшируют стили, скрипты и картинки по URL. Чтобы после деплоя телефон всегда брал свежие файлы, в `site/index.html` есть метка сборки `window.BUILD` и параметр `?v=...` у локальных ресурсов (`style.css`, `app.js`, `data/*.js`, картинки героев).

Перед коммитом изменений сайта запустите:

```
python3 scripts/bump_build.py
```

Скрипт берёт короткий sha текущего коммита (`git rev-parse --short HEAD`), записывает его в `window.BUILD` и проставляет `?v=<sha>` у всех локальных `src`/`href` в `site/index.html`. Кроме того, скрипт копирует все `*.webp` из `site/assets/hero-guides/` в каталог `site/assets/hero-guides/<sha>/` и удаляет старые каталоги с коротким hex-именем, чтобы в репозитории оставался только один каталог сборки. В `site/app.js` функция `versionedUrl()` строит путь `assets/hero-guides/<BUILD>/<file>.webp` для картинок героев (без параметра запроса, чтобы кэши, ключом которых служит путь, не отдавали старые файлы) и добавляет `?v=<sha>` ко всем остальным локальным URL (портреты, роли, стили, скрипты, данные). Если `window.BUILD` не задан, URL остаются без параметра — они продолжают работать.

## Источник

Текст переписан с гайдов @lamills._ (Telegram «Склеп Миллса»), Silver Palace Сборки 1.0. Постеры не хранятся в репозитории.
CSS