# 14 — Lessons from an interactive film

A fourth source: *The Longest Second*, a public Claude artifact ([link](https://claude.ai/artifact/Nt5GbWMBecG8HA28Xw5qTD)). Someone awake at 3:07 AM types a question to an AI. The film stops the clock and follows that message for the 0.8 seconds it takes to be answered, across fourteen 3D scenes: the room, the radio wave, a cable on the sea floor, a data centre, words becoming numbers, a space where meaning is a place, attention, 126 layers, one word being chosen, the way back, and the room again at 3:08.

One 388 KB HTML file with readable source, three.js 0.182 imported as a module from cdnjs. Like the film in [13](13-lessons-from-a-12-scene-film.md) it advances on a click and works on a phone. What it adds is that **four of its scenes hand the controls to the viewer**, and that its engine does much more on each scene's behalf.

Nothing was copied. This is what it does that the earlier sources did not, and what this repo took.

## 1. A scene only builds a world and poses a camera

Its scene contract is small:

```js
defineScene({
  id: 3, label: 'THE SEA FLOOR', clock: [0.004, 0.071], duration: 11, scale: 14,
  title: 'Then as light, through a glass thread on the ocean floor.', small: 'About 200,000 km every second.',
  post: { bloom: .7, vignette: .75 },
  build(kit) { return { scene, update(t, s) {}, camera(t, cam, s) {} }; },
});
```

Everything else is the engine's job, for every scene alike:

- **Camera travel on every cut.** After the scene poses its camera, the engine pushes it backwards along its view axis while the scene arrives and forwards while it leaves, and widens the lens by up to 14° as it goes. The distance is the scene's `scale × 0.8`, so a room moves a metre and a data centre moves 24. A scene that wants its own move sets `ownEnter` / `ownExit`.
- **Pointer parallax** (±0.012 rad) on every non-interactive scene.
- **Post settings are data** (`post: {…}`), blended across the cut; a scene may also animate them per frame.
- **Captions are data**: `text: [{ at: .9, until: 3.6, title: '3:07 AM.' }, { at: 8.4, title: "Stop. Let's slow this *down.*", small: '…' }]`, with `*word*` marking the one emphasised word.
- **One camera per scene**, reset to defaults every frame before the scene poses it, so nothing leaks between frames.

This repo's scenes render themselves, which shader-only scenes need. For mesh scenes that freedom was pure boilerplate, so there is now **`createStage()`** (`src/engine/stage.js`): the scene adds meshes and poses the camera; the stage supplies arrival and exit travel, framing for any screen, parallax, the MSAA HDR target and post. The mesh demo scene lost a third of its code moving to it.

## 2. Scenes the viewer plays with

Four scenes are marked `interactive: true`: drag to orbit a galaxy of words, tap a word to see what it attends to, drag a "temperature" slider and watch the odds change, and at the end, type anything.

The rules that make this work inside a click-through film:

- **On an interactive scene, the pointer belongs to the scene.** Taps and drags do not advance. The scene gets `down / move / up / tap / wheel` events with normalised coordinates and its camera (for ray picking).
- **Next is a real button, and it lights up.** On a normal scene it starts to pulse once the scene has played out (`cueAt`, by default 1.5 s before the end). On an interactive scene it is lit from the start. Its label reads "click or press space" for the first two advances and just "next" after that.
- **A scene can own a DOM panel** (`ui.panel(html)`) for real controls like a range input. The engine shows it only while that scene is on screen, fading it in late (60–100% of the cut) and out early (0–30%).
- **Autoplay still works**: an untouched interactive scene plays its own demo and moves on.
- **Keys must not fight controls**: Space on a focused button is left to the button, typing in a field is ignored by navigation, and buttons are blurred after a mouse click so the next Space does not press them again. The first 600 ms after "Play" ignores input, so the starting click cannot also advance.

Added here: `interactive: true` on a scene or a single beat, a `pointer(e, s)` hook, `ctx.panel()`, `ctx.interacted()`, Back/Next buttons with one tick per scene and the same "it's time" pulse, and those key fixes. The shader demo's second beat is now interactive (drag to look around), and the smoke test covers it.

## 3. End by handing over the controls

The last scene is black, two lines, silence. Then, unannounced, an input appears: whatever the viewer types is run through the film's own process — split into tokens, turned into columns of numbers, connected by attention arcs — locally. A comment in the source states the promise: *nothing is sent anywhere and nothing is stored.*

After thirteen scenes of watching, the audience does the thing. For a deck, the equivalent is a last scene where the room's own number, name or question goes in ([08](08-narrative-craft.md)).

## 4. One small moment, slowed down

The premise is the structure: everything happens inside one second. A clock in the corner (`0.000 s`) with a location label is the film's spine. Each scene declares the slice of the second it covers (`clock: [0.071, 0.074]`), and the clock eases across it. In the middle of the film the clock **stops** (`0.800`, drawn differently) while the answer is written, and one scene overrides the label with a live count (`LAYER 041 OF 126`).

It is the same device as the scale readout in [13](13-lessons-from-a-12-scene-film.md): a running instrument that measures what the piece is about. Here it measures time, and the film's best moment is the instrument stopping.

The frame matters as much: a specific person at a specific time (3:07 AM, a question about telling their dad they quit), returned to at the end (3:08 AM). The technical journey is the middle of a human story, not the story.

Honesty is in the captions: "That was *one* word." / "Strictly, one token. Close enough." Statistics carry their source and year on screen.

## 5. Survive a broken scene

- If a scene's `build()` throws, it is replaced by a **placeholder scene** and the film carries on.
- A scene whose `update` throws is logged once, flagged, and skipped; the rest keeps rendering.
- `FILM.state()` lists scene errors, so a test can fail on them.

Added here: a scene that fails to build becomes a plain card ("Scene 2 could not be built"), update and render errors are caught per scene, and `deck.state().errors` reports them. The smoke test fails on any.

## 6. Know when you are being tested

`const TESTING = navigator.webdriver || ?test` switches off adaptive resolution, so automated screenshots are not taken mid-downgrade. `FILM.state()` also reports frame time, draw calls (`renderer.info`, with `autoReset` off so a frame's several renders add up), buffer size, mobile and HDR flags.

Added here: the quality governor stands down under automation or `?test`, and `deck.state()` reports `quality`, `ms`, `calls`, `mobile`, `reduced`.

## 7. Loading

- Real progress with real names: "Building scene 3 of 14: The sea floor", then "Warming up the light: 3 of 14", then "Tuning the score".
- Fonts get four seconds, then the film goes on without them.
- Warm-up draws each scene at three moments (90%, 45% and the start of its duration), then calls `renderer.compile` and `renderer.initTexture` on every texture it can find in materials and uniforms, including ones not yet visible. The transition shader is compiled too.
- Scenes pool everything they will ever show at build time, "so nothing compiles late".
- If sound cannot start by itself, the loader becomes a choice: **Play with sound / Play without sound**.

## 8. Phones

Beyond what [13](13-lessons-from-a-12-scene-film.md) covers:

- **Counts scale, not just pixels**: `Q.n(count, floor)` gives the full count on desktop and 42% (or a chosen floor) on phones, used for every particle and instance count.
- **A portrait flag reaches every scene** (`s.portrait`, aspect under 0.85), and scenes switch to a second layout: a wider lens, a taller stack, bigger labels.
- Phones get no MSAA, one bloom level fewer, and no edge-softening pass. `?q=low` forces this on a desktop.

Added here: `ctx.n()`, `s.portrait` / `view.portrait`, and the stage skips MSAA on phones.

## 9. The cut

The same family as `push` in [05](05-transitions.md), with refinements:

- the mix runs over 22–78% of the cut;
- the zoom blur's taps are **jittered per pixel**, turning ten ghost copies into fine noise that the film grain hides;
- exposure lifts 18% and chromatic aberration grows at the middle of the cut;
- the last scene sets `enterWarp: 0` and a 3.2 s duration: the only plain fade in the film, into black;
- with reduced motion, all of it runs at a quarter strength.

Added here: `push` now jitters its taps.

## 10. Sound from two primitives

Everything is live Web Audio nodes; nothing is rendered ahead.

- **`blip(type, freq, gain, dur, { f2 })`**: one oscillator with an optional pitch glide and a fast-attack, exponential-decay envelope.
- **`burst(filterType, freq, Q, gain, dur, { f2 })`**: looped noise through one filter with an optional sweep.

Eleven effects are combinations of those two: a key press (a band-passed click plus a low thump), send, ping, tick, shatter (a high-passed burst plus twelve random pings), pluck, whoosh, drop, bell (four inharmonic partials), exhale, shimmer.

Each scene has a **bed** assembled from four more helpers (`tone`, `nz`, `lfo`, `pad`) and `every(fn, minMs, maxMs)` for random events that stop when the tab is hidden or muted. Beds cross-fade on each cut (1.4 s; 3.2 s into the final silence).

Two controls for scenes:

- **`audio.set('intensity', x)`**: one scene drives its bed's filter, level and arpeggio range from a single 0–1 value as the picture accelerates.
- **`audio.freeze(true)`**: the bed drops to silence in 6 ms. Used at the moment the film says "Stop." The sudden absence is the sound effect.

Added here: `audio.freeze()`. The rest is described in [06](06-audio.md).

## What it does not do

No speaker notes, overview or per-beat stepping; Back restarts the previous scene. Captions are DOM. Those remain this repo's side of the trade.

## What changed in this repo

| Idea | Where |
|---|---|
| A stage that gives mesh scenes travel, framing, parallax and post | `src/engine/stage.js`; the mesh demo scene uses it |
| Interactive scenes and beats; pointer events to the scene | `interactive`, `pointer(e, s)`, `deck.pointer()`, `deck.interactive()` |
| Scene-owned DOM panels | `ctx.panel()` |
| Back / Next buttons, one tick per scene, Next pulses when it is time | `src/engine/ui.js` |
| Keys that do not fight buttons or text fields | `src/engine/ui.js` |
| A broken scene becomes a placeholder; errors reported | `src/engine/deck.js`, `deck.state().errors`, smoke test |
| Steady resolution under automation; richer `state()` | `src/engine/deck.js` |
| Device-scaled counts and a portrait flag | `ctx.n()`, `s.portrait` |
| Jittered zoom blur | `src/transitions/push.js` |
| Cutting the bed to silence | `audio.freeze()` |
| Slow one moment down; stop the instrument; end with the viewer's turn | [08](08-narrative-craft.md) |
