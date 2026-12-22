import { readPiece } from "./reader";
import { ImportError } from "./model";

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    self.postMessage({ piece: readPiece(data.name, new Uint8Array(await data.arrayBuffer())) });
  } catch (error) {
    self.postMessage({ error: error instanceof ImportError ? error.message : "No se pudo leer el archivo local." });
  }
};
