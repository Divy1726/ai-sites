/* Real 3D car — "Streamline Coupe" by vinish.dev (CC BY 4.0).
   The GLB is embedded as base64 in carModel.js (the GitHub snapshot push
   rejects binary files). One template is parsed once and cached; every
   canvas gets its own clone with its own cloned geometries + materials,
   so paint changes and disposal in one canvas can never leak into
   another. No Draco/meshopt — stock GLTFLoader.parseAsync, no decoder.

   Model axes: metres, +Y up, facing +Z (front = grille end, +Z).
   Length ~4.9m along Z, width ~1.78m along X, height ~1.64m.
   Nodes: Streamline_Coupe (one merged mesh, 18 material groups) +
   4 separate wheel nodes (Wheel_FL/FR/RL/RR, pivots at the hubs,
   axles along X — spin them with rotation.x).

   Paint: the material named Paint_Silver (body shell + wheel centres).
   Per-car colour = recolour every Paint_Silver instance.
   Tail lamps: Lens_Red. Headlamp lenses: Lamp_Glass.

   Anatomy split: with splitBody, the merged body mesh is broken into
   one mesh per material group (geometry.clone + drawRange per group)
   and grouped into 7 logical parts + 4 wheel parts, each carrying
   userData.base / userData.explode / userData.explodeRot / userData.order
   — the same shape the old procedural builder returned, so the
   Anatomy canvas drives it unchanged. Chrome trim stays WITH the paint
   shell (it is attached to the body); Grille_Dark is its own part. */

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CHROME_CAR_MODEL_BASE64 } from "./carModel.js";

const WHEEL_NAMES = ["Wheel_FL", "Wheel_FR", "Wheel_RL", "Wheel_RR"];
const WHEEL_PART_KEYS = ["flWheel", "frWheel", "rlWheel", "rrWheel"];

/* Material name -> anatomy part. Chrome stays with the body shell. */
const ANATOMY_PARTS = {
  body: {
    materials: ["Paint_Silver", "Chrome"],
    explode: [0, 2.0, 0],
    order: 6,
  },
  glass: {
    materials: ["Glass"],
    explode: [0, 2.8, 0],
    order: 4,
  },
  grille: {
    materials: ["Grille_Dark"],
    explode: [0, 0.7, 2.4],
    order: 1,
  },
  lamps: {
    materials: ["Lamp_Glass"],
    explode: [0, 1.0, 2.6],
    order: 2,
  },
  tail: {
    materials: ["Lens_Red"],
    explode: [0, 0.8, -2.4],
    order: 3,
  },
  interior: {
    materials: ["Leather_Red", "Headliner", "Dash_Wood", "Dial", "Column"],
    explode: [0, 1.7, -0.9],
    order: 5,
  },
  chassis: {
    materials: [
      "Chassis",
      "Spring",
      "Exhaust",
      "Gap",
      "Trim",
      "Board_Rubber",
      "Wheel_Rim",
    ],
    explode: [0, 0.4, -1.7],
    order: 7,
  },
};

let templatePromise = null;

/** Parse the embedded GLB once; the returned scene is the template. */
function loadTemplate() {
  if (!templatePromise) {
    templatePromise = (async () => {
      const bytes = Uint8Array.from(atob(CHROME_CAR_MODEL_BASE64), (c) =>
        c.charCodeAt(0)
      );
      const gltf = await new GLTFLoader().parseAsync(bytes.buffer, "");
      return gltf.scene;
    })();
  }
  return templatePromise;
}

/**
 * Build one independent instance of the real car.
 * @param {{ color?: string, splitBody?: boolean }} opts
 * @returns {Promise<{ group, paintMats, lampMats, tailMats, wheels, parts,
 *   setPaint, dispose }>}
 */
export async function buildRealCar({ color = "#c0c0c0", splitBody = false } = {}) {
  const template = await loadTemplate();
  const group = template.clone();

  const paintMats = [];
  const lampMats = [];
  const tailMats = [];
  group.traverse((child) => {
    if (!child.isMesh) return;
    // Per-instance geometry + materials: disposal stays local to this
    // canvas and the cached template is never touched.
    child.geometry = child.geometry.clone();
    const mats = Array.isArray(child.material)
      ? child.material
      : [child.material];
    const clones = mats.map((m) => {
      const c = m.clone();
      if (c.name === "Paint_Silver") paintMats.push(c);
      if (c.name === "Lamp_Glass") lampMats.push(c);
      if (c.name === "Lens_Red") tailMats.push(c);
      return c;
    });
    child.material = Array.isArray(child.material) ? clones : clones[0];
    child.castShadow = true;
  });

  const paintColor = new THREE.Color(color);
  const setPaint = (next) => {
    paintColor.set(next);
    paintMats.forEach((m) => m.color.copy(paintColor));
  };
  setPaint(color);

  const wheels = [];
  WHEEL_NAMES.forEach((name) => {
    const w = group.getObjectByName(name);
    if (w) wheels.push(w);
  });

  const parts = {};
  if (splitBody) {
    // The glTF node "Streamline_Coupe" has a mesh AND 4 wheel children,
    // so GLTFLoader makes it a Group — getObjectByName returns the
    // Group (no .geometry), which crashed the split at .groups.
    // Find the real body mesh instead: the one whose material array
    // contains Paint_Silver. Wheels detach from their actual parent,
    // wherever that is.
    let bodyMesh = null;
    group.traverse((child) => {
      if (!child.isMesh || bodyMesh) return;
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      if (mats.some((m) => m?.name === "Paint_Silver")) bodyMesh = child;
    });
    if (bodyMesh) {
      // Wheels are children of the body node in the GLB — detach them
      // first (the body node sits at the origin, so their local
      // positions stay valid in car space).
      wheels.forEach((w) => {
        if (w.parent) w.parent.remove(w);
        group.add(w);
      });

      const matToPart = {};
      Object.entries(ANATOMY_PARTS).forEach(([key, def]) => {
        const grp = new THREE.Group();
        grp.userData.base = new THREE.Vector3(0, 0, 0);
        grp.userData.explode = new THREE.Vector3(...def.explode);
        grp.userData.explodeRot = new THREE.Vector3(0, 0, 0);
        grp.userData.order = def.order;
        parts[key] = grp;
        group.add(grp);
        def.materials.forEach((name) => {
          matToPart[name] = grp;
        });
      });

      // One mesh per material group: clone the geometry, keep only
      // that group's index range. The merged mesh is then discarded.
      bodyMesh.geometry.groups.forEach((g) => {
        const mat = bodyMesh.material[g.materialIndex];
        if (!mat) return;
        const geo = bodyMesh.geometry.clone();
        geo.clearGroups();
        geo.setDrawRange(g.start, g.count);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        (matToPart[mat.name] || parts.body).add(mesh);
      });
      group.remove(bodyMesh);
      bodyMesh.geometry.dispose();

      wheels.forEach((w, i) => {
        const base = w.position.clone();
        w.userData.base = base;
        const sx = Math.sign(base.x) || 1;
        const sz = Math.sign(base.z) || 1;
        w.userData.explode = new THREE.Vector3(sx * 1.6, 0.5, sz * 1.6);
        w.userData.explodeRot = new THREE.Vector3(0, 0, 0);
        // Right-side wheels carry a Y-PI node rotation (whitewall out);
        // the explode loop must add to it, never reset it to zero.
        w.userData.baseRot = new THREE.Vector3(
          w.rotation.x,
          w.rotation.y,
          w.rotation.z
        );
        w.userData.order = i < 2 ? 7 : 8;
        parts[WHEEL_PART_KEYS[i]] = w;
      });
    }
  }

  function dispose() {
    group.traverse((child) => {
      if (!child.isMesh) return;
      const geos = Array.isArray(child.geometry)
        ? child.geometry
        : [child.geometry];
      geos.forEach((g) => g?.dispose?.());
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      mats.forEach((m) => m?.dispose?.());
    });
  }

  return { group, paintMats, lampMats, tailMats, wheels, parts, setPaint, dispose };
}
