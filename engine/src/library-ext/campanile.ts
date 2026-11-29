// New set piece (F6.4): a square Venetian campanile with a brick shaft, belfry loggia,
// attic and pyramid spire. State: crack 0..1 (north wall), collapse 0..1 (shaft drops,
// spire last, rubble cone grows). Anchors: top, belfry, base, northCrack.
import * as THREE from "three";
import { boxGeo, lam, V } from "../core/build";
import { ctex, rep } from "../core/paint";
import type { AnchorFrame, BuiltPiece, PieceDef } from "../core/library/pieces/types";

const DEFAULTS = { width: 12, height: 50, belfry: 9, attic: 3, spire: 13, plinth: 14, steps: 3 };

const brickTex = () => ctex("campanileBrick", 512, 512, (g) => {
  g.fillStyle = "#b96a44"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    g.fillStyle = row % 2 ? "#a9603f" : "#bd744e"; g.fillRect(0, y, 512, 60);
    g.fillStyle = "#d9c3a2";
    for (let x = row % 2 ? 32 : -32; x < 512; x += 128) g.fillRect(x, y, 6, 60);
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
      steps: { type: "int", default: 3, description: "collapse steps (house of cards)" },
    },
    anchorsAreWorld: true,
    anchors: [
      { name: "top", description: "spire tip" },
      { name: "belfry", description: "belfry floor" },
      { name: "base", description: "plinth centre" },
      { name: "northCrack", description: "middle of the north-wall crack" },
      { name: "northWallBase", description: "bottom centre of the detachable north wall" },
    ],
  },
  build(params, ctx) {
    const P = { ...DEFAULTS, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) };
    const W = n(P.width, 10), H = n(P.height, 50), B = n(P.belfry, 9), A = n(P.attic, 3), S = n(P.spire, 11), PL = n(P.plinth, 12);
    const ST = Math.max(1, Math.round(n(P.steps, 3)));
    const root = new THREE.Group();
    const brick = lam("campBrickMat", () => ({ map: rep(brickTex(), 6, 18) }));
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

    // detachable north wall: a dark recess behind a brick panel that pivots out at its base
    const gap = mesh(shaft, W * 0.9, H * 0.97, 0.12, 0, H / 2 + 1.2, -W / 2 - 0.02, dark);
    const northWall = new THREE.Group(); shaft.add(northWall);
    northWall.position.set(0, 0, -W / 2 + 0.35);
    mesh(northWall, W, H, 0.7, 0, H / 2 + 1.2, 0, brick);

    // north-wall crack: a jagged dark line from y 8 to H - 4, on the detachable panel
    const crack = new THREE.Group(); northWall.add(crack);
    const cw = 0.28;
    for (let i = 0; i < 9; i++) {
      const y = 9 + i * ((H - 14) / 8), x = ((i % 2) ? 0.7 : -0.5) + Math.sin(i * 2.1) * 0.35;
      const seg = mesh(crack, cw, (H - 14) / 8 + 0.3, 0.18, x, y, -0.37, dark);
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
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), lam("campGold", () => ({ color: "#c8a24a" }))); angel.add(ball);
    mesh(angel, 1.8, 0.16, 0.16, 0, 0.2, 0, stone);

    const frags = new THREE.Group(); root.add(frags);
    const green = lam("campSpireFrag", () => ({ color: "#6a8b76" }));
    const gold = lam("campGoldFrag", () => ({ color: "#c8a24a" }));
    const wood = lam("campBeamFrag", () => ({ color: "#6b4a2e" }));
    const fragCone = new THREE.Mesh(new THREE.ConeGeometry(W * 0.5, 7, 4), green);
    fragCone.position.set(4.0, 9.5, 3.0); fragCone.rotation.set(0.5, 0.7, -0.9); fragCone.castShadow = true; frags.add(fragCone);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), gold);
    finial.position.set(5.8, 11.0, 2.2); frags.add(finial);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.18), gold);
    cross.position.set(5.8, 11.5, 2.2); cross.rotation.z = 0.4; frags.add(cross);
    for (let i = 0; i < 3; i++) {
      const a = -0.6 + i * 1.9, r = 7 + i * 2.2;
      const archFrag = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.38, 8, 14, Math.PI), stone);
      archFrag.position.set(Math.cos(a) * r, 7.6 + i * 0.7, Math.sin(a) * r);
      archFrag.rotation.set(1.3 + i * 0.2, a, 0.4); archFrag.castShadow = true; frags.add(archFrag);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25, r = 5 + (i % 3) * 3;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 8 + (i % 2) * 2), wood);
      beam.position.set(Math.cos(a) * r, 8.0 + (i % 3) * 0.6, Math.sin(a) * r);
      beam.rotation.set(0.2 * i, a, 0.5 + i * 0.2); beam.castShadow = true; frags.add(beam);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7, r = 4 + (i % 4) * 3.2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.2 + (i % 2), 1.0, 1.6), stone);
      block.position.set(Math.cos(a) * r, 7.4 + (i % 3) * 0.6, Math.sin(a) * r);
      block.rotation.set(i * 0.3, a, i * 0.2); block.castShadow = true; frags.add(block);
    }

    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), lam("campClock", () => ({ color: "#f1e7c8" })));
    clock.position.set(0, H * 0.72 + 1.2, W / 2 + 0.03); shaft.add(clock);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.06), dark);
    hand.position.set(0, H * 0.72 + 1.7, W / 2 + 0.06); shaft.add(hand);

    const rubbleMat = lam("campRubble", () => ({ map: rep(brickTex(), 3, 2), color: "#9c7058" }));
    const rgeo = new THREE.ConeGeometry(W * 1.35, 7, 14).toNonIndexed();
    const rp = rgeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const y = rp.getY(i);
      if (y < 5.9) {
        const h = Math.sin(i * 12.9898) * 43758.5453;
        rp.setX(i, rp.getX(i) + (h - Math.floor(h) - 0.5) * 2.2);
        rp.setZ(i, rp.getZ(i) + (Math.sin(i * 7.31) * 43758.5453 % 1 - 0.5) * 2.2);
        rp.setY(i, y + (Math.sin(i * 3.77) * 43758.5453 % 1 - 0.5) * 2.4);
      }
    }
    rgeo.computeVertexNormals();
    const rubble = new THREE.Mesh(rgeo, rubbleMat);
    rubble.position.y = 6; rubble.visible = false; rubble.castShadow = true; rubble.receiveShadow = true; root.add(rubble);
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
      top: (_a, state) => {
        const q = Math.floor(Math.max(0, Math.min(1, state.collapse ?? 0)) * ST) / ST;
        const top = Math.max(0, Math.min(1, state.collapseTop ?? 0));
        return { ...frame(spire), pos: [0, by + B + A + 1.2 + S - q * H * 0.95 - top * H * 0.22, 0] };
      },
      belfry: (_a, state) => {
        const q = Math.floor(Math.max(0, Math.min(1, state.collapse ?? 0)) * ST) / ST;
        const top = Math.max(0, Math.min(1, state.collapseTop ?? 0));
        return { ...frame(belfry), pos: [0, by - q * H * 0.95 - top * H * 0.18, 0] };
      },
      northCrack: () => ({ ...frame(shaft), pos: [0, H * 0.5, -W / 2 - 0.5] }),
      northWallBase: () => ({ ...frame(shaft), pos: [0, 0, -W / 2 - 0.05] }),
    };

    return { root, anchors, params, userData: { shaft, belfry, spire, crack, northWall, gap, brick, rubble, rocks, frags, by, B, A, S, H, ST } } as BuiltPiece;
  },
  pose(piece, state) {
    const u = (piece as BuiltPiece & { userData?: Record<string, unknown> }).userData as {
      shaft: THREE.Group; belfry: THREE.Group; spire: THREE.Group; crack: THREE.Group; northWall: THREE.Group; gap: THREE.Mesh;
      brick: THREE.MeshLambertMaterial; rubble: THREE.Mesh; rocks: THREE.Group; frags: THREE.Group; by: number; B: number; A: number; S: number; H: number; ST: number;
    } | undefined;
    if (!u) return;
    const c = Math.max(0, Math.min(1, state.collapse ?? 0));
    const q = c;
    const topState = Math.max(0, Math.min(1, state.collapseTop ?? 0));
    const top = topState > 0 ? topState : Math.min(1, c * 1.8);
    const detach = Math.max(0, Math.min(1, state.detach ?? 0));
    const rebuilt = Math.max(0, Math.min(1, state.rebuilt ?? 0));
    u.crack.children.forEach((m, i) => { m.visible = (state.crack ?? 0) > i / u.crack.children.length; });
    u.northWall.rotation.x = -detach * Math.PI * 0.018;
    u.gap.visible = detach > 0.01 && c < 0.98;
    u.shaft.position.y = -q * u.H * 1.2;
    u.shaft.visible = c < 0.999;
    u.belfry.position.y = -q * u.H * 1.2 - top * u.H * 1.2;
    u.belfry.visible = c < 0.999;
    u.spire.position.y = -q * u.H * 1.2 - top * u.H * 1.4;
    u.spire.rotation.z = -Math.max(0, top - 0.55) * 0.2;
    u.spire.visible = c < 0.999;
    u.rubble.visible = c > 0;
    u.rubble.scale.set(1, Math.max(0.05, c), 1);
    u.rubble.position.y = 3.5 * c;
    u.rocks.visible = c > 0;
    u.rocks.scale.setScalar(Math.max(0.05, c));
    u.frags.visible = c > 0;
    u.frags.scale.setScalar(Math.max(0.05, Math.min(1, c * 1.2)));
    u.brick.emissive.setRGB(0.14 * rebuilt, 0.11 * rebuilt, 0.06 * rebuilt);
  },
};
