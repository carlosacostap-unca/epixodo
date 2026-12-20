// One graph for this screen. Monitoring, previews and the transport have
// independent lifetimes, including while a permission request is in flight.
export function createAudioBus() {
  let context: AudioContext | null = null;
  const clients = new Set<"input" | "preview" | "player">();
  return {
    open(client: "input" | "preview" | "player") {
      if (!context || context.state === "closed") context = new AudioContext({ latencyHint: "interactive" });
      clients.add(client);
      if (context.state !== "running") void context.resume().catch(() => {});
      return context;
    },
    release(client: "input" | "preview" | "player") {
      clients.delete(client);
      if (context && !clients.size) {
        void context.close().catch(() => {});
        context = null;
      }
    },
  };
}
export type AudioBus = ReturnType<typeof createAudioBus>;
