# Phone checklist

The browser tests cover the game logic and the phone layout, but some things only show up on a real device. About ten minutes on one iPhone and one Android phone covers it.

## Install and offline
1. Open https://chicken.sala.company in Safari (iPhone) or Chrome (Android).
2. Add it to the home screen (Safari: Share → Add to Home Screen; Chrome: menu → Install app).
3. Open it from the home screen: it should fill the screen, with the score and buttons clear of the notch.
4. Play one run, then turn on airplane mode, close the app fully and open it again. It should load and play.

## Sound
5. Tap Play: hops, coins and cars should be audible (on iPhone, check the silent switch is off).
6. The note button turns the music on and off; the speaker button mutes everything.
7. Pick the rooster: it crows when a run starts. The rabbit's landings thump.

## Feel and speed
8. Swipe left, right and down, and tap to hop forward. Nothing should scroll or zoom the page.
9. Play past row 50 into Autumn Woods: the frame rate should stay smooth (no stutter when a new zone or police car appears).
10. Grab a power-up orb: its chip shows at the bottom with a countdown.

## Sharing and stats
11. On the game-over screen, Share opens the phone's share sheet.
12. On the GoatCounter dashboard, visits to chicken.sala.company appear, along with event paths such as `/event/run-start` and `/event/death/squash`.

Note anything odd (and the phone model) and it can be fixed from there.
