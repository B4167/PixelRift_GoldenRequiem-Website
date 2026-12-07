# Pixel Rift — Golden Requiem

Браузерная одиночная коллекционная RPG с автоматическими сражениями по мотивам
JoJo's Bizarre Adventure. Текущее состояние — **версия 1.3 «Golden Requiem»**,
сохранённая как рабочая база для будущей переработки.

> Это не тот же проект, что `pixel-anime-auto-battler` на Godot. Это отдельная
> браузерная ветка. Репозитории не смешиваются.

## Быстрый запуск

Откройте `index.html` в Chrome, Edge или Firefox. Сервер и интернет не нужны,
внешних runtime-зависимостей нет — только HTML, CSS и обычные `<script>`.

Проверено: локальный запуск через `file://` работает, загрузка ресурсов проходит,
музыка стартует после нажатия «Войти в игру», бой запускается и завершается.

Одностраничная сборка (необязательно):

```
python tools/bundle.py
```

Скрипт собирает `PixelRift_GoldenRequiem.html` — один файл со встроенными CSS и JS
(примерно 8,7 МБ). Файл сборки в Git не хранится.

## Состояние версии 1.3

| Параметр | Значение |
| --- | --- |
| Персонажи | 41 (по документации v1.3) |
| Переработанные профили JoJo | 21 |
| Стенды | 18 |
| Визуальные эффекты | 33 |
| Звуковые эффекты | 42 |
| Пользовательские изображения/GIF | 9 |
| Схема сохранения | 2 (`localStorage`, ключ `pixel-rift-classic-v2`) |
| Внешние зависимости | 0 |

Медиа встроены прямо в JavaScript в виде Base64:
`src/legacy/golden-media.js` (≈6,6 МБ), `src/legacy/asset-pack.js` (≈1,9 МБ),
`src/legacy/assets.js` (≈100 КБ, спрайт-лист DIO).

## Структура

```text
index.html              точка входа, порядок подключения CSS и JS
src/legacy/             текущий игровой код (обычные скрипты, общие глобальные имена)
styles/                 style.css, resonance.css, golden.css
assets/                 исходные ресурсы v1.3 (vfx, audio, environment, golden, manifest.json)
docs/                   документация проекта и архивные документы v1.3
licenses/               условия использования сторонних материалов
tests/                  tests/golden_test.py (Playwright, рассчитан на Linux)
tools/                  bundle.py, build_assets.py, build_golden.py
CREDITS.md              происхождение и права на материалы
Materials_for_agent/    локальная библиотека материалов, в Git не входит
```

Подробности: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md), [docs/ROADMAP.md](docs/ROADMAP.md).

## Важно

- Существующая логика, баланс, данные персонажей и оформление сохраняются как есть.
  Любые изменения механик — только по отдельному согласованию.
- Часть изображений, GIF и музыки получена от пользователя или из сторонних наборов.
  Права не подтверждены как свободные. См. `CREDITS.md` и `licenses/`.
  Проект не предназначен для публикации в открытом доступе.
- Архивный README версии 1.3: [docs/README_v1.3_original.txt](docs/README_v1.3_original.txt).
