<p align="center"><a href="README.md">Русский</a>　·　<b>English</b></p>

![Pixel Rift — Golden Requiem · Alpha 0.2](docs/gallery/cover.svg)

<p align="center"><strong>A single-player anime collection RPG with auto-battles</strong><br>Browser　◆　Offline　◆　English & Russian　◆　In development</p>

<p align="center"><a href="#start">Download & play</a>　·　<a href="#first">First battle</a>　·　<a href="#gallery">Screenshots</a>　·　<a href="#save">Save your game</a>　·　<a href="#dev">Developers</a></p>

# Pixel Rift — Golden Requiem

Jotaro is down to his last few HP on the streets of Morioh. He needs one more turn to stop time. Can Josuke heal him before the next hit? What if you bring Koichi instead and slow down the enemy?

In **Pixel Rift**, you recruit anime characters, build a squad and pick your battles. Your fighters handle the action. Watch how their abilities interact, then change the lineup and see what happens next.

| JoJo recruits | Fighters in training | JoJo encounters | Arenas | Variants per fighter |
|:---:|:---:|:---:|:---:|:---:|
| **10** | **14** total | **11** | **4** | **8** |

## Alpha 0.2 · Combat Experience

Watch Kakyoin stretch emerald threads across the arena. Swap in Avdol and follow three fire crosses to their target. In **Training**, pick a fighter, trigger their ultimate manually and try it at ×1–×4. Enable full effects and turn up particle intensity in Graphics to see every detail.

This preview is awaiting visual review. The [technical notes](docs/COMBAT_EXPERIENCE.md) are in Russian.

| DIO · The World | Kakyoin · Hierophant Green |
|:---:|:---:|
| ![The World](docs/gallery/en-dio.webp) | ![Hierophant Green](docs/gallery/en-kakyoin.webp) |
| **Avdol · Magician’s Red** | **Okuyasu · The Hand** |
| ![Crossfire Hurricane](docs/gallery/en-avdol.webp) | ![The Hand](docs/gallery/en-okuyasu.webp) |

**Try DIO in Training.** Add him to either team and open **DIO · Animations and effects**. Select a clip and press **Preview**. For the full time stop with sound and enemy reactions, use his ultimate in manual combat.

<a id="start"></a>
## Download and play

**No installation required.** Use a recent desktop version of Chrome or Edge. Once you have the files, you can play offline. There are no accounts, servers or in-game purchases.

### New to GitHub?

1. [Download the Alpha 0.2 combat preview](https://github.com/B4167/PixelRift_GoldenRequiem-Website/archive/refs/heads/feature/combat-experience.zip) or [get stable Alpha 0.1](https://github.com/B4167/PixelRift_GoldenRequiem-Website/archive/224c5d98010a60a83e37e5f980e4fed5f5e343ee.zip).
2. Right-click the ZIP, choose **Extract All** and open the extracted folder containing `assets`, `src` and `styles`.
3. Double-click **`index.html`**. If it opens in an editor, right-click and choose **Open with → Chrome or Edge**. Keep the surrounding folders in place.
4. Choose **English** or **Русский**, confirm your choice and select **Play**.

<details>
<summary><b>Already have a standalone file or a test ZIP?</b></summary>

| What you have | What to open |
|---|---|
| A single standalone HTML file | Save it in a permanent folder and double-click it. Everything it needs is embedded. |
| A test ZIP from the developer | Extract the whole ZIP. Open **Pixel Rift.html**. The second HTML file, **Руководство игрока.html**, is a bilingual field guide. The archive also includes quick-start instructions, changes and credits. |
| The owner’s personal edition | Open **Pixel Rift - Golden Requiem - Alpha 0.2.html**. This local build includes private originals and must not be shared. |

The GitHub download and the test ZIP include **all 14 fighter sprites**, including DIO and The World. Open Training to see the full roster. Original voice clips remain in the personal edition. [Edition details](docs/DISTRIBUTION.md)

</details>

![The main menu at sunset](docs/gallery/en-menu.webp)

<a id="first"></a>
## From your first fighter to your first win

1. **Pick a fighter.** Try Josuke. He gets an extra hit when fighting alone and can heal an ally when paired up. The selection screen also offers an optional three-step tutorial.
2. **Open Arena.** Scroll to the Journey Map below the battlefield, select Part 4 and choose **Josuke’s Yard**. Select **Start battle**.
3. **Watch at ×1 speed.** Keep an eye on HP and the ULT meter. Each passive has its own trigger. Skills fire after a set number of personal actions. A full meter lets a fighter unleash their ultimate.
4. **Check the result.** After a win, your opponent may join you. If they do, open **Inventory → Add to squad**. If they don’t, you can replay the encounter.
5. **Change the lineup.** Watch how a new teammate changes the fight. For familiar encounters, try auto-farming or increase playback speed up to ×4. Keep the game open while farming.

> **Want to see an ultimate right away?** Open **Training**, pick both teams and trigger an ability manually. Try duplicates, pick targets and replay a matchup. Training awards no loot and leaves your collection untouched.

## What makes a fighter worth collecting?

**JoJo’s Bizarre Adventure** is the first major world. Play encounters from *Stardust Crusaders* and *Diamond is Unbreakable*, try mixed squads and revisit opponents on the map.

| Matchup | What to watch for |
|---|---|
| Jotaro and Star Platinum vs. DIO and The World | Jotaro can resist a time stop once per battle. Who gets the next barrage? |
| Josuke and Crazy Diamond vs. Avdol | Can restoration clear a burn before the next damage tick? |
| Okuyasu and The Hand vs. Kira | Watch shield piercing interact with the Bites the Dust counterattack. |

We want a single glimpse of an ultimate to make you want that fighter on your team. Our priority is to give each ability a recognizable identity and keep battles easy to follow even at high speed.

**Growing your collection.** A fighter’s variant scales base attack and HP. After 20 wins, you can fuse four identical, unprotected copies. Check the multiplier first. Going from Titan to Shiny lowers it. You can also copy attack or health without consuming the source fighter. The recipient keeps their own abilities.

[Field guide source](docs/guide.html) · [Fighter reference](docs/FIGHTERS.md) · [Training Lab](docs/JOJO_LAB.md)

<a id="gallery"></a>
## Inside the game

These screenshots come from the offline test edition. Select any image for a closer look.

| Language selection | Battle and field log |
|:---:|:---:|
| ![First launch](docs/gallery/en-gate.webp) | ![Kakyoin casts his barrier in a three-on-three battle](docs/gallery/en-battle.webp) |
| **Collection** | **Settings** |
| ![Josuke, Okuyasu, Koichi and Jotaro in the collection](docs/gallery/en-collection.webp) | ![Language and interface scale](docs/gallery/en-settings.webp) |

<details><summary><b>Explore the Journey Map</b></summary>

![Chapters and encounters in Morioh](docs/gallery/en-map.webp)

</details>

<a id="save"></a>
## Keep your progress

The game saves automatically in the current browser. **Before moving the file, switching browsers or clearing browser data**, go to **Settings → Saves → Export JSON**. In the new copy, select **Import JSON** and choose the downloaded file. A manual snapshot also lives inside the browser.

<details><summary><b>Frequently asked questions</b></summary>

**Can I switch languages later?** Yes. Open **Settings → Interface → Game language**. Changing the language leaves your squad and save intact.

**Where are the instructions and audio controls?** Select **Player Guide** in the menu or **Help** in game. Try searching for “shield”. The Sound tab lets you preview and mix music, voices, combat, ambience and interface sounds.

**Why is my save missing?** Return to the original file and browser profile. A new path may have separate storage. Export your progress from the original location. Avoid private browsing for long-term play.

**How do I unlock the next world?** Collect the current world’s core roster. The four training exclusives do not count toward that goal.

</details>

## Alpha 0.2 at a glance

| Status | Features |
|---|---|
| Playable | Auto-battles, collecting, fusion, stat copying, map, training, two languages and local saves. |
| Experimental | 6v6, special modes and balance for Vanilla Ice, Stroheim, Kars and young Joseph. These four are available only in training. |
| In review | Combat Experience · distinct skill and ultimate effects for all 14 fighters. Stats and turn order are unchanged. |
| Longer term | Multi-phase bosses, iconic battles and challenges. Further work on the early Naruto and Dragon Ball areas follows JoJo. |

[Roadmap](docs/ROADMAP.md) · [Project history](docs/journal/history.md) · [Changelog](CHANGELOG.md) · Detailed project notes are in Russian.

<a id="dev"></a>
## For developers

<details><summary><b>Architecture, builds and tests</b></summary>

The game runs on HTML, CSS and plain JavaScript. For development, use Git, modern Python 3, Node.js and Chrome. Extended browser tests use Playwright. Image checks use Pillow. Run commands from the repository root.

| Path | Purpose |
|---|---|
| `src/legacy/` | State, character data, battle logic, presentation and audio |
| `src/front.js`, `screens.js`, `journey.js`, `book.js` | Menu, shared settings, map and guide under `src/` |
| `src/i18n/` | Dictionaries and stable RiftI18n keys. Add new strings in Russian and English together. |
| `assets/`, `styles/` | Asset manifest, loader, media and stylesheets |
| `tools/`, `tests/` | Packaging, documentation and verification |

```sh
python tools/assets.py verify
node tests/catalog.cjs
node tests/smoke_test.mjs
python tools/bundle.py
```

The output is `dist/PixelRift_GoldenRequiem.html`. Run `python tools/distribute.py` from a clean Git checkout for the test ZIP. After editing guide content, run `node tools/book.cjs` and commit the generated files first.

If you already have the original assets in the ignored `assets/private/` folder, run `python tools/assets.py local` to create `index.local.html` or `python tools/bundle.py dist/personal.html --with-private` for personal use. Keep both out of Git.

The v2 save lives in `localStorage` under `pixel-rift-classic-v2`. Language preferences use `pixel-rift-front-preferences`.

[Architecture](docs/ARCHITECTURE.md) · [Localization](docs/LOCALIZATION.md) · [Verification](docs/ALPHA.md) · [Development status](docs/DEVELOPMENT_STATUS.md)

</details>

---

**Pixel Rift** is an unofficial, noncommercial fan project by B4167. The source repository is public. Characters and original works belong to their respective owners. Access to this repository does not grant permission to redistribute third-party assets or the personal build. [Credits](CREDITS.md)
