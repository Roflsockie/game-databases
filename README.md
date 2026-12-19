# game-databases

Публичные базы данных игр с русскими названиями и статическим сайтом.

## Silver Palace

Сайт: https://roflsockie.github.io/game-databases/

- Персонажи: 15 играбельных, русские имена из русских источников.
- Поиск, фильтры по редкости, элементу и роли, страница персонажа с навыками.
- Конструктор команды из 4 персонажей.

## Обновление данных

Данные берутся из дампа Red Rose Files (redrose.wiki). Запуск:

```
python3 scripts/fetch_silver_palace.py
```

Скрипт обновляет `data/silver-palace/characters.json` и `site/data/silver-palace.js`. Расписание: GitHub Actions раз в сутки в 03:00 UTC. Описание источников: `docs/SOURCES.md`, план: `docs/PLAN.md`, словарь: `docs/TRANSLATIONS.md`.

## Другие игры

Пока нет.
