// Painted marble / arcade / duomo / site-dirt textures used by the library pieces. They are generic (a warm
// marble ashlar, a round-arched gallery, a striped cathedral wall, a dirt ring), not Pisa-specific code.
import * as THREE from "three";
import { ctex } from "../paint";

const MARBLE = "#efe7d6", MARBLE_DK = "#d9cfbb", VEIN = "#c9c0b0";

/** warm white marble ashlar: courses every 64 px, faint grey veins, soft block joints (1024 px = 8 m) */
export const marbleTex = () => ctex("marbleHD", 1024, 1024, (g, r) => {
  g.fillStyle = MARBLE; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 64) {
    let x = -r() * 160;
    while (x < 1024) {
      const w = 110 + r() * 150, t = r();
      g.fillStyle = t < 0.3 ? "#f3ece0" : t < 0.6 ? "#ebe2d0" : "#e7ddca"; g.fillRect(x + 2, y + 2, w - 3, 61);
      x += w;
      g.fillStyle = MARBLE_DK; g.fillRect(x - 1, y, 2, 64);
    }
    g.fillStyle = MARBLE_DK; g.fillRect(0, y, 1024, 2);
  }
  g.strokeStyle = VEIN; g.lineWidth = 1.5; g.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) { g.beginPath(); let x = r() * 1024, y = r() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += r() * 60; g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
});

/** one gallery level's arcade around the full circumference: n arches; columns, archivolts and the balustrade band opaque,
 *  the openings transparent (alphaTest), so the ink pass draws every arch against the core behind it */
export const arcadeTex = (key: string, n: number, W = 4096, H = 640) => ctex(key, W, H, (g) => {
  const cw = W / n, top = 0.16 * H, bal = 0.86 * H, colW = cw * 0.2, rArch = (cw - colW) / 2, spring = top + 0.04 * H + rArch;
  g.fillStyle = MARBLE; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.moveTo(cx - rArch, bal); g.lineTo(cx - rArch, spring); g.arc(cx, spring, rArch, Math.PI, 0); g.lineTo(cx + rArch, bal); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = "source-over";
  g.strokeStyle = MARBLE_DK; g.lineWidth = 6;
  for (let i = 0; i < n; i++) { // archivolt rings + capitals
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.arc(cx, spring, rArch + 10, Math.PI, 0); g.stroke();
    g.fillStyle = MARBLE_DK; g.fillRect(i * cw - colW * 0.65, spring - 14, colW * 1.3, 14);
  }
  g.fillStyle = MARBLE_DK; g.fillRect(0, top - 6, W, 8); g.fillRect(0, bal, W, 6);
  g.fillStyle = "#e6ddca"; g.fillRect(0, bal + 6, W, H - bal - 6);
});

/** ground floor: blind arcade of tall arches (recess painted darker), opaque */
export const blindTex = () => ctex("blindArcade", 4096, 1024, (g) => {
  const n = 15, cw = 4096 / n, colW = cw * 0.16, rA = (cw - colW) / 2, spring = 0.32 * 1024, base = 0.94 * 1024;
  g.fillStyle = MARBLE; g.fillRect(0, 0, 4096, 1024);
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.moveTo(cx - rA, base); g.lineTo(cx - rA, spring); g.arc(cx, spring, rA, Math.PI, 0); g.lineTo(cx + rA, base); g.closePath();
    g.fillStyle = "#ddd2bd"; g.fill(); g.strokeStyle = "#b9ae9a"; g.lineWidth = 8; g.stroke();
    g.beginPath(); g.arc(cx, spring, rA + 14, Math.PI, 0); g.strokeStyle = MARBLE_DK; g.lineWidth = 10; g.stroke();
    // lozenge inlay + a door on the front arch
    g.fillStyle = "#c7bba5"; g.beginPath(); g.moveTo(cx, spring - 60); g.lineTo(cx + 34, spring - 26); g.lineTo(cx, spring + 8); g.lineTo(cx - 34, spring - 26); g.closePath(); g.fill();
  }
  g.fillStyle = MARBLE_DK; g.fillRect(0, base, 4096, 1024 - base);
});

/** striped cathedral marble with a blind arcade row (8 m tile) */
export const duomoTex = () => ctex("duomoWall", 1024, 1024, (g) => {
  g.fillStyle = "#efe7d6"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 96) { g.fillStyle = "#b9b4ae"; g.fillRect(0, y, 1024, 22); }
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256;
    g.beginPath(); g.moveTo(cx - 90, 900); g.lineTo(cx - 90, 520); g.arc(cx, 520, 90, Math.PI, 0); g.lineTo(cx + 90, 900); g.closePath();
    g.fillStyle = "#ddd3c1"; g.fill(); g.strokeStyle = "#a9a39b"; g.lineWidth = 10; g.stroke();
    g.fillStyle = "#3b4150"; g.fillRect(cx - 26, 600, 52, 120);
  }
});

export const dirtTex = () => ctex("siteDirt", 1024, 1024, (g, r) => {
  g.fillStyle = "#b9966a"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "#a8855c" : "#c7a677"; const s = 4 + r() * 14; g.fillRect(r() * 1024, r() * 1024, s, s * 0.7); }
});

/** tube (open cylinder) with rows ordered bottom -> top, so drawRange can reveal it course by course */
export const tube = (r: number, h: number, radial = 64, rows = 24, uRep = 1, vRep = 1) => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= radial; i++) {
    const a = (i / radial) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    pos.push(r * x, (h * j) / rows, r * z); nor.push(x, 0, z); uv.push((i / radial) * uRep, (j / rows) * vRep);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < radial; i++) {
    const a = j * (radial + 1) + i, b = a + 1, c = a + radial + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  (g.userData as { rows: number; radial: number }).rows = rows; (g.userData as { rows: number; radial: number }).radial = radial;
  return g;
};
export const ringUp = (r0: number, r1: number, y: number, seg = 64) => { const g = new THREE.RingGeometry(r0, r1, seg, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
export const disc = (r0: number, h: number, y: number, seg = 64) => new THREE.CylinderGeometry(r0, r0, h, seg, 1).translate(0, y + h / 2, 0);
