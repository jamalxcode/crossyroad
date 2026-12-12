# Chicken Cross

**Play it now: [chicken.sala.company](https://chicken.sala.company)**

A 3D road-crossing game that runs in the browser. Guide one hen across highways, rivers and railway lines, one hop at a time. Every row forward scores a point. Get hit by traffic, fall in the river, get caught by the train, or take too long, and it's over.

![Gameplay](docs/screenshot-play.jpg)

| Title screen | Game over |
|---|---|
| ![Title screen](docs/screenshot-title.jpg) | ![Game over](docs/screenshot-over.jpg) |

## How to play

| | Desktop | Mobile |
|---|---|---|
| Hop forward | `↑`, `W` or `Space` | Tap |
| Hop left / right / back | `←` `→` `↓` or `A` `D` `S` | Swipe |
| Switch camera (overhead / chase) | `C` | Camera button |
| Music on/off | `N` | Note button |
| Mute | `M` | Speaker button |
| Pause | `P` or `Esc` (also pauses when you switch tabs) | Switch apps |

- **Roads:** 17 realistic cars, vans and trucks, each at real-world length and speed varying by lane.
- **Rivers:** you can't swim. Ride the floating logs, and don't drift off the edge of the screen.
- **Railways:** when the signal lights flash, a freight train is coming.
- **Don't stall:** if you wait too long, an eagle takes you. Its shadow circles in and the screen edges glow red first.
- **Power-ups:** glowing orbs on the grass. **Magnet** (10 s) pulls in nearby coins, **Shield** saves you from one car or train, **Slow-mo** (6 s) slows all traffic, logs and trains. Active ones show at the bottom of the screen.
- **Surprises:** a police car with flashing lights and a siren sometimes races down a lane; a **golden row** fills a whole strip of grass with coins; duck families paddle along some rivers.
- **Coins:** gold coins sit on the grass, ride on logs, and wait in traffic lanes and on the tracks. The risky spots hold big 5-coin pieces. Your coin total is kept between runs.
- **Zones:** the world changes every 50 rows: Green Meadows, then Autumn Woods (falling leaves), Frozen North (snow, icy rivers), Dusk City (street lights, headlights, fireflies), then round again.
- **Missions:** three at a time, shown on the title and game-over screens: score 40 in one run, dodge 3 trains, hop onto 30 logs, reach Frozen North, and so on. Each one pays coins, and the next mission of the same kind is harder.
- **Characters:** spend coins on new hens and animals from the strip on the title screen. Tap one to preview it on the stage.

  | Character | Coins | What's special |
  |---|---|---|
  | Hen | free | The original |
  | Snow Hen | 50 | White feathers, snow puffs on every hop |
  | Party Hen | 100 | Party hat, confetti |
  | Midnight | 200 | Black feathers, sunglasses |
  | Robo Hen | 350 | Chrome, beeps and sparks |
  | Rooster | 400 | Its own walk and voice. **Perk:** its crow scares the eagle away once per run |
  | Ghost Hen | 600 | See-through and glowing |
  | Rabbit | 750 | An honorary hen with a running hop. **Perk:** quicker hops |
  | Golden Hen | 1000 | Solid gold with a crown |

  The hens differ only in looks. The rooster and rabbit are separate animated models with one small perk each, downloaded only when someone picks or previews them.
- **Daily run:** the **Daily #** button starts the course of the day, the same for every player. Your first daily run each day pays a streak bonus: 10 coins on day 1, up to 50 coins from day 5 on, as long as you don't skip a day.
- **Close calls pay:** escape a lane just before a car arrives, or hop in right behind one, for a bonus point. Dodging a train is worth 3.

Your best score, coins, characters, missions and daily streak are saved in the browser.

**Share and install:** the Share button on the game-over screen sends your score through your phone's share sheet (or copies it on a computer). The game can be installed to a phone's home screen or as a desktop app from the browser menu, and it keeps working offline after the first visit. On iPhone the home-screen app keeps its own save, separate from Safari.

## What's inside

- **Engine:** [Three.js](https://threejs.org) r128, vendored in `lib/`. No build step, no dependencies: the game is plain scripts in `js/` that the page loads in order.
- **Sound and music:** every effect and the music are synthesised live with the Web Audio API (horns, train, splashes, a short loop for each zone), so there are no audio files to download.
- **Rendering:** physically based materials, ACES tone mapping, soft shadows from a sun that follows the hen, and image-based lighting from a photographed sky.
- **Assets:** prepared in [Blender](https://www.blender.org): decimated for the web, re-materialed, and exported as glTF with WebP textures. Static models are then stored with `KHR_mesh_quantization` (16-bit positions, 8-bit normals), which roughly halves their size. Animations the game never plays are stripped out (the hen went from 1.5 MB to 0.5 MB). Six vehicles load before Play; the rest stream in during the first run.
- **Offline and stats:** `sw.js` caches the game for offline play (pages network-first, assets cache-first with background refresh). Anonymous visit and game-event counts (runs, how far, causes of death, unlocks) go to the shared GoatCounter dashboard; nothing personal is sent, and nothing is sent from localhost.

```
index.html          page: HUD, menus, script order
css/style.css       all styling
js/engine.js        renderer, scene, textures, materials
js/models.js        vehicles, scenery, zones, weather
js/characters.js    hen, rooster, rabbit, hen looks
js/audio.js         synthesised sound effects
js/world.js         course generation (daily seed), power-ups, events
js/ui.js            input, title screen, shop, music
js/game.js          coins, missions, collisions, main loop
tests/              browser tests (Playwright)
lib/                three.js + GLTF/RGBE loaders
models/cars/        traffic (glTF)
models/chicken/     animated hen (idle, walk, eat, die)
models/animals/     animated rooster and rabbit
models/rail/        freight train and river logs
models/scenery/     trees, shrubs, ferns, rocks, stumps, street lamps, hydrants
textures/           grass, asphalt, gravel (colour, normal, roughness)
hdri/               sky for background and lighting
icons/              app icons (rendered from the hen in Blender)
sw.js               service worker (offline play)
manifest.webmanifest  install metadata
docs/               screenshots
```

## Run it locally

Any static file server works. For example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't load the models, because browsers block `file://` requests.

## Tests

Browser tests run the real game in headless Chrome: a full run, the daily course being identical across reloads and screen sizes, buying a character, power-ups, the rooster's perk, the phone layout, and the service-worker version check. GitHub runs them on every push (`.github/workflows/test.yml`). To run them locally:

```bash
npm install
```

```bash
npx playwright test
```

[docs/phone-checklist.md](docs/phone-checklist.md) lists what still needs a real phone.

## Hosting

The game deploys from `main` with GitHub Pages and is served at the custom domain in `CNAME`.

On every release, change `V` at the top of `sw.js` and the matching `?v=` on the scripts and stylesheet in `index.html` (a test checks they match), so installed copies fetch the new code instead of mixing old files with the new page.

## Credits

All third-party assets are CC0 (public domain).

- **Vehicles:** [Mint](https://mint.gg/free-3d-models/category/cars). Decimated and re-textured in Blender. (`models/cars/`)
- **Hen:** [Chicken (animated)](https://opengameart.org/content/chicken-animated) by Čestmír Dammer, with a texture derived from photos by Rick Hoppmann. Converted to glTF in Blender. (`models/chicken/`)
- **Rooster and rabbit:** [Rooster (Animated)](https://opengameart.org/content/rooster-animated) and [Rabbit](https://opengameart.org/content/rabbit-0) by Čestmír Dammer, CC0. Materials rebuilt and converted to glTF in Blender. (`models/animals/`)
- **Scenery, ground textures and sky:** [Poly Haven](https://polyhaven.com) photoscans and HDRI, decimated in Blender. (`models/scenery/`, `textures/`, `hdri/`)
- **Train and logs:** modelled in Blender for this game with Poly Haven textures (pine bark, container side, rusty metal). (`models/rail/`)
