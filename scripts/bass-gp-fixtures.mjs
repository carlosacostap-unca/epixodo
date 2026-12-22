import { exporter, importer } from "@coderline/alphatab/core";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

// Original exercise: four empty measures followed by a repeated high fret.
// No downloaded files, transcriptions or user metadata are needed in CI.
export function binary(version = 4) {
  const chunks = [];
  const put = (...values) => chunks.push(Buffer.from(values));
  const pad = size => chunks.push(Buffer.alloc(size));
  const int = n => { const buf = Buffer.alloc(4); buf.writeInt32LE(n); chunks.push(buf); };
  const field = (s = "") => { int(s.length + 1); put(s.length, ...Buffer.from(s)); };
  const fixed = (s, length) => { put(s.length, ...Buffer.from(s)); pad(length - s.length); };
  const five = version === 5;
  fixed("FICHIER GUITAR PRO v" + version + ".00", 30);
  field("Estudio de prueba");
  for (let i = 1; i < (five ? 9 : 8); i++) field(i === 2 ? "Taller" : "");
  int(0);
  if (!five) put(0);
  if (version >= 4) pad(44);
  if (five) { pad(30); for (let i = 0; i < 11; i++) field(); }
  int(120); int(0);
  if (version >= 4) put(0);
  int(33); pad(64 * 12 - 4);
  if (five) { for (let i = 0; i < 38; i++) put(255); pad(4); }
  int(5); int(1);
  for (let i = 0; i < 5; i++) {
    if (i === 0) { put(3, 4, 4); if (five) pad(4); }
    else put(0);
    if (five) pad(3);
  }
  put(0); fixed("Cuerdas", 40);
  for (const n of [4, 43, 38, 33, 28, 0, 0, 0, 1, 1, 2, 24, 0, 0]) int(n);
  if (five) pad(45);
  for (let i = 0; i < 5; i++) {
    if (five) put(0);
    if (i < 4) {
      int(1); put(64, 0, 0, 0);
      if (five) pad(2);
    } else {
      int(8);
      for (let j = 0; j < 8; j++) {
        put(0, 1, 8, 32, 1, 15);
        if (five) pad(3);
      }
    }
    if (five) int(0);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export const exercise = () => importer.ScoreLoader.loadScoreFromBytes(binary());
export function container(version, compressed = false) {
  const exported = new exporter.Gp7Exporter().export(exercise());
  const gpif = strFromU8(unzipSync(exported)["Content/score.gpif"]);
  const xml = strToU8(gpif.replace(/<GPVersion>[^<]+/, "<GPVersion>" + version + ".0.0"));
  if (version !== 6) return zipSync({ "Content/score.gpif": xml, "Content/skip": strToU8("unused") });
  const count = Math.ceil(xml.length / 4096);
  const disk = new Uint8Array(4 + (count + 2) * 4096);
  disk.set(strToU8("BCFS"));
  const directory = new DataView(disk.buffer, 4100);
  directory.setUint32(0, 2, true);
  disk.set(strToU8("score.gpif"), 4104);
  directory.setUint32(140, xml.length, true);
  for (let i = 0; i < count; i++) directory.setUint32(148 + 4 * i, i + 2, true);
  disk.set(xml, 8196);
  if (!compressed) return disk;
  const literal = new Uint8Array(8 + Math.ceil(disk.length * 11 / 8));
  literal.set(strToU8("BCFZ"));
  new DataView(literal.buffer).setUint32(4, disk.length, true);
  let bit = 64;
  for (const byte of disk) for (let k = 10; k >= 0; k--, bit++) {
    literal[bit >> 3] |= (((512 | byte) >> k) & 1) << (7 - (bit & 7));
  }
  return literal;
}
