# Alpha 0.1 · досье кандидата

Открыть index.html или собрать один HTML через `python tools/bundle.py`. Параметр `--with-private` предназначен исключительно для локального компьютера с оригиналами. Сборку и записи проверок не публиковать. В игре нет обязательного подключения к сети или ИИ.

## Языки

[Локализация и проверки](LOCALIZATION.md). В новом профиле подтверди язык перед входом. Текущие сценарии тестов выбирают его явно. Для отдельного руководства в ZIP используется тот же источник текстов и параметров.

## 13 декабря · два издания

[Состав ZIP](DISTRIBUTION.md) · [Правило художественного утверждения](journal/art.md) · [Матрица](READINESS.md). Подготовить справочник через `node tools/book.cjs`. Сборка ZIP из чистого Git через `python tools/distribute.py`. Для проверки распаковать отдельно, выполнить `node tests/book.cjs FILE book-test`, `node tests/sprites.cjs FILE` и `node tests/alpha.cjs FILE`. Каждый запуск создаёт чистый браузерный контекст. Сверить указанный в архиве коммит и внешний SHA-256.

## Сохранения и путешествие

Ключ и схема v2 сохранены. Файл по новому пути может получить отдельное хранилище браузера. Для переноса использовать экспорт JSON в предыдущей игре и импорт в новой через настройки сохранений. До импорта сохранить собственный резерв. Ручной снимок внутри браузера не заменяет файл на диске. Игровые данные владельца не использованы в тестах.

Сохранение хранит открытые миры, коллекцию, гарантии и достижения. Истории побед по этапам в v2 нет. Положение узла на экране не кодирует прохождение. Порядок доступности новых глав не вводился. Старые этапы остаются доступны. Вкладки частей, ранние места действия и будущие регионы ориентируются на [сводку оригинальных частей](https://thecanonicle.com/en/series/jojo/) и [официальный порядок историй Stardust Crusaders](https://jojo-portal.com/anime/sc/story/). Составы — игровые испытания, не реконструкции эпизодов.

| Старый индекс | Постоянный ID | Раздел |
|---|---|---|
| 0 | morioh.home | 4 |
| 1 | morioh.school | 4 |
| 2 | japan.student | 3 |
| 3 | morioh.park | 4 |
| 4 | morioh.alley | 4 |
| 5 | extra.mansion | Особый |
| 6 | extra.rome | Особый |
| 7 | extra.florida | Особый |
| 8 | extra.finale | Особый |
| 9 | cairo.ambush | 3 |
| 10 | cairo.gate | 3 |

JOJO_STAGES в data.js хранит состав, масштаб, выпадения, арену, необходимый мир, описание, базовые осколки и процент. Внутренние позиции совместимы со старым движком. Дальнейшие победы по ID можно сохранять новым необязательным полем только после согласования. Нельзя восстанавливать их по владению бойцами. На раннем этапе использовать режим свободного выбора для прежних сохранений.

## Техническая проверка

Запуск из корня проекта в изолированных профилях Chrome. Node и Python нужны только для разработки. Дополнительные сценарии .cjs используют внешний Playwright. В командной строке для пути с пробелами нужны кавычки.

- `python tools/assets.py verify` и `python tools/check_jojo.py` — 155 записей, 85 локальных оригиналов, 14 прозрачных пар и одиночных спрайтов. В личном HTML 153 разных вложенных файла, одинаковых SHA у разных путей не найдено.
- `node tests/smoke_test.mjs FILE tests/artifacts/alpha 9691` с RIFT_AUDIO_SIGNAL, RIFT_JOJO_BALANCE и RIFT_UI_REVIEW равными 1. Проверены звук PCM, меню, восстановление резервного JSON, архив, бой, лаборатория и 40 сочетаний экранов с разрешениями. При переключении треков Chrome отменял чтение MP3 (ERR_ABORTED). Декодирование ресурсов и замер PCM успешны.
- `node tests/alpha.cjs FILE` — отключённая сеть, загрузка старых архивных ID, награды, карты, щит и ответная бомба, отсутствие наград при ничьей, вход из архива, ручная цель, пауза, пошаговый ход, отсутствие записи из тренировки. Выкладка 12 бойцов на 1024×768, 1366×768, 1920×1080 и 2560×1440.
- `node tests/screens.cjs release FILE`, `node tests/journey.cjs journey FILE`, `node tests/lab_matrix.cjs FILE` — 0/1/2 активных бойца, подтверждение переноса и отмена, ручной снимок, переходы по главам, поимка и перезапуск, 48 ручных действий на четырёх скоростях.
- С RIFT_ROUNDS=128 выполнен `node tests/performance.cjs alpha-perf FILE` на личном HTML. 1366×768, первая встреча, три усиленных варианта для стабильности, скорость ×4. 128 побед, 0 поражений. Средний requestAnimationFrame 67,2 Гц, p95 интервала 14 мс. JS после сборки мусора 2,08 → 2,83 → 3,20 МиБ, обработчики 192 → 214 → 205. После остановки и разморозки нет активных голосов и эффектов. Не является измерением всей RAM или доказательством отсутствия утечек.
- [Повтор 5944 симуляций](JOJO_BALANCE_14.md) совпал с прежним отчётом по SHA-256. В 128 зеркалах четырёх Джоске действует предел 150 раундов. Ничья без начислений вместо поражения. Вариант ослабления лечения после длинной серии требует отдельного решения. Числа бойцов не менялись.

## Публикация и откат

1. Сравнить release/alpha-0.1 с main. Ветвь включает головы #5 и #7–13 по предкам. #6 — параллельный черновик с ранней альтернативной графикой Морио. Его рисунки заменены утверждёнными в #5, отдельное слияние #6 вернуло бы старые изображения. Исходная ветка сохранена.
2. Проверить итоговый SHA, приватность файлов и сохранения. До независимого ревью ничего не закрывать. Накопленные черновики по очереди вливать не нужно.
3. Только по решению владельца создать резерв текущей main, принять единый PR, проверить кандидата повторно и закрепить одобренный SHA тегом и резервной веткой. После отдельного разрешения закрыть старые черновики со ссылкой на итог. При проблеме оставить личный JSON и восстановить проверенную сборку.
4. До принятия продолжать работу от release/alpha-0.1. После принятия использовать обновлённую main как базу.

## Ограничения

Режим 6×6 экспериментальный. Ограничитель частоты действует на холст спецэффектов. Реальные динамики, многочасовой прогон и экспорт через Record в Effekseer не проверены. Архитектура сохраняет старые обработчики для совместимости и отдельные демонстрации персонажей. [Исследование движков и VFX](ENGINE_VFX.md) не меняет основную игру.

## Иллюстрация

assets/arenas/atlas.webp получен встроенным ImageGen и преобразован FFmpeg. Шесть иллюстраций в одном атласе. Точный запрос

> A square pixel art illustrated travel atlas for a premium retro RPG chapter selector. Exactly six equal rectangular full-bleed paintings, 2 columns x 3 rows touching exactly without gaps, dividers or lettering. Each landscape is an atmospheric miniature isometric map diorama seen from above in the same richly detailed handmade 16-bit pixel art style. Delicate winding pale gold dotted trail and tiny waypoint circles across each terrain. No humans, no faces, no text, no numerals, no characters, no frame. Top left snowy Alps, tiny Italian villa and ancient Roman arches, sunset rose. Top right Nile river winding past desert pyramids to a magical turquoise moonlit Cairo city of minarets, gold lantern lights. Middle left 1990s Japanese coastal small town with cherry trees and power lines and distant mountain on an apricot afternoon. Middle right Venice Italy canals, warm red roofed city, San Marco tower in twilight indigo. Bottom left lush Florida island and stormy ocean surrounding a prison complex with distant Cape Canaveral launchpad and rocket, teal. Bottom right American Wild West red sandstone mesas, winding wagon trail, golden sunset. Six DISTINCT landscape panels, identical grid dimensions. Highly legible pixel clusters, no UI.
