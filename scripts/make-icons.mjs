// App-Icons ohne externe Abhaengigkeiten.
// Motiv: der Kalorien-Fortschrittsring der App als Umlaufbahn auf Minze,
// am Ende der Bahn ein kleiner rosa Planet. Dieselben Masse stehen in
// public/favicon.svg.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
const crc32 = (b) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const png = (w, h, rgba) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++)
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** Weiche Kante: Abstand zur Sollkante in Deckung umrechnen. */
const cover = (d) => clamp01(0.5 - d);

const MINZE = [201, 238, 219];
const SPUR = [255, 250, 240]; // Restbahn
const FLIEDER = [176, 140, 240]; // gefuellter Teil, wie --progress
const ROSA = [255, 159, 190]; // Planet
const PROGRESS = 0.7; // Anteil des gefuellten Rings

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const corner = size * 0.225; // iOS-artige Rundung
  const R = size * (150 / 512); // Ringradius
  const w = size * (31 / 512); // halbe Ringstaerke
  const planet = size * (47 / 512); // Radius des Planeten
  const hof = size * (61 / 512); // Abstand rundherum in Minze
  const endAngle = PROGRESS * Math.PI * 2;

  // Endpunkte fuer die runden Abschluesse
  const capAt = (a) => [c + R * Math.sin(a), c - R * Math.cos(a)];
  const [cap1x, cap1y] = capAt(0);
  const [cap2x, cap2y] = capAt(endAngle);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const px = x + 0.5,
        py = y + 0.5;

      // Abgerundetes Quadrat
      const dx = Math.abs(px - c) - (c - corner);
      const dy = Math.abs(py - c) - (c - corner);
      const outside =
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
        Math.min(Math.max(dx, dy), 0) -
        corner;
      const bg = cover(outside);

      // Ringband
      const dist = Math.hypot(px - c, py - c);
      const band = cover(Math.abs(dist - R) - w);

      // Winkel ab oben im Uhrzeigersinn
      let a = Math.atan2(px - c, c - py);
      if (a < 0) a += Math.PI * 2;

      // Gefuellter Bogen inklusive runder Enden
      let arc = a <= endAngle ? band : 0;
      for (const [cx, cy] of [
        [cap1x, cap1y],
        [cap2x, cap2y],
      ]) {
        arc = Math.max(arc, cover(Math.hypot(px - cx, py - cy) - w));
      }

      // Von unten nach oben: Bahn, Bogen, Hof, Planet.
      const p = Math.hypot(px - cap2x, py - cap2y);
      const ebenen = [
        [SPUR, band],
        [FLIEDER, arc],
        [MINZE, cover(p - hof)],
        [ROSA, cover(p - planet)],
      ];
      for (let k = 0; k < 3; k++) {
        let wert = MINZE[k];
        for (const [farbe, deckung] of ebenen)
          wert = wert * (1 - deckung) + farbe[k] * deckung;
        rgba[i + k] = Math.round(wert);
      }
      rgba[i + 3] = Math.round(bg * 255);
    }
  }
  return png(size, size, rgba);
}

const ziel = process.argv[2];
for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  writeFileSync(`${ziel}/${name}`, render(size));
  console.log("geschrieben:", name);
}
