"""Package the review edition of Alpha 0.2. Never reads the private registry."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from assets import ROOT, read_manifest, sha
from bundle import build

NAME = "Pixel Rift - Golden Requiem - Alpha 0.2.zip"
# Fingerprint of the reviewed path -> SHA-256 list. Re-audit before changing.
REVIEWED = "0d2d3c0ebbfe0a4cc12b5dea6af501a733c9c4883616d0fc4424343d289d727a"
SILENCE = "f971a9aaa8626894132d1d3d7139e0f06b01f3beb894f680f5033eccfbbcd969"


def release_assets():
    manifest = read_manifest()
    approved = {"assets/placeholders/silence.wav": SILENCE}
    for key, entry in manifest["entries"].items():
        file = entry.get("file")
        if key.startswith("visual.") and key.endswith(".body"):
            expected = f"assets/characters/pixelrift-{key.split('.')[1]}.png"
            if file != expected or not entry.get("sha256"):
                raise ValueError(f"Missing or misassigned fighter artwork: {key}")
        if file and entry.get("sha256"):
            approved[file] = entry["sha256"]
        # Null loader fallback for excluded resources. Strip provenance for
        # private originals and paths to the author's local files.
        manifest["entries"][key] = {
            "file": file, **{k: entry[k] for k in ("key", "group", "meta") if k in entry}
        }
    digest = sha256(json.dumps(approved, sort_keys=True).encode()).hexdigest()
    if digest != REVIEWED:
        raise ValueError(f"Media list changed ({digest}). Review rights and hashes before packaging.")
    return manifest, approved


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf-8").strip()


def credits(commit, approved):
    return f"""Pixel Rift · Golden Requiem — Alpha 0.2
B4167 · developed with Codex · Source revision {commit}
Test edition for gameplay review. JoJo and its characters belong to their
respective owners. No affiliation with the original publishers. All 14 fighter sprites are
project artwork provided by B4167, including the original DIO and The World.
Original voices, anime clips and unverified audio are excluded.
DIO animation and effects from owner-supplied Gemini sheets. Three original
non-vocal cues from Pixel Rift accompany impact, freeze and resume.
Music by Kevin MacLeod, converted to Ogg Vorbis (CC BY 4.0).
Interface sounds by Kenney, Emperor sound by kurt, fire and smoke by
Reactorcore, and selected PVFX Foundry sheets and metadata by Studio
Deimos (CC0). Pixel Rift also includes custom effects. Arena scenes use
Legacy Fantasy and Debug Map by Anokolisa. Menu backgrounds, panoramas
and map created with ImageGen. Audex font by GGBotNet. Credits and links below.

Проект B4167 · разработка с помощью Codex
Исходный коммит {commit}

Тестовая версия для проверки механик. Имена и образы JoJo принадлежат
их правообладателям. Проект не связан с издателями оригинала.
14 рисунков предоставил B4167, включая оригинал DIO и The World.
В архиве отсутствуют оригинальные голоса, аниме-вставки
и аудио без подтверждённых условий распространения.

Анимации DIO и эффекты созданы из листов Gemini владельца. Три звука
удара, остановки и возврата времени синтезированы для проекта.
Музыка Kevin MacLeod (incompetech.com) · CC BY 4.0
https://creativecommons.org/licenses/by/4.0/
Cherry Blossom · https://remote.incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100382
Peaceful Desolation · https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1200017
Оба произведения перекодированы в Ogg Vorbis.

Интерфейсные звуки Kenney · https://kenney.nl/assets/interface-sounds
Звук Emperor · kurt · https://opengameart.org/content/gunshots
Огонь и дым · Reactorcore · https://opengameart.org/content/fire-smoke-animations
Боевые эффекты · PVFX Foundry by Studio Deimos, отобранные спрайт-листы
и метаданные, а также собственные эффекты Pixel Rift.
Для перечисленных звуков и эффектов · CC0 1.0
https://creativecommons.org/publicdomain/zero/1.0/

Морио, парк и тренировка используют части наборов Legacy Fantasy
и Debug Map от Anokolisa в составе игровых сцен. Фоны меню, панорамы
и карта созданы для Pixel Rift с помощью ImageGen.
Шрифт и логотип · Audex от GGBotNet · https://ggbot.itch.io/audex-font

{(ROOT / 'licenses/Audex_OFL.txt').read_text(encoding='utf-8')}

Встроенные файлы · SHA-256
""" + "\n".join(f"{h}  {f}" for f, h in sorted(approved.items()))


def package(directory, commit):
    manifest, approved = release_assets()
    html, summary = build(manifest, approved=approved)
    if html.count(";base64,") != len(approved) or summary["uniqueFiles"] != len(approved):
        raise ValueError("Unexpected embedded resource count")
    guide = (ROOT / "docs/guide.html").read_text(encoding="utf-8")
    if ";base64," in guide:
        raise ValueError("Guide attachments require rights review")
    changes = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    files = {
        "Pixel Rift.html": html.replace("<head>", f'<head>\n<meta name="revision" content="{commit}">', 1),
        "Как начать играть.txt": f"""PIXEL RIFT · GOLDEN REQUIEM
Alpha 0.2 · Test edition / Тестовая версия

1. Extract the entire ZIP into a permanent folder.
2. Double-click Pixel Rift.html to open it in Chrome or Edge.
3. Choose English, select Continue, then Play. No installation or network needed.
4. Open the Player Guide from the menu or use the second HTML file.

All 14 fighter sprites are included. Private voices are excluded.
Progress is local to your browser. Export a JSON save in Settings before
moving the game or switching browsers. Use a separate profile to start fresh.
Source revision {commit}

Тестовая версия с 14 рисунками бойцов

1. Распакуйте архив в постоянную папку.
2. Откройте «Pixel Rift.html» двойным щелчком в Chrome или Edge.
3. Нажмите «Играть». Интернет и установка программ не нужны.
4. Для знакомства откройте «Руководство игрока.html».

Все 14 рисунков доступны в лаборатории. Личные аудиозаписи не включены.

Прогресс хранится в браузере. Перед перемещением файла или сменой
браузера экспортируйте сохранение в JSON через настройки игры.
Для проверки с нуля используйте отдельный профиль браузера.

Собрано из коммита {commit}
""",
        "Руководство игрока.html": guide,
        "История изменений.txt": """Alpha 0.2 · English summary
Combat Experience preview with individual effects for 14 fighters.
Russian and English on first launch, instant language switching in Interface,
bilingual searchable field guide and localized battle reports. Includes the
journey map, training lab, shared settings, save recovery and updated sprite
loading. Ten core JoJo fighters, four more in training. Save format remains v2.

""" + re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", changes).replace(chr(96), ""),
        "Сведения о материалах.txt": credits(commit, approved),
    }
    for name, text in files.items():
        if re.search(r"assets/(?:private)/|localFile|[A-Za-z]:[\\/]Users[\\/]|file:///[A-Za-z]:", text, re.I):
            raise ValueError("Unexpected local reference in " + name)
    directory.mkdir(exist_ok=True, parents=True)
    out = directory / NAME
    with ZipFile(out, "w") as archive:
        for name, text in files.items():
            entry = ZipInfo(name, (2026, 12, 13, 0, 0, 0))
            archive.writestr(entry, text.encode("utf-8"), compress_type=ZIP_DEFLATED)
    with ZipFile(out) as archive:
        if archive.testzip() or archive.namelist() != list(files):
            raise ValueError("Invalid archive")
    checksum = sha(out)
    out.with_suffix(".zip.sha256").write_text(f"{checksum}  {NAME}\n", encoding="utf-8")
    print(json.dumps({"zip": str(out), "commit": commit, "sha256": checksum, **summary}, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    if git("status", "--porcelain", "--untracked-files=all"):
        parser.error("Commit or isolate pending changes before stamping the release")
    git("ls-files", "--error-unmatch", "docs/guide.html")
    package(args.directory.resolve(), git("rev-parse", "HEAD"))
