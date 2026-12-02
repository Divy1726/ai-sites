/* Shared studio helpers for the CHROME 3D canvases — environment,
   floor, contact shadow, light pool, gold dust, rain.
   (Split out of the old carBuilder.js when the procedural car was
   retired for the real GLB model; the builder itself is gone.) */

import * as THREE from "three";

/* ------------------------------------------------------------------ */
/* Studio environment                                                  */
/* ------------------------------------------------------------------ */

/** Painted studio gradient (CPU image, shareable across GL contexts).
    Kept as the fallback when the PMREM bake is unavailable. Brighter
    and higher-contrast than the round-2 version: big softbox strips
    so the black clearcoat has long highlights to catch. */
let studioEnvTexture = null;
function makeStudioEnvTexture() {
  if (studioEnvTexture) return studioEnvTexture;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#111010";
  g.fillRect(0, 0, 1024, 512);
  // Ceiling softboxes — the long highlights on the bonnet + roof
  const key = g.createLinearGradient(0, 0, 0, 130);
  key.addColorStop(0, "rgba(255,246,230,1)");
  key.addColorStop(1, "rgba(255,246,230,0)");
  g.fillStyle = key;
  g.fillRect(180, 0, 300, 130);
  g.fillRect(560, 0, 300, 130);
  // Gold rim strip (warm side glow)
  g.fillStyle = "rgba(212,175,55,0.95)";
  g.fillRect(0, 200, 1024, 16);
  g.fillStyle = "rgba(212,175,55,0.4)";
  g.fillRect(0, 216, 1024, 50);
  // Cool side strips
  g.fillStyle = "rgba(225,232,240,0.7)";
  g.fillRect(0, 80, 26, 240);
  g.fillRect(998, 80, 26, 240);
  // Warm floor bounce
  const floor = g.createLinearGradient(0, 400, 0, 512);
  floor.addColorStop(0, "rgba(139,0,0,0)");
  floor.addColorStop(1, "rgba(255,130,70,0.55)");
  g.fillStyle = floor;
  g.fillRect(0, 400, 1024, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  studioEnvTexture = tex;
  return tex;
}

/**
 * PMREM studio environment, baked once per GL context (a PMREM texture
 * is GPU-resident in the context that baked it, so it cannot be shared
 * across canvases — per-canvas bake is the standard three.js pattern
 * and costs <0.5s on a real GPU; SwiftShader is slow, which is why
 * the painted texture below exists as a fallback). The env scene is a
 * DARK studio: black walls with a few bright softbox panels, so a
 * near-black clearcoat body reads as glossy black with long gold and
 * white streaks instead of the uniform grey wash a bright RoomEnvironment
 * gives it. Cached per renderer so StrictMode remounts of the same
 * renderer never re-bake.
 */
const pmremCache = new WeakMap();
function makeStudioEnvScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const panel = (w, h, hex, boost, pos, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(boost),
        side: THREE.DoubleSide,
      })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    scene.add(m);
    return m;
  };
  // Ceiling softboxes — the long highlights on bonnet + roof.
  // NEUTRAL white: the first version used warm-white panels and the
  // car came out maroon — a near-black clearcoat body multiplies
  // every warm tint in the env into a brown/red cast.
  panel(7, 3.5, 0xffffff, 8, [0, 6, 1.5], [Math.PI / 2, 0, 0]);
  panel(7, 3.5, 0xffffff, 8, [0, 6, -1.5], [Math.PI / 2, 0, 0]);
  // Gold rim strip — kept subtle so it streaks, never dyes.
  panel(10, 0.9, 0xd4af37, 1.5, [-7, 2.5, 0], [0, Math.PI / 2, 0]);
  // Cool strip on the opposite side.
  panel(10, 0.9, 0xdfe8f2, 4, [7, 2.5, 0], [0, -Math.PI / 2, 0]);
  // Neutral front wash.
  panel(8, 2, 0xffffff, 0.8, [0, 2, 8], [0, Math.PI, 0]);
  // Neutral floor bounce — subtle, not a floodlight.
  panel(8, 5, 0xffffff, 0.3, [0, 0.05, 0], [-Math.PI / 2, 0, 0]);
  return scene;
}

function getPmremEnv(renderer) {
  if (pmremCache.has(renderer)) return pmremCache.get(renderer);
  let tex = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    tex = pmrem.fromScene(makeStudioEnvScene(), 0.04).texture;
    pmrem.dispose();
  } catch (e) {
    tex = null;
  }
  pmremCache.set(renderer, tex);
  return tex;
}

/**
 * ROUND 4 — lazy PMREM. The round-3 version baked the PMREM env
 * SYNCHRONOUSLY at mount: ~9s per canvas on SwiftShader, and the
 * CHROME home mounts FOUR canvases at once, so opening the site
 * froze the main thread for ~37s (measured in-page) — the click
 * looked dead and the page read as broken/glitchy. Now the cheap
 * painted texture goes on immediately (first frame in ms) and the
 * PMREM bake upgrades the env on an idle callback, off the critical
 * path. If the bake never runs (tab hidden, slow device), the painted
 * texture is the env — never a freeze, never a blank.
 */
export function applyStudioEnv(scene, renderer, intensity = 0.85) {
  let cancelled = false;
  let idleId = 0;
  let timeoutId = 0;
  try {
    scene.environment = makeStudioEnvTexture();
    scene.environmentIntensity = intensity;
  } catch (e) {
    // No environment — the direct lights still carry the scene.
  }
  const upgrade = () => {
    if (cancelled) return;
    try {
      const tex = getPmremEnv(renderer);
      if (tex && !cancelled) {
        scene.environment = tex;
        scene.environmentIntensity = intensity;
      }
    } catch (e) {
      // Painted texture stays — no harm done.
    }
  };
  try {
    if (typeof window !== "undefined" && window.requestIdleCallback) {
      idleId = window.requestIdleCallback(upgrade, { timeout: 4000 });
    } else {
      timeoutId = window.setTimeout(upgrade, 600);
    }
  } catch (e) {
    // Painted texture stays.
  }
  return () => {
    cancelled = true;
    try {
      if (idleId && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    } catch (e) {
      // Ignore.
    }
  };
}
export function makeFloor(size = 90, color = 0x020202, roughness = 0.28) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      // ROUND 4: metalness 0.85 made the floor a mirror that swallowed
      // shadows — the car floated. 0.55 keeps a dark sheen while the
      // contact shadow + key-light shadow actually read.
      metalness: 0.55,
      envMapIntensity: 0.25,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  return floor;
}

/**
 * ROUND 4 — soft contact shadow: a dark radial ellipse that hugs the
 * car's footprint. The round-3 car floated because the floor is a
 * near-black metal plane (shadows barely read on it) and the light
 * pool was a faint additive glow. A real contact shadow grounds the
 * tyres instantly — the single cheapest realism win.
 */
export function makeContactShadow(width = 5.6, depth = 2.6, opacity = 0.55) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  // Elliptical falloff: scale the context, then a circular gradient
  // becomes an ellipse that fades to zero at every canvas edge.
  g.save();
  g.translate(128, 64);
  g.scale(1, 0.5);
  const grad = g.createRadialGradient(0, 0, 4, 0, 0, 126);
  grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
  grad.addColorStop(0.55, `rgba(0,0,0,${opacity * 0.55})`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(-128, -128, 256, 256);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

/** Annular arc sliver (curved glass panel) in the XY plane. */
export function makeLightPool(radius = 5.5) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,232,196,0.15)");
  grad.addColorStop(0.45, "rgba(212,175,55,0.06)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}
export function makeDust(count, color = 0xd4af37, size = 0.025, opacity = 0.6) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    pos[i] = (Math.random() - 0.5) * 20;
    pos[i + 1] = Math.random() * 8;
    pos[i + 2] = (Math.random() - 0.5) * 20;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

/** Rain streaks as LineSegments (3d version's hero Rain toggle). */
export function makeRain(count = 2600) {
  const arr = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 60;
    const y = Math.random() * 30;
    const z = (Math.random() - 0.5) * 40;
    arr.set([x, y, z, x + 0.15, y - 0.8, z + 0.12], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  const rain = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({
      color: 0xbfd8ff,
      transparent: true,
      opacity: 0.4,
    })
  );
  rain.userData.count = count;
  return rain;
}

export function stepRain(rain) {
  const arr = rain.geometry.attributes.position.array;
  for (let i = 0; i < arr.length; i += 6) {
    arr[i + 1] -= 0.55;
    arr[i + 4] -= 0.55;
    arr[i] += 0.06;
    arr[i + 3] += 0.06;
    if (arr[i + 1] < 0) {
      const nx = (Math.random() - 0.5) * 60;
      const nz = (Math.random() - 0.5) * 40;
      arr.set([nx, 30, nz, nx + 0.15, 29.2, nz + 0.12], i);
    }
  }
  rain.geometry.attributes.position.needsUpdate = true;
}
