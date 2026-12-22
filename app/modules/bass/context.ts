// One graph for this screen. Monitoring, previews and the transport have
// independent lifetimes, including while a permission request is in flight.
type Client = "input" | "preview" | "player" | "reference" | "review" | "score";
const musical = (client: Client) => client !== "input" && client !== "reference";
export function createAudioBus() {
  let context: AudioContext | null = null;
  const clients = new Set<Client>();
  const listeners = new Set<() => void>();
  const interrupts = new Set<() => void>();
  const scores = new Set<() => void>();
  const interruptScore = () => scores.forEach(fn => fn());
  return {
    playing: () => [...clients].some(musical),
    interruptScore,
    onScoreInterrupt(listener: () => void) {
      scores.add(listener);
      return () => { scores.delete(listener); };
    },
    onReviewInterrupt(listener:()=>void) {
      interrupts.add(listener);
      return ()=>{interrupts.delete(listener);};
    },
    onPlayback(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open(client: Client) {
      if (client !== "input" && client !== "score") interruptScore();
      if (client!=="input" && client!=="review") interrupts.forEach(fn=>fn());
      if (!context || context.state === "closed") context = new AudioContext({ latencyHint: "interactive" });
      clients.add(client);
      if (musical(client)) listeners.forEach(listener => listener());
      if (context.state !== "running") void context.resume().catch(() => {});
      return context;
    },
    release(client: Client) {
      if (!clients.delete(client)) return;
      if (musical(client)) listeners.forEach(listener => listener());
      if (context && !clients.size) {
        void context.close().catch(() => {});
        context = null;
      }
    },
  };
}
export type AudioBus = ReturnType<typeof createAudioBus>;
