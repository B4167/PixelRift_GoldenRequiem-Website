# Архитектура

## Как запускается

`index.html` — единственная точка входа. CSS и JS подключены обычными тегами,
без сборщика, без модулей, без внешних CDN. Порядок подключения критичен:
файлы обмениваются глобальными именами.

```text
src/i18n/core.js и словари → манифест и загрузчик ресурсов
src/legacy/data.js → game.js → stands.js → asset-pack.js → golden-media.js → canon.js
src/journey.js → src/legacy/resonance.js → src/front.js → src/screens.js → src/book.js
```

[Языки](LOCALIZATION.md) работают через обычные скрипты. При первом запуске после загрузки показывается выбор языка. Язык хранится глобально в pixel-rift-front-preferences. Настройки звука и изображения переходят в S.settings при выборе первого бойца.


## Основные глобальные имена

| Имя | Где объявлено | Назначение |
| --- | --- | --- |
| `VARIANTS`, `MULT`, `WORLDS`, `ROWS`, `DATA`, `START` | `data.js` | справочники игры |
| `S` | `game.js` | текущее сохранение (юниты, команда, деньги, статистика, настройки) |
| `B` | `game.js` | текущий бой (стороны `a` и `b`, раунд) |
| `page`, `world`, `group`, `speed` | `game.js` | навигация и скорость боя |
| `mk`, `initial`, `valid`, `save`, `add`, `owned`, `combat`, `prepare`, `start`, `tick`, `finish`, `hit`, `skill`, `ultimate`, `act` | `game.js` | игровое ядро |
| `DIO_SHEET` | `assets.js` | спрайт-лист DIO |
| `STANDS`, `ULT` | `stands.js` | стенды и ультимейты |
| `RIFT_PACK` | `asset-pack.js` | атласы VFX, звуки, окружение |
| `GOLDEN_MEDIA` | `golden-media.js` | изображения и музыка |
| `CANON` | `canon.js` | профили JoJo |
| `HERO_LOOK` | `golden-art.js` | внешний вид бойцов |
| `window.RiftMedia` | `resonance.js` | загрузка и воспроизведение медиа, звуки, музыка |

## Данные и сохранения

- Сохранение — `localStorage`, ключ `pixel-rift-classic-v2`, резервная копия
  `pixel-rift-classic-v2-backup`. Схема 2. Формат не менялся.
- Экспорт и импорт — JSON через настройки.
- Персонажи и способности описаны прямо в JavaScript (`data.js`, `canon.js`, `stands.js`),
  отдельного каталога данных нет.

## Ресурсы

Во время обычной игры ресурсы читаются из `assets/` через `assets/manifest.js` и `assets/loader.js`; большие Base64-объекты больше не обязательны. `asset-pack.js`, `golden-media.js` и `assets.js` сохраняют прежние глобальные имена как совместимые обёртки. `assets/private/` подключается только через игнорируемый `index.local.html`. Отсутствующие приватные материалы используют fallback. `tools/bundle.py` создаёт Base64 только в игнорируемом `dist/`.

## Инструменты и тесты

| Файл | Назначение | Ограничения |
| --- | --- | --- |
| `tools/bundle.py` | собирает `PixelRift_GoldenRequiem.html` из `index.html`, встраивая CSS и JS | работает, пути относительные; на Windows проверено |
| `tools/build_assets.py` | пересобирает `assets/` и `manifest.json` из исходных архивов | жёстко привязан к `/mnt/data` и старой структуре, **перезаписывает ресурсы** — не запускать |
| `tools/build_golden.py` | пересобирает `assets/golden/` из `/mnt/data` | то же, не запускать |
| `tests/smoke_test.mjs` | актуальный смоук-тест: Node.js + установленный Chrome через DevTools, без npm | изолированный профиль в `%TEMP%`, артефакты в `tests/artifacts/`; код возврата 0 при успехе |
| `tests/golden_test.py` | архивный e2e-прогон в Playwright | требует Playwright и `/usr/bin/chromium` (Linux), на Windows не запускается как есть; пишет `test_*.png` и `TEST_REPORT.json` в корень |

## Размер и ограничения

- `game.js` и `resonance.js` используют общие глобальные имена. Порядок их загрузки важен.
- Автономная HTML-сборка встраивает CSS, JS и файлы из манифеста; в обычном запуске они читаются отдельно.

## Что сознательно не сделано

Каталоги `src/core`, `src/battle`, `src/interface`, `data/`, `assets/characters`, `assets/stands`
и подобные **не создавались**: они появятся, когда в них будет реальный код и ресурсы.
Пустые заготовки только запутывают агентов.
