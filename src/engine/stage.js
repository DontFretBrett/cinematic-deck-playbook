// A stage for 3D scenes: everything a mesh scene needs, so the scene only has to build its world
// and say where the camera is.
//
//   const stage = createStage(ctx, { fov: 32, travel: 14 });
//   stage.scene.add(mesh, light);
//   return {
//     update(s) { stage.cam.position.set(…); stage.cam.lookAt(0, 0, 0); },
//     render(target, s) { stage.render(target, s, { bloom: .7, vignette: .45 }); },
//   };
//
// What the stage does for every scene that uses it, on top of the camera pose you set:
//   • arrives and leaves with travel: dollies in from `travel` units back while s.enter runs, and
//     pushes on through (with a widening lens) while s.exit runs — so any linked transition reads as
//     moving forward, without the scene writing a line of it. Set ownEnter / ownExit to do your own.
//   • frames for any screen shape (fitCamera: wider lens on narrow screens, lens shift for the headline)
//   • a little pointer parallax, so a held frame is never dead (off for interactive scenes)
//   • renders into an MSAA HDR target and finishes through the shared post pass
//   • honours reduced motion: travel and parallax shrink to a quarter
//
// The pose you set in update() is left untouched: the offsets are applied for the draw and undone.

import * as THREE from 'three';
import { createPost } from './post.js';
import { fitCamera, dolly } from './camera.js';
import { ease } from './math.js';

export function createStage(ctx, { fov = 45, fit = 0.72, shiftX = 0, shiftY = 0, travel = 8, parallax = 1, clear = 0x000000, near = 0.1, far = 2000, ownEnter = false, ownExit = false } = {}) {
  const { gfx } = ctx;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
  // No MSAA on phones: it costs more than it gives at their pixel density.
  const hdr = gfx.target({ type: THREE.HalfFloatType, depth: true, samples: ctx.mobile ? 0 : 4 });
  const post = createPost(ctx);
  const calm = ctx.reduced ? 0.25 : 1;
  const keepP = new THREE.Vector3(), keepQ = new THREE.Quaternion();

  return {
    scene, cam, hdr, post,
    /** Draw the scene into `target`. `fx` are post settings (see post.js); pass `fov` to animate the lens. */
    render(target, s, fx = {}) {
      keepP.copy(cam.position); keepQ.copy(cam.quaternion);
      cam.updateMatrixWorld();
      let lens = fx.fov ?? fov;
      if (!ownEnter && s.enter < 1) { const e = 1 - ease.out3(s.enter); dolly(cam, -e * travel * calm); lens += e * 10 * calm; }
      if (!ownExit && s.exit > 0) { dolly(cam, ease.in3(s.exit) * travel * calm); lens += s.exit * s.exit * 10 * calm; }
      if (parallax && !ctx.deck.interactive()) { cam.rotateY(-s.mouse.x * 0.012 * parallax * calm); cam.rotateX(-s.mouse.y * 0.009 * parallax * calm); }
      fitCamera(cam, gfx, { fov: lens, fit, shiftX, shiftY });
      cam.updateMatrixWorld();
      gfx.clear(hdr, clear);
      gfx.r.render(scene, cam);
      post.render(hdr, target, { time: s.t, ...fx });
      cam.position.copy(keepP); cam.quaternion.copy(keepQ);
    },
    /** A ray from the camera through a pointer event (e.nx, e.ny), for picking in interactive scenes. */
    ray(e, raycaster = (this._rc = this._rc || new THREE.Raycaster())) { cam.updateMatrixWorld(); raycaster.setFromCamera(new THREE.Vector2(e.nx, e.ny), cam); return raycaster; },
    /** Where a world point lands on screen, in design units (for pinning a text block to it). */
    project(v) { const p = v.clone().project(cam); return { x: ctx.view.x0 + (p.x * 0.5 + 0.5) * ctx.view.w, y: ctx.view.y0 + (-p.y * 0.5 + 0.5) * ctx.view.h, visible: p.z < 1 }; },
  };
}
