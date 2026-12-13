# Pixel Rift · Golden Requiem

## Alpha 0.2 · DIO

Владелец проекта предоставил 20 листов, подготовленных с Gemini. В игру включён [упакованный атлас](docs/DIO_MOTION.md). Три звука удара, остановки и возврата времени синтезированы скриптом tools/dio_audio.py. Исходные частные записи в публичный пакет не входят.

B4167 supplied and approved the 14 [fighter illustrations](assets/characters/) for inclusion with the game. The 13 owner-generated designs use Gemini. The owner separately confirmed authorship and distribution of the original DIO and The World drawing. Its approved transparent PNG is unchanged (SHA-256 `01b26c9b90a2ff85d1ec6e8c9b1d2993d7a4749855ac015218de69224ce4f5d5`). The legacy Jump Super Stars sheet described below is not used in Alpha.

JoJo and its characters belong to their respective rights holders. This fan project does not claim endorsement or a licence to the franchise. See the [edition inventory](docs/DISTRIBUTION.md) for private recordings and excluded media.

The Emperor sound by [kurt](https://opengameart.org/content/gunshots) and fire and smoke by [Reactorcore](https://opengameart.org/content/fire-smoke-animations) use CC0. See [the manifest](assets/manifest.js) for per-file credits and hashes.

## Historical notes · Resonance 1.2

This update integrates the user's supplied archives. It does not claim that
these files were downloaded from the web or that any missing character sprites
have been replaced. No external service or network request is used at runtime.

## PVFX Foundry 1.3

Source: `pvfx-foundry-thirteen-spritesheets.zip`.
Credit supplied in the pack: **PVFX Foundry by Studio Deimos**.
Selected: 33 lit/grid animations, 681 frames in total. Pixel images are unchanged.
Timing, source rectangles and pivots are read from the bundled manifests.
The included LICENSE.txt dedicates rendered sheets and the listed accompanying
materials to CC0 1.0; its scope excludes the studio software and product marks.
Original licence and notices are reproduced under `licenses/PVFX_*`.
The selection and exact source paths are in `assets/manifest.js`.

## Sound samples

Sources: `400 Sounds Pack.zip` and `96 Extra SFX.zip`, provided by the user.
Selected: 30 samples, including punch variations, impacts, a sword swipe, guards,
explosions, clock ticks, UI sounds, reward stingers, wind and a bird call.
No author or licence text was included in these two supplied archives. This
project therefore does not assign a public-use licence to them or assert that
redistribution is cleared. Retain the original store/source terms for any
public release. The game is the user's local project.

Processing: mono MP3 copies at 24 kHz / 64 kbit/s, loudness-normalized to -23 LUFS
with a -3 dB true-peak target. Web Audio also limits active voices to ten and
uses a dynamics compressor on the master output. Original filenames and paths
are preserved in the provenance manifest, not hidden behind generic credits.
These are sound effects and short musical stingers, NOT an anime soundtrack.

## Environment assets - Anokolisa

Sources: `Legacy-Fantasy - High Forest 2.0.zip` (internal folder says 2.3) and
`Legacy Fantasy - Debug Map.zip`.
Sky, foliage, trunk, stone and terrain portions were cropped/composited into
three local background images. Violet foliage in the Morioh street is a
recolour; the street buildings are project-drawn. The park uses forest scenery;
the training room uses debug tiles. This is not a new explorable 3D world.

`Terms.txt` from Debug Map is copied to `licenses/Anokolisa_Terms.txt`. It states
that its terms apply to the author's distributed works. Preserve those terms;
do not present the original asset sheets as a new standalone asset pack.

## Existing character assets, retained from v1.1

DIO frames: the sprite sheet supplied earlier by the user, from Jump Super Stars;
the supplied sheet credits the rip to Harsh29. The processed frames and existing
credit remain in this project. The other current character drawings and stand
illustrations are the existing project artwork, not newly acquired original
anime sprites. Characters and underlying works belong to their rightsholders.

The game is a local fan project. JoJo abilities are game interpretations with
finite numerical effects. Existing alternate/non-canon forms remain labelled
as such. No claim is made that private use changes ownership of source assets.

## Golden Requiem 1.3

- User-supplied anime images and animated GIFs (9): local fan-project use only; rights remain with their respective holders. See `assets/golden/` and `tools/build_golden.py` for mapping.
- The Bangles — Walk Like an Egyptian: user-supplied audio, transcoded to MP3 for offline playback. Not a free-license track; no claim of redistribution rights.
- 12 new user-supplied MP3 effects: Dragon Studio, SoundReality, Universfield; original filenames recorded in `golden-media.js` and `tools/build_golden.py`. License provenance was not independently verified. The two reuploaded SFX ZIPs were byte-identical to the earlier packs, so they were not duplicated.
- Audex by GGBotNet, SIL OFL 1.1: rendered logo only, no font binary included. See `licenses/Audex_OFL.txt`.
- `golden-art.js`: custom procedural 2D character and Stand illustrations, not official sprites. Original DIO sheet from the earlier user upload retained.

### Research references (fan encyclopedia / sprite archive)

- https://jojowiki.com/List_of_Stands — Stand names and owners.
- https://jojowiki.com/Stand — Stand classifications and powers.
- https://jojowiki.com/Emperor_Crimson — Epitaph and time erasure.
- https://jojowiki.com/Golden_Experience_Requiem — Return to Zero and life giving.
- https://jojowiki.com/Made_In_Heaven — time acceleration.
- https://spritedatabase.net/game/2 — Jump Ultimate Stars sheets; private/non-commercial viewing does not imply free redistribution rights.
- https://spritedatabase.net/file/11693 — Jotaro; https://spritedatabase.net/file/988 — Josuke; https://spritedatabase.net/file/987 — Giorno.
- https://www.spriters-resource.com/arcade/jojosbizarreadventure/asset/81349/ — Jotaro arcade sheet.

Sprite downloads failed (DNS / download access). No unverified remote URL is used at runtime. The battle rules are original game adaptations, not copied from the wiki or another game.

## Browser front end

- **Audex Regular** by GGBotNet, [SIL OFL 1.1](licenses/Audex_OFL.txt). The
  unmodified WOFF2 is from the [Audex package](https://ggbot.itch.io/audex-font).
- **Cherry Blossom** by Kevin MacLeod (incompetech.com), licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  [Track details](https://remote.incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100382).
  The original MP3 was re-encoded as Ogg Vorbis for offline delivery.
- **Peaceful Desolation** by Kevin MacLeod (incompetech.com), licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  [Track details](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1200017).
  The original MP3 was re-encoded as Ogg Vorbis for offline delivery.
- **click_001** and **confirmation_001** from Kenney's
  [Interface Sounds](https://kenney.nl/assets/interface-sounds), CC0 1.0.
- The local entry can use the existing Godot Morioh street, click and confirm
  originals. Those files live in the ignored local asset folder.
