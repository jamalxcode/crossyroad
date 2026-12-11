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
| Mute | `M` | Speaker button |
| Pause | `P` or `Esc` (also pauses when you switch tabs) | Switch apps |

- **Roads:** 17 realistic cars, vans and trucks, each at real-world length and speed varying by lane.
- **Rivers:** you can't swim. Ride the floating logs, and don't drift off the edge of the screen.
- **Railways:** when the signal lights flash, a freight train is coming.
- **Don't stall:** if you wait too long, an eagle takes you. Its shadow circles in and the screen edges glow red first.
- **Coins:** gold coins sit on the grass, ride on logs, and wait in traffic lanes and on the tracks. The risky spots hold big 5-coin pieces. Your coin total is kept between runs.
- **Zones:** the world changes every 50 rows: Green Meadows, then Autumn Woods (falling leaves), Frozen North (snow, icy rivers), Dusk City (street lights, headlights, fireflies), then round again.
- **Missions:** three at a time, shown on the title and game-over screens: score 40 in one run, dodge 3 trains, hop onto 30 logs, reach Frozen North, and so on. Each one pays coins, and the next mission of the same kind is harder.
- **Hens:** spend coins on new looks from the strip on the title screen. Tap a hen to preview it on the stage.

  | Hen | Coins | Look |
  |---|---|---|
  | Hen | free | The original |
  | Snow Hen | 50 | White feathers, snow puffs on every hop |
  | Party Hen | 100 | Party hat, confetti |
  | Midnight | 200 | Black feathers, sunglasses |
  | Robo Hen | 350 | Chrome, beeps and sparks |
  | Ghost Hen | 600 | See-through and glowing |
  | Golden Hen | 1000 | Solid gold with a crown |

  Looks only: every hen plays the same.
- **Close calls pay:** escape a lane just before a car arrives, or hop in right behind one, for a bonus point. Dodging a train is worth 3.

Your best score, coins, hens and missions are saved in the browser.

## What's inside

- **Engine:** [Three.js](https://threejs.org) r128, vendored in `lib/`. No build step, no dependencies. The whole game is one `index.html`.
- **Sound:** every effect is synthesised live with the Web Audio API (horns, train, splashes, engine noise), so there are no audio files to download.
- **Rendering:** physically based materials, ACES tone mapping, soft shadows from a sun that follows the hen, and image-based lighting from a photographed sky.
- **Assets:** prepared in [Blender](https://www.blender.org): decimated for the web, re-materialed, and exported as glTF with WebP textures.

```
index.html          game: rendering, logic, UI
lib/                three.js + GLTF/RGBE loaders
models/cars/        traffic (glTF)
models/chicken/     animated hen (idle, walk, eat, die)
models/rail/        freight train and river logs
models/scenery/     trees, shrubs, ferns, rocks, stumps, street lamps, hydrants
textures/           grass, asphalt, gravel (colour, normal, roughness)
hdri/               sky for background and lighting
docs/               screenshots
```

## Run it locally

Any static file server works. For example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't load the models, because browsers block `file://` requests.

## Hosting

The game deploys from `main` with GitHub Pages and is served at the custom domain in `CNAME`.

## Credits

All third-party assets are CC0 (public domain).

- **Vehicles:** [Mint](https://mint.gg/free-3d-models/category/cars). Decimated and re-textured in Blender. (`models/cars/`)
- **Hen:** [Chicken (animated)](https://opengameart.org/content/chicken-animated) by Čestmír Dammer, with a texture derived from photos by Rick Hoppmann. Converted to glTF in Blender. (`models/chicken/`)
- **Scenery, ground textures and sky:** [Poly Haven](https://polyhaven.com) photoscans and HDRI, decimated in Blender. (`models/scenery/`, `textures/`, `hdri/`)
- **Train and logs:** modelled in Blender for this game with Poly Haven textures (pine bark, container side, rusty metal). (`models/rail/`)
