"""Opt-in export. Review git diff manually before committing."""
import argparse
from hashlib import sha256
from pathlib import Path
import re

PAGES = {
    "01 — Хронология/Путь к Alpha": "history.md",
    "03 — Игровые механики/Бой в Alpha": "combat.md",
    "10 — Ошибки и решения/Решение о рисунках": "art.md",
    "05 — Персонажи/Состав Alpha": "roster.md",
    "04 — Миры/Маршрут Alpha": "worlds.md",
    "06 — Визуал и звук/Галерея Alpha": "gallery.md",
    "11 — История версий/Подготовка Alpha 0.1": "version.md",
    "09 — Дорожная карта/После проверки Alpha": "plan.md",
}
IMAGE = "Alpha-test-menu.png"
DIGEST = "bdde2ca3c7cfb08a796a375ad3eff139b8846a521a3c2d61ed3420f238cd634d"
DOCS = Path(__file__).resolve().parents[1] / "docs"


def export(vault, write=False):
    vault = vault.resolve(strict=True)
    links = {Path(p).name: name for p, name in PAGES.items()}
    files = {}

    def read(rel):
        path = (vault / rel).resolve(strict=True)
        if not path.is_relative_to(vault):
            raise ValueError("Unexpected external path")
        return path.read_bytes()

    def convert(m):
        embed, target, label = m.groups()
        if embed:
            if target != IMAGE:
                raise ValueError("Unreviewed attachment")
            image = read("12 — Медиаархив/" + IMAGE)
            if sha256(image).hexdigest() != DIGEST:
                raise ValueError("Image needs new review")
            files[DOCS / "gallery/menu.png"] = image
            return "![" + (label or "Меню") + "](../gallery/menu.png)"
        return "[" + (label or target) + "](" + links[target] + ")"

    for note, filename in PAGES.items():
        text = read(note + ".md").decode("utf8")
        block, = re.findall(r"<!-- github -->(.*?)<!-- /github -->", text, re.S)
        if re.search(r"https?://|file:|[A-Za-z]:[\\/]|@|<|!\[.*\]\(|\]\(|token|secret|password|api[_-]?key|gh[pousr]_|sk-", block, re.I):
            raise ValueError("Inspect note before export " + note)
        body = re.sub(r"(!?)\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", convert, block.strip())
        if "[[" in body:
            raise ValueError("Invalid link")
        files[DOCS / "journal" / filename] = (body + "\n").encode()
    for path, data in files.items():
        if not path.exists() or path.read_bytes() != data:
            print("writing" if write else "would update", path.name)
            if write:
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(data)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("project_folder", type=Path)
    cli.add_argument("--write", action="store_true")
    args = cli.parse_args()
    export(args.project_folder, args.write)
