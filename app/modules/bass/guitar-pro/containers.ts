import { Inflate, zipSync } from "fflate";
import { ImportError, limits } from "./model";

const ascii = new TextDecoder();
const damaged = () => new ImportError("El contenedor está dañado o incompleto.");
function budget(bytes: number) {
  if (bytes > limits.expanded) throw new ImportError("El contenido expandido supera los 64 MiB.");
}

// Read the directory first. Never inflate audio, images, styles or other attachments.
// Limit actual output too, even when the ZIP reports an incorrect length.
function fromZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = (p: number) => view.getUint16(p, true);
  const u32 = (p: number) => view.getUint32(p, true);
  let end = bytes.length - 22;
  while (end >= 0 && u32(end) !== 0x06054b50) end--;
  if (end < 0 || end + 22 + u16(end + 20) !== bytes.length || u32(end + 4)) throw damaged();
  let pos = u32(end + 16), total = 0;
  const directory = pos;
  let score: { data: Uint8Array; method: number; size: number; crc: number } | undefined;
  for (let i = 0; i < u16(end + 10); i++) {
    if (u32(pos) !== 0x02014b50 || (u16(pos + 8) & 1)) throw damaged();
    const method = u16(pos + 10), packed = u32(pos + 20), size = u32(pos + 24);
    budget(total += size);
    const name = ascii.decode(bytes.subarray(pos + 46, pos + 46 + u16(pos + 28)));
    const local = u32(pos + 42);
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    if (u32(local) !== 0x04034b50 || start + packed > directory || u16(local + 8) !== method) throw damaged();
    if (/(^|\/)score\.gpif$/.test(name)) {
      if (score || ![0, 8].includes(method)) throw damaged();
      score = { data: bytes.subarray(start, start + packed), method, size, crc: u32(pos + 16) };
    }
    pos += 46 + u16(pos + 28) + u16(pos + 30) + u16(pos + 32);
  }
  if (!score || pos !== end) throw damaged();
  const { data, method, size, crc } = score;
  const xml = new Uint8Array(size);
  let offset = 0;
  if (method === 8) {
    const stream = new Inflate(chunk => {
      if (offset + chunk.length > size) throw damaged();
      xml.set(chunk, offset);
      offset += chunk.length;
    });
    for (let i = 0; i < data.length; i += 4096) {
      stream.push(data.subarray(i, i + 4096), i + 4096 >= data.length);
    }
  } else {
    xml.set(data);
    offset = data.length;
  }
  if (offset !== size) throw damaged();
  return { xml, crc };
}

// GP6 uses an MSB-first bit stream with reversed offset and count fields.
function unpack(bytes: Uint8Array) {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  budget(size);
  const output = new Uint8Array(size);
  let bit = 64, pos = 0;
  function read(count: number, reverse = false) {
    if (bit + count > bytes.length * 8) throw damaged();
    let value = 0;
    for (let i = 0; i < count; i++, bit++) {
      const next = (bytes[bit >> 3] >> (7 - (bit & 7))) & 1;
      value |= next << (reverse ? i : count - i - 1);
    }
    return value;
  }
  while (pos < size) {
    if (read(1)) {
      const width = read(4), distance = read(width, true);
      const length = Math.min(distance, read(width, true));
      if (distance > pos || pos + length > size) throw damaged();
      output.copyWithin(pos, pos - distance, pos - distance + length);
      pos += length;
    } else {
      const length = read(2, true);
      if (pos + length > size) throw damaged();
      for (let i = 0; i < length; i++) output[pos++] = read(8);
    }
  }
  return output;
}

function fromGpx(source: Uint8Array) {
  const bytes = ascii.decode(source.subarray(0, 4)) === "BCFZ" ? unpack(source) : source;
  if (ascii.decode(bytes.subarray(0, 4)) !== "BCFS") throw damaged();
  const data = bytes.subarray(4);
  const view = new DataView(data.buffer, data.byteOffset, data.length);
  const sector = 4096;
  for (let pos = sector; pos + sector <= data.length; pos += sector) {
    if (view.getUint32(pos, true) !== 2 ||
        ascii.decode(data.subarray(pos + 4, pos + 15)) !== "score.gpif\0") continue;
    const size = view.getUint32(pos + 140, true);
    if (size > data.length) throw damaged();
    const xml = new Uint8Array(size);
    const used = new Set<number>();
    for (let i = 0; i * sector < size; i++) {
      const at = view.getUint32(pos + 148 + i * 4, true) * sector;
      const end = at + Math.min(sector, size - i * sector);
      if (!at || used.has(at) || end > data.length) throw damaged();
      used.add(at);
      xml.set(data.subarray(at, end), i * sector);
    }
    return { xml, crc: undefined };
  }
  throw damaged();
}

export function scoreContainer(bytes: Uint8Array, gpx: boolean) {
  const { xml, crc } = gpx ? fromGpx(bytes) : fromZip(bytes);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(xml);
  const format = Number(text.match(/<GPVersion>\s*(\d+)\./)?.[1]);
  if (!(gpx ? format === 6 : format === 7 || format === 8) || !/<\/GPIF>\s*$/.test(text)) {
    throw new ImportError("Versión de Guitar Pro no admitida o partitura incompleta.");
  }
  for (const [tag, max] of [["Track", limits.tracks], ["MasterBar", limits.bars], ["Note", limits.events]] as const) {
    let count = 0;
    for (const match of text.matchAll(new RegExp("<" + tag + "(?=[\\s>])", "g"))) {
      if (match && ++count > max) throw new ImportError("Demasiados elementos de tipo " + tag + ".");
    }
  }
  // Both generations use GPIF. Feed only this document to the GPIF importer.
  const clean = zipSync({ "Content/score.gpif": xml }, { level: 0 });
  if (crc !== undefined && new DataView(clean.buffer).getUint32(14, true) !== crc) throw damaged();
  return { format, clean };
}
