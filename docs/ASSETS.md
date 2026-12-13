# Работа с ресурсами

Все 14 утверждённых PNG, включая оригинальный DIO и The World, входят в исходники, автономный HTML и тестовый ZIP. Владелец разрешил передачу этих рисунков в составе игры. Озвучка и сторонняя музыка проверяются отдельно.

Для `visual.<id>.body` используется встроенный PNG или `assets/characters/pixelrift-<id>.png`. Старый local.js для этих рисунков игнорируется. [Проверка состава](DISTRIBUTION.md).

## Быстрый сценарий

Для публичного файла:

```powershell
python tools/assets.py add <file> --id character.jotaro --category characters --license CC0-1.0 --author "Author" --origin "source URL or pack"
```

Команда копирует файл в `assets/`, обновляет `assets/manifest.js`, проверяет ID и SHA-256. Она не кодирует файл в JavaScript и не перезаписывает существующий ID без `--replace`.

## Категории

`characters`, `stands`, `portraits`, `backgrounds`, `vfx`, `audio`, `music`, `fonts`, `ui`.

ID использует строчные латинские буквы, цифры, точку, дефис и подчёркивание. Допустимые форматы: PNG, WebP, GIF, JPG, MP3, OGG, WAV, WOFF, WOFF2, TTF, OTF, SVG.

## Локальные материалы

Оригиналы с неподтверждёнными правами хранятся в игнорируемой папке `assets/private/`:

```powershell
python tools/assets.py add <file> --id music.main --category music --private
python tools/assets.py local
node tests/smoke_test.mjs index.local.html
```

`index.local.html` и `assets/private/local.js` не попадают в Git. Если приватный файл отсутствует, обычный `index.html` использует безопасный fallback: публичный фон, процедурную отрисовку или тишину. Загрузка и бой продолжают работать.

## Проверка

```powershell
python tools/assets.py verify
node tests/smoke_test.mjs
```

`verify` проверяет SHA-256 файлов и доступных локальных оригиналов. Для публичных ресурсов обязательны лицензия, автор и происхождение.

## Автономная сборка

```powershell
python tools/bundle.py --force
python tools/bundle.py dist/PixelRift_Local.html --with-private
```

Base64 появляется только в игнорируемой папке `dist/`. Вторая команда предназначена только для локальной сборки с найденными private-оригиналами.
## Проверка реального аудиосигнала

```powershell
$env:RIFT_AUDIO_SIGNAL='1'
node tests/smoke_test.mjs index.local.html
Remove-Item Env:RIFT_AUDIO_SIGNAL
```

Опция захватывает PCM выхода вкладки Chrome и проверяет музыку, UI/боевые SFX, mute и оба ползунка громкости. Обычный тест без этой опции проверяет только загрузку/поведение. Захват работает в изолированном профиле, не использует микрофон и не проверяет системный микшер или физические динамики.

На file:// SFX воспроизводятся напрямую через HTMLAudioElement: createMediaElementSource для локальных файлов может возвращать тишину из-за opaque origin/CORS. Громкость, rate, loop и лимит голосов сохранены; Web Audio-панорама и компрессор применяются к AudioBuffer в HTML-сборке, но не к файловым SFX. Музыка, как в v1.3, воспроизводится нативно.

Для запуска с оригиналами выполните `python tools/assets.py local` и откройте `index.local.html`. Оба входа содержат музыку меню и игры. Обычный `index.html` использует тихие заглушки для боевых звуков.

Музыка главного меню хранится отдельно от музыки игровой сессии. Она плавно запускается после первого нажатия в меню, следует настройкам звука и делает паузу в скрытой вкладке. Для замены только на своём компьютере:

```powershell
python tools/assets.py add "C:\path\menu.ogg" --id music.menu --category music --private --replace
python tools/assets.py add "C:\path\gameplay.ogg" --id music.main --category music --private --replace
python tools/assets.py add "C:\path\battle.ogg" --id music.battle --category music --private --replace
python tools/assets.py add "C:\path\boss.ogg" --id music.boss --category music --private --replace
```

Для рейдов, мировых боссов и боссов волн приоритет у `music.boss`, затем
у `music.battle`. Пока эти дорожки пусты, в бою продолжает играть
`music.main` с пониженной громкостью. Одна композиция завершает затухание
до запуска следующей.

Текущий локальный файл меню — A Quiet Life из `Incoming/Music/MainMenu/`.
В стандартном входе используется ранее подключённый свободный трек.

Настройка «Уменьшать повтор звуков в ускоренном бою» действует только на
боевые эффекты. На ×2 голос тише, удары и детали реже. На ×3 и ×4
реплики и второстепенные звуки исключаются, а основные удары и способности
разнесены по времени. Темп записи голоса и музыки сохраняется.

Для оригинальных звуков кнопок используйте аналогично `ui.menu-click` и `ui.menu-confirm` с категорией `audio`. Фоновая загрузка регистрирует файловые звуки без принудительного декодирования. Chrome читает их при воспроизведении, а целостность локальных файлов проверяет `python tools/assets.py verify`.

## Фон главного меню

`background.front` указывает на `assets/backgrounds/background-front.webp`. Это созданная
для проекта иллюстрация набережной, зарегистрированная как CC0-1.0.
Медленное движение реализовано в CSS. Настройка «Уменьшить анимацию» и системный режим
`prefers-reduced-motion` оставляют статичную картинку. При ошибке загрузки остаётся градиент.

Собственный локальный фон можно подключить к тому же ID. Подойдёт статичный WebP, PNG или JPEG
около 1920 × 1080. Оставьте тёмную область слева под заголовок и меню, главный объект разместите
правее центра. Команда создаст приватную копию и обновит локальный вход:

```powershell
python tools/assets.py add "C:\path\menu.webp" --id background.front --category backgrounds --private --replace
```

Запускайте `index.local.html`. Изменения локального манифеста после этой команды храните
в своей копии, если они относятся к приватному оригиналу.

## Джотаро, DIO и их стенды

У каждого бойца есть три независимых ресурса: `visual.jotaro.body`,
`visual.jotaro.stand`, `visual.jotaro.portrait` и те же суффиксы под
`visual.dio.*`. Стойку и стенд лучше готовить отдельными прозрачными PNG
с равномерным масштабом и минимальными полями. Портрет можно подготовить
отдельным квадратным изображением.

```powershell
python tools/assets.py add "C:\path\body.png" --id visual.jotaro.body --category characters --private --replace
python tools/assets.py add "C:\path\stand.png" --id visual.jotaro.stand --category stands --private --replace
python tools/assets.py add "C:\path\portrait.png" --id visual.jotaro.portrait --category portraits --private --replace
```

Для тела настройте `meta.feetX` и `meta.feetY` в манифесте, если ступни
смещены от нижней середины исходника. Это доли ширины и высоты от верхнего
левого угла. Для тела и стенда `meta.facesRight: false` обозначает исходник,
смотрящий влево. Размер PNG может отличаться между материалами. Существующее
изображение остаётся запасным для каждого незаполненного слоя.
Для стенда можно задать `meta.height` (высота относительно тела),
`meta.offsetX` (отступ за спину в долях ширины места бойца) и
`meta.offsetY` (смещение от линии ног в долях высоты).

В локальной версии оба бойца используют объединённые спрайты. Параметр
`meta.combined: true` у ресурса тела применяет этот же файл в карточках
и отключает отдельную отрисовку стенда в бою. Исходники хранятся в
`Materials_for_agent/Incoming/Characters/`, обработанные файлы в
`assets/private/`. Звуки DIO заменяются по ID `sound.dio.impact`,
`sound.dio.barrage`, `sound.dio.za-warudo`, `sound.dio.freeze`,
`sound.dio.clock`, `sound.dio.resume` и `sound.dio.laugh`.
У Джотаро это `sound.jotaro.impact`, `sound.jotaro.ora`,
`sound.jotaro.time-voice`, `sound.jotaro.freeze` и `sound.jotaro.resume`.
Клипы Джотаро подготовлены как моно Ogg 48 кГц с подрезкой и короткими
фейдами. Источники указаны в манифесте.

После `python tools/assets.py local` запустите `dio.demo.html` или
`jotaro.demo.html` для тренировки на Морио. В чистом клоне можно открыть
`index.html#dio-demo` или `index.html#jotaro-demo`. Обе тренировки
запускаются без наград и записи прогресса.
