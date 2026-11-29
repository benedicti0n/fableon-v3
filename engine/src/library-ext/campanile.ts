// New set piece (F6.4): a square Venetian campanile with a brick shaft, belfry loggia,
// attic and pyramid spire. State: crack 0..1 (north wall), collapse 0..1 (shaft drops,
// spire last, rubble cone grows). Anchors: top, belfry, base, northCrack.
import * as THREE from "three";
import { boxGeo, lam, V } from "../core/build";
import { ctex, rep } from "../core/paint";
import type { AnchorFrame, BuiltPiece, PieceDef } from "../core/library/pieces/types";

const DEFAULTS = { width: 12, height: 50, belfry: 9, attic: 3, spire: 13, plinth: 14 };

const brickTex = () => ctex("campanileBrick", 512, 512, (g) => {
  g.fillStyle = "#b96a44"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    g.fillStyle = row % 2 ? "#ad603c" : "#c57950"; g.fillRect(0, y, 512, 30);
    g.fillStyle = "#ead6b2";
    for (let x = row % 2 ? 16 : -16; x < 512; x += 64) g.fillRect(x, y, 4, 30);
  }
  g.fillStyle = "rgba(255,235,200,0.18)";
  for (let i = 0; i < 900; i++) g.fillRect((i * 73) % 512, (i * 197) % 512, 2, 2);
});

const frame = (o: THREE.Object3D): AnchorFrame => {
  o.updateWorldMatrix(true, false);
  const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const x = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 0).normalize();
  const y = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 1).normalize();
  const z = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 2).normalize();
  return { pos: [p.x, p.y, p.z], x: [x.x, x.y, x.z], y: [y.x, y.y, y.z], z: [z.x, z.y, z.z] };
};

const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export const campanile: PieceDef = {
  type: "campanile",
  meta: {
    category: "library",
    description: "Square Venetian campanile: brick shaft, belfry loggia, attic, pyramid spire; crack and collapse states",
    params: {
      width: { type: "number", default: 10, description: "shaft width (m)" },
      height: { type: "number", default: 50, description: "shaft height (m)" },
      belfry: { type: "number", default: 9, description: "belfry loggia height (m)" },
      attic: { type: "number", default: 3, description: "attic height (m)" },
      spire: { type: "number", default: 11, description: "pyramid spire height (m)" },
      plinth: { type: "number", default: 12, description: "base plinth width (m)" },
    },
    anchorsAreWorld: true,
    anchors: [
      { name: "top", description: "spire tip" },
      { name: "belfry", description: "belfry floor" },
      { name: "base", description: "plinth centre" },
      { name: "northCrack", description: "middle of the north-wall crack" },
    ],
  },
  build(params, ctx) {
    const P = { ...DEFAULTS, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) };
    const W = n(P.width, 10), H = n(P.height, 50), B = n(P.belfry, 9), A = n(P.attic, 3), S = n(P.spire, 11), PL = n(P.plinth, 12);
    const root = new THREE.Group();
    const brick = lam("campBrickMat", () => ({ map: rep(brickTex(), 3, 10) }));
    const stone = lam("campStoneMat", () => ({ color: "#d8c8a8" }));
    const dark = lam("campDarkMat", () => ({ color: "#2a1a12" }));
    const copper = lam("campCopperMat", () => ({ color: "#6a8b76" }));

    const mesh = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    };

    const shaft = new THREE.Group(); root.add(shaft);
    mesh(shaft, PL, 1.2, PL, 0, 0.6, 0, stone);
    mesh(shaft, W, H, W, 0, H / 2 + 1.2, 0, brick);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(shaft, 0.9, H, 0.9, sx * (W / 2 - 0.45), H / 2 + 1.2, sz * (W / 2 - 0.45), stone);
    for (const y of [H * 0.33, H * 0.66]) mesh(shaft, W + 0.7, 0.38, W + 0.7, 0, y + 1.2, 0, stone);
    mesh(shaft, W + 2, 1.0, W + 2, 0, H + 1.7, 0, stone);

    // north-wall crack: a jagged dark line from y 8 to H - 4
    const crack = new THREE.Group(); shaft.add(crack);
    const cw = 0.28;
    for (let i = 0; i < 9; i++) {
      const y = 9 + i * ((H - 14) / 8), x = ((i % 2) ? 0.7 : -0.5) + Math.sin(i * 2.1) * 0.35;
      const seg = mesh(crack, cw, (H - 14) / 8 + 0.3, 0.18, x, y, -W / 2 - 0.06, dark);
      seg.rotation.z = (i % 2 ? 1 : -1) * 0.08;
    }

    const belfry = new THREE.Group(); root.add(belfry);
    const by = H + 2.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(belfry, 1.2, B, 1.2, sx * (W / 2 - 0.6), by + B / 2, sz * (W / 2 - 0.6), stone);
    mesh(belfry, W + 1, 0.9, W + 1, 0, by + B + 0.45, 0, stone);
    mesh(belfry, W, A, W, 0, by + B + A / 2 + 0.9, 0, brick);
    // arched recesses on all four faces of the loggia
    const aw = W * 0.56, ah = B * 0.72;
    const arch = new THREE.Shape();
    arch.moveTo(-aw / 2, 0); arch.lineTo(-aw / 2, ah - aw / 2);
    arch.absarc(0, ah - aw / 2, aw / 2, Math.PI, 0, true);
    arch.lineTo(aw / 2, 0); arch.closePath();
    const archGeo = new THREE.ShapeGeometry(arch, 16);
    const archMat = lam("campArch", () => ({ color: "#3a2418", side: THREE.DoubleSide }));
    const archOuter = new THREE.Shape();
    archOuter.moveTo(-aw * 0.62, 0); archOuter.lineTo(-aw * 0.62, ah - aw / 2);
    archOuter.absarc(0, ah - aw / 2, aw * 0.62, Math.PI, 0, true);
    archOuter.lineTo(aw * 0.62, 0); archOuter.closePath();
    const archStone = new THREE.ShapeGeometry(archOuter, 16);
    const faces: [number, number, number, number][] = [[0, 0, W / 2 + 0.02, 0], [0, 0, -W / 2 - 0.02, Math.PI], [W / 2 + 0.02, 0, 0, Math.PI / 2], [-W / 2 - 0.02, 0, 0, -Math.PI / 2]];
    for (const [x, , z, ry] of faces) {
      const border = new THREE.Mesh(archStone, stone);
      border.position.set(x, by + 0.6, z); border.rotation.y = ry; belfry.add(border);
      const m = new THREE.Mesh(archGeo, archMat);
      m.position.set(x + (ry === 0 ? 0 : Math.sign(x) * 0.015), by + 0.75, z + (ry === 0 ? 0.015 : 0));
      m.rotation.y = ry; belfry.add(m);
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.3), stone);
      key.position.set(x, by + 0.75 + ah, z); key.rotation.y = ry; belfry.add(key);
    }

    const spire = new THREE.Group(); root.add(spire);
    mesh(spire, W * 0.86, 0.5, W * 0.86, 0, by + B + A + 1.15, 0, stone);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(W * 0.72, S, 4), copper);
    sp.rotation.y = Math.PI / 4; sp.position.y = by + B + A + 1.2 + S / 2; sp.castShadow = true; spire.add(sp);
    const angel = new THREE.Group(); angel.position.y = by + B + A + 1.2 + S + 0.6; spire.add(angel);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lam("campGold", () => ({ color: "#c8a24a" }))); angel.add(ball);
    mesh(angel, 1.8, 0.16, 0.16, 0, 0.2, 0, stone);

    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), lam("campClock", () => ({ color: "#f1e7c8" })));
    clock.position.set(0, H * 0.72 + 1.2, W / 2 + 0.03); shaft.add(clock);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.06), dark);
    hand.position.set(0, H * 0.72 + 1.7, W / 2 + 0.06); shaft.add(hand);

    const rubbleMat = lam("campRubble", () => ({ map: rep(brickTex(), 6, 3), color: "#d08a5e" }));
    const rgeo = new THREE.ConeGeometry(W * 1.8, 16, 10).toNonIndexed();
    const rp = rgeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const y = rp.getY(i);
      if (y < 7.9) {
        const h = Math.sin(i * 12.9898) * 43758.5453;
        rp.setX(i, rp.getX(i) + (h - Math.floor(h) - 0.5) * 2.2);
        rp.setZ(i, rp.getZ(i) + (Math.sin(i * 7.31) * 43758.5453 % 1 - 0.5) * 2.2);
        rp.setY(i, y + (Math.sin(i * 3.77) * 43758.5453 % 1 - 0.5) * 1.2);
      }
    }
    rgeo.computeVertexNormals();
    const rubble = new THREE.Mesh(rgeo, rubbleMat);
    rubble.position.y = 8; rubble.visible = false; rubble.castShadow = true; rubble.receiveShadow = true; root.add(rubble);
    const rocks = new THREE.Group(); root.add(rocks);
    for (let i = 0; i < 40; i++) {
      const a = (i / 26) * Math.PI * 2 + 0.2, r = W * (0.5 + ((i * 37) % 100) / 100 * 1.4);
      const mat = i % 3 === 0 ? stone : (i % 3 === 1 ? brick : rubbleMat);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + ((i * 17) % 100) / 100 * 2.2, 0), mat);
      rock.position.set(Math.cos(a) * r, 1.0 + ((i * 29) % 100) / 100 * 6.5, Math.sin(a) * r);
      rock.rotation.set(i, i * 1.7, i * 0.4); rock.castShadow = true; rocks.add(rock);
    }

    const anchors: BuiltPiece["anchors"] = {
      base: () => frame(shaft),
      top: (_a, state) => ({ ...frame(spire), pos: [0, by + B + A + 1.2 + S - (state.collapse ?? 0) * 60, 0] }),
      belfry: (_a, state) => ({ ...frame(belfry), pos: [0, by - (state.collapse ?? 0) * 58, 0] }),
      northCrack: () => ({ ...frame(shaft), pos: [0, H * 0.5, -W / 2 - 0.2] }),
    };

    return { root, anchors, params, userData: { shaft, belfry, spire, crack, rubble, rocks, by, B, A, S, H } } as BuiltPiece;
  },
  pose(piece, state) {
    const u = (piece as BuiltPiece & { userData?: Record<string, unknown> }).userData as {
      shaft: THREE.Group; belfry: THREE.Group; spire: THREE.Group; crack: THREE.Group;
      rubble: THREE.Mesh; rocks: THREE.Group; by: number; B: number; A: number; S: number; H: number;
    } | undefined;
    if (!u) return;
    const c = Math.max(0, Math.min(1, state.collapse ?? 0));
    u.crack.children.forEach((m, i) => { m.visible = (state.crack ?? 0) >= i / u.crack.children.length; });
    u.shaft.position.y = -c * u.H * 0.95;
    u.shaft.visible = c < 0.98;
    u.belfry.position.y = -c * u.H * 0.95;
    u.belfry.visible = c < 0.98;
    u.spire.position.y = -c * u.H * 0.95 - Math.max(0, (c - 0.7) / 0.3) * 8;
    u.belfry.position.x = c * 1.1;
    u.spire.position.x = c * 1.8;
    u.spire.rotation.z = -c * 0.18;
    u.spire.visible = c < 0.98;
    u.rubble.visible = c > 0;
    u.rubble.scale.set(1, Math.max(0.05, c), 1);
    u.rubble.position.y = 8 * c;
    u.rocks.visible = c > 0;
    u.rocks.scale.setScalar(Math.max(0.05, c));
  },
};
