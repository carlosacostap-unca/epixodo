import { Environment, io, Settings } from "@coderline/alphatab/core";
import { scoreContainer } from "./containers";
import { extension, ImportError, limits } from "./model";
import { normalize } from "./normalize";

const incomplete = () => new ImportError("La partitura está dañada o incompleta.");

// Check counts before alphaTab allocates the binary score. GP5 adds page settings,
// directions and (from 5.10) RSE fields to the earlier header.
function binary(bytes: Uint8Array, format: number, minor: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const five = format === 5, rse = five && minor >= 10;
  let pos = 31;
  function int() {
    const value = view.getInt32(pos, true);
    pos += 4;
    if (value < 0) throw incomplete();
    return value;
  }
  function strings(count: number) {
    if (count > 1000) throw incomplete();
    for (let i = 0; i < count; i++) {
      const length = int();
      pos += length;
    }
  }
  strings(five ? 9 : 8);
  strings(int());
  if (!five) pos++;
  if (format >= 4) {
    pos += 4;
    for (let i = 0; i < 5; i++) { pos += 4; strings(1); }
  }
  if (five) {
    pos += (rse ? 19 : 0) + 30;
    strings(11);
  }
  const bpm = int();
  pos += (rse ? 1 : 0) + 4 + Number(format >= 4) + 64 * 12 + (five ? 42 : 0);
  const bars = int(), tracks = int();
  if (!bpm || !bars || !tracks) throw incomplete();
  if (tracks > limits.tracks || bars > limits.bars) throw new ImportError("Se superan las 64 pistas o los 5.000 compases.");
  if (bars > 1000) throw new ImportError("El lector de GP3 a GP5 admite hasta 1.000 compases.");
  if (pos + bars + tracks * bars * 4 > bytes.length) throw incomplete();

  // The default binary reader tolerates short reads. Fail closed instead.
  const input = io.ByteBuffer.fromBuffer(bytes);
  const read = input.read.bind(input), byte = input.readByte.bind(input);
  input.readByte = () => {
    const value = byte();
    if (value < 0) throw incomplete();
    return value;
  };
  input.read = (buffer, offset, count) => {
    if (read(buffer, offset, count) !== count) throw incomplete();
    return count;
  };
  return input;
}

export function readPiece(name: string, bytes: Uint8Array) {
  const ext = extension(name, bytes.length);
  try {
    const header = new TextDecoder().decode(bytes.subarray(0, 31));
    const version = header.match(/^\x18FICHIER GUITAR PRO v([345])\.(\d\d)/);
    const detected = version ? "gp" + version[1] : header.startsWith("PK\x03\x04") ? "gp" :
      /^BCF[ZS]/.test(header) ? "gpx" : "";
    if (!detected) throw new ImportError("Cabecera de Guitar Pro inválida o incompleta.");
    if (detected !== ext) throw new ImportError("La extensión no coincide con el contenido del archivo.");
    const settings = new Settings();
    settings.importer.maxDecodingBufferSize = version ? bytes.length : limits.expanded;
    const container = version ? null : scoreContainer(bytes, ext === "gpx");
    const format = container?.format ?? Number(version![1]);
    const input = container ? io.ByteBuffer.fromBuffer(container.clean) : binary(bytes, format, Number(version![2]));
    // Never let format auto-detection fall back to a text importer.
    const importer = Environment.buildImporters().find(r => r.name === (container ? "Guitar Pro 7-8" : "Guitar Pro 3-5"));
    if (!importer) throw new ImportError("El lector de Guitar Pro no está disponible.");
    importer.init(input, settings);
    const score = importer.readScore();
    if (input.position > input.length) throw incomplete();
    return normalize(score, format);
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw incomplete();
  }
}
