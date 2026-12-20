# Источники

## Silver Palace
- Game8, список персонажей: https://game8.co/games/Silver-Palace/archives/648085
- Red Rose Wiki: https://redrose.wiki
- Red Rose Files (дамп данных, сырые URL): https://files.redrose.wiki/p/grouped/
- Клиент данных Red Rose, GPL-3.0: https://github.com/redrose-wiki/data-package
- Официальный русский сайт: https://silverpalace.elementagames.com/ru-ru/home
- https://silverpalace.site/database — вторичный источник, для терминов не проверен, ничего из него не взято.

## Русские данные Silver Palace (подтверждено 20.12.2026)
Основной источник русского текста — вики DonatMania по Silver Palace: https://donatmania.com/wiki/silver-palace .
Текст на вики взят из официального русского клиента, версия игры 1.0, страницы обновлены 2026-12-15.
Проверка: русский текст в `data/silver-palace/characters.json` совпадает со страницами вики (сверено на https://donatmania.com/wiki/silver-palace/characters/morgane).

Страницы:
- Список персонажей: https://donatmania.com/wiki/silver-palace/characters
- Страницы персонажей: https://donatmania.com/wiki/silver-palace/characters/<slug> , слаги — munin, hugin, cinderella, gratia, rex, red-rose, cynthia-ii, morgane, tinsley, firtho, alf, grimm, lorin, argos, bentham, captain-kaboom, skink, cordelia, susan, feys, gucia.
- Элементы и бой: https://donatmania.com/wiki/silver-palace/elements
- Мотивы: https://donatmania.com/wiki/silver-palace/motives
- Откровения: https://donatmania.com/wiki/silver-palace/revelations
- Об игре: https://donatmania.com/wiki/silver-palace/about
- Статья о названиях русского клиента: https://donatmania.com/blog/silver-palace-russkij-yazyk — как клиент называет разделы, элементы, выстрелы, унции и прообразы.

Что покрыто:
- Каждый персонаж: русское имя, элемент, роль, стиль боя и все 5 навыков (русское название и русское описание). Поля `name_ru`, `element_ru`, `identity_ru`, `battle_style_ru`, `skills_ru`, плюс `source` и `source_url`.
- Роли, стили боя, эффекты резонанса и названия разделов игры: `data/silver-palace/localization.json`, блоки `terms` и `client_terms`.

Как забирать текст: обычный `curl` с User-Agent браузера отдаёт 200 и полный текст, капчи нет. Скрипт: `scripts/refresh_donatmania_ru.py`.

Red Rose Wiki и files.redrose.wiki русского текста не содержат: там только en, zh, zhtw, ja и ko. Поэтому основной русский источник — donatmania.com.
