# Working in this repo

This is a playbook and starter kit for cinematic single-file WebGL presentations. `docs/` holds the lessons; `src/` is a working deck engine with a four-scene demo.

## Commands

```bash
npm run build                     # → dist/deck.html
npm run shoot                     # screenshot every beat → shots/*.png, shots/contact.png
npm run shoot -- --scene <id>     # one scene
npm run shoot -- --trans          # plus transitions at p = 0.5
npm run motion                    # play every scene frame by frame: strips, jumps, pops, flashes, still holds, state leaks
npm run motion -- --scene <id> --random 3
npm run smoke                     # drive the live deck; fails on console errors
npm run check                     # build + shoot + motion + smoke; run before finishing any change
npm run film -- --sub 8           # frame-exact video → dist/deck.mp4 (+ a 2 fps contact sheet)
```

## How to work on a deck

1. Read `docs/11-workflow-with-claude.md` for the process, and `docs/01`, `02`, `03` before writing a scene.
2. Write `TREATMENT.md` (from `templates/`) before any scene code. Build the hardest scene first, to final quality.
3. After every visual change: build, shoot the scene, and **open the PNGs and look at them**. Do not judge shader work by reading the code.
4. You cannot watch the deck move. Run `npm run motion` and look at the strips in `shots/motion/`. For every jump and pop it lists, decide whether it is intended or a bug, and fix bugs at the root. Look at random frames (`--random 3`), not only settled ones.
5. Finish with `npm run check`, then write `NOTES.md` (from `templates/`): the numbers from each check, honest weak spots, and what you could not judge.

## Rules for scene code

- A scene is a pure function of its state `s` (`s.p`, `s.k(beat, t0, t1, ease)`, `s.at(beat)`, `s.t`, `s.enter`, `s.exit`, `s.mouse`, `s.q`). No timers, no `Date.now()`, no unseeded `Math.random()` in anything that affects the picture.
- `update(s)` computes; `render(target, s)` draws. Both may be called with `dt = 0`, out of order, or several times per frame.
- Any integrator (physics, accumulated speed) is reseeded in `enter(s)`.
- If a pass runs only some of the time, gate the pass **and every read of its output** with the same function, or a shader will sample a stale buffer.
- Nothing switches on in one frame: ramp it. Limit camera slope and acceleration.
- Holds must move (drift, parallax, creep); `npm run motion` flags a frozen hold.
- At most three full-frame flashes in any second.
- Numbers shown on screen come from one data object that the geometry also reads.
- Give every beat a `caption` (one plain sentence) for screen readers.
- Read `ctx.reduced`: with reduced motion, travel less and skip blur and flashes.
- Mesh scenes: build on `createStage()` (`src/engine/stage.js`). Pose the camera in `update`; the stage adds arrival/exit travel, framing for phones, parallax and post. Check phones with `npm run shoot -- --size 390x844`. (Shader scenes that own their camera use `fitCamera()` directly.)
- Interactive scenes or beats: set `interactive: true`, implement `pointer(e, s)`, call `ctx.interacted()` when the viewer does something, and reset viewer state in `enter()`. Use `ctx.panel()` for DOM controls.
- Scale particle and instance counts with `ctx.n(count)`; use `s.portrait` for a second layout on upright phones.
- One-shot sounds and events go through `s.cue(name, condition, fn)`.
- Author timelines in seconds inside a beat. Stagger with an offset per item.
- Shade in linear light into a HalfFloat target, finish with `createPost(ctx).render(...)`, draw text overlays after post. Flat graphic scenes may write display colour directly and skip post.
- Hex colours are sRGB: use `hexLin()` for linear shaders, `hex()` for display-referred ones.
- Put expensive passes on reduced-scale targets and scale step or instance counts by `s.q`.
- Allocate window-sized targets synchronously in `create` so they are owned by the scene and can be parked.
- Text: `ctx.text()` blocks in the 1920×1080 design space, added to a `ctx.overlay()`. Keep to one headline (≤ 10 words) and one small source line. Solve legibility inside the picture.
- Transitions are pure functions of `p`; exactly A at 0 and exactly B at 1; they do their own easing.

## Adding things

- **Scene**: copy a file in `src/scenes/`, give it a new `id`, register it in `src/main.js`.
- **Transition**: add a file in `src/transitions/`, register it in `src/main.js`, name it in a scene's `enterWith`.
- **Sound**: add an entry to `BANK` in `src/engine/audio.js`; pitch with `H(n)` so it stays in tune.
- **Font or image**: drop it in `assets/` (fonts as `assets/fonts/<Family>[-<weight>][-italic].woff2`), then `type.font(alias, { family, weight })` or `ctx.asset(name)`.

## Don't

- Don't add DOM over the canvas for content. DOM is for presenter chrome only.
- Don't add network requests; the build must stay one self-contained file.
- Don't recreate the reference deck's scenes. Use its techniques for new pictures.
