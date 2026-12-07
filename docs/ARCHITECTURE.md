# Архитектура

## Как запускается

`index.html` — единственная точка входа. CSS и JS подключены обычными тегами,
без сборщика, без модулей, без внешних CDN. Порядок подключения критичен:
файлы обмениваются глобальными именами.

```text
1. src/legacy/data.js         справочники: варианты, множители, миры, данные, стартовые наборы
2. src/legacy/game.js         ядро: состояние, сохранения, инвентарь, слияния, бой, отрисовка
3. src/legacy/assets.js       DIO_SHEET (Base64-спрайт-лист DIO)
4. src/legacy/stands.js       стенды, ультимейты, хореография атак
5. src/legacy/asset-pack.js   RIFT_PACK (Base64: VFX-атласы, звуки, окружение)
6. src/legacy/golden-media.js GOLDEN_MEDIA (Base64: изображения, музыка, эффекты)
7. src/legacy/canon.js        CANON: профили JoJo (пассивка, навык, ультимейт)
8. src/legacy/golden-art.js   HERO_LOOK, отрисовка бойцов и стендов
9. src/legacy/resonance.js    IIFE: медиаплеер RiftMedia, сцены, экраны, оформление
```

CSS: `styles/style.css` → `styles/resonance.css` → `styles/golden.css` (порядок тоже важен).

## Основные глобальные имена

| Имя | Где объявлено | Назначение |
| --- | --- | --- |
| `VARIANTS`, `MULT`, `WORLDS`, `ROWS`, `DATA`, `START` | `data.js` | справочники игры |
| `S` | `game.js` | текущее сохранение (юниты, команда, деньги, статистика, настройки) |
| `B` | `game.js` | текущий бой (стороны `a` и `b`, раунд) |
| `page`, `world`, `group`, `speed` | `game.js` | навигация и скорость боя |
| `mk`, `initial`, `valid`, `save`, `add`, `owned`, `combat`, `prepare`, `start`, `tick`, `finish`, `hit`, `skill`, `ultimate`, `act` | `game.js` | игровое ядро |
| `DIO_SHEET` | `assets.js` | Base64-спрайт-лист DIO |
| `STANDS`, `ULT` | `stands.js` | стенды и ультимейты |
| `RIFT_PACK` | `asset-pack.js` | Base64-атласы VFX, звуки, окружение |
| `GOLDEN_MEDIA` | `golden-media.js` | Base64-изображения и музыка |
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

`assets/` — исходные материалы версии 1.3: `vfx/` (33 атласа с `.manifest.json`),
`audio/` (30 mp3), `environment/` (3 фона), `golden/` (пользовательские изображения и GIF),
`manifest.json` (карта ресурсов).

Во время обычной игры ресурсы читаются из `assets/` через `assets/manifest.js` и `assets/loader.js`; большие Base64-объекты больше не обязательны. `asset-pack.js`, `golden-media.js` и `assets.js` сохраняют прежние глобальные имена как совместимые обёртки. `assets/private/` подключается только через игнорируемый `index.local.html`. Отсутствующие приватные материалы используют fallback. `tools/bundle.py` создаёт Base64 только в игнорируемом `dist/`.

## Инструменты и тесты

| Файл | Назначение | Ограничения |
| --- | --- | --- |
| `tools/bundle.py` | собирает `PixelRift_GoldenRequiem.html` из `index.html`, встраивая CSS и JS | работает, пути относительные; на Windows проверено |
| `tools/build_assets.py` | пересобирает `assets/` и `manifest.json` из исходных архивов | жёстко привязан к `/mnt/data` и старой структуре, **перезаписывает ресурсы** — не запускать |
| `tools/build_golden.py` | пересобирает `assets/golden/` из `/mnt/data` | то же, не запускать |
| `tests/smoke_test.mjs` | актуальный смоук-тест: Node.js + установленный Chrome через DevTools, без npm | изолированный профиль в `%TEMP%`, артефакты в `tests/artifacts/`; код возврата 0 при успехе |
| `tests/golden_test.py` | архивный e2e-прогон в Playwright | требует Playwright и `/usr/bin/chromium` (Linux), на Windows не запускается как есть; пишет `test_*.png` и `TEST_REPORT.json` в корень |

`tools/` и `tests/` оставлены как есть: они документируют происхождение ресурсов и логику
проверок. Адаптация под Windows — отдельная задача.

## Размер и ограничения

- `src/legacy/golden-media.js` ≈6,6 МБ, `src/legacy/asset-pack.js` ≈1,9 МБ — одна строка
  с Base64. Читать целиком нельзя, только программно.
- `game.js` и `resonance.js` — крупные файлы без модулей; разбиение на компоненты
  запланировано отдельно, сейчас не выполняется.
- Глобальные имена и порядок загрузки — фактическая архитектура. ES-модули сломают её.
- Одиночная сборка ≈8,7 МБ: каждый запуск декодирует большой объём Base64.

## Что сознательно не сделано

Каталоги `src/core`, `src/battle`, `src/interface`, `data/`, `assets/characters`, `assets/stands`
и подобные **не создавались**: они появятся, когда в них будет реальный код и ресурсы.
Пустые заготовки только запутывают агентов.
