import { extension, limits, type Piece } from "./model";

export async function importFile(file: File, signal: AbortSignal): Promise<Piece> {
  signal.throwIfAborted();
  extension(file.name, file.size);
  const worker = new Worker(new URL("./import.worker.ts", import.meta.url), { type: "module" });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let cancel: () => void;
  try {
    return await new Promise<Piece>((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      timeout = setTimeout(() => reject(new Error("La lectura superó los 15 segundos.")), limits.timeout);
      worker.onerror = worker.onmessageerror = () => reject(new Error("Falló el lector local de Guitar Pro."));
      worker.onmessage = ({ data }) => data.piece ? resolve(data.piece) : reject(new Error(data.error));
      worker.postMessage(file);
    });
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel!);
    worker.terminate();
  }
}
