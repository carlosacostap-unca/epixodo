import { videoId } from "./link";

export type VideoState = "loading" | "ready" | "playing" | "paused" | "buffering" | "ended";
export type VideoSnapshot = {
  session: number;
  video: string | null;
  at: number;
  duration: number;
  state: VideoState;
  seconds: number;
  frozenSeconds?: number;
  rate: number;
  rates: number[];
  canSeek: boolean;
};

type Player = {
  getVideoUrl?(): string;
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  seekTo(time: number, allowSeekAhead: boolean): void;
  pauseVideo(): void;
  destroy(): void;
};

type PlayerOptions = {
  videoId: string;
  width: string;
  height: string;
  playerVars: { origin: string; playsinline: 1; controls: 1; autoplay: 0 };
  events: {
    onReady(): void;
    onError(event: {data: number}): void;
    onStateChange(): void;
    onPlaybackRateChange(): void;
  };
};

type YouTube = { Player: new (node: HTMLElement, options: PlayerOptions) => Player };
type Host = Window & { YT?: YouTube; onYouTubeIframeAPIReady?: () => void };
let loading: Promise<YouTube> | undefined;

// The script's load event can precede availability of YT.Player.
export function loadPlayerAPI(host: Host = window): Promise<YouTube> {
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (loading) return loading;
  const script = host.document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  script.referrerPolicy = "strict-origin-when-cross-origin";
  const previous = host.onYouTubeIframeAPIReady;
  loading = new Promise<YouTube>((resolve, reject) => {
    function cleanup() {
      clearTimeout(timer);
      script.onerror = null;
      if (host.onYouTubeIframeAPIReady === ready) host.onYouTubeIframeAPIReady = previous;
    }
    function failure() {
      cleanup();
      script.remove();
      reject(new Error("No se pudo cargar YouTube. Revisá la conexión y los permisos de contenido externo."));
    }
    function ready() {
      if (host.YT?.Player) {
        cleanup();
        resolve(host.YT);
      } else failure();
      previous?.();
    }
    const timer = setTimeout(failure, 15000);
    host.onYouTubeIframeAPIReady = ready;
    script.onerror = failure;
    host.document.head.append(script);
  }).finally(() => { loading = undefined; });
  return loading;
}

export function videoError(code: number) {
  switch (code) {
    case 100: return "El video es privado o ya no está disponible. Probá con otro enlace.";
    case 101:
    case 150: return "El autor no permite reproducir este video fuera de YouTube. Probá con otro enlace.";
    case 153: return "YouTube no pudo identificar a Epixodo. Revisá si el navegador bloquea el envío del origen del sitio.";
    case 2: return "YouTube no reconoce el video. Revisá el enlace.";
    default: return "YouTube no pudo reproducir el video. Revisá tu conexión o elegí otro.";
  }
}

const states: Record<number, VideoState> = {
  [-1]: "ready", 0: "ended", 1: "playing", 2: "paused", 3: "buffering", 5: "ready",
};

type Options = {
  video: string;
  session: number;
  update: (value: VideoSnapshot) => void;
  error: (message: string) => void;
  onPlay: () => void;
};

export function openVideo(container: HTMLElement, options: Options, load = loadPlayerAPI) {
  const { video, session } = options;
  let player: Player | undefined;
  let closed = false;
  let ready = false;
  let visible = false;
  let last: VideoSnapshot | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function destroy() {
    if (closed) return;
    closed = true;
    clearInterval(poll);
    clearTimeout(timeout);
    player?.destroy();
    container.replaceChildren();
  }
  function fail(message: string) {
    if (closed) return;
    destroy();
    options.error(message);
  }
  function pause() {
    if (!closed && ready) player?.pauseVideo();
  }
  function sample() {
    if (closed || !player || !ready) return;
    const state = states[player.getPlayerState()] ?? "loading";
    if (state === "playing" || state === "buffering") {
      if (!visible || document.hidden) {
        pause();
        return;
      }
      if (state === "playing" && last?.state !== state) options.onPlay();
    }
    const seconds = player.getCurrentTime();
    // The iframe can report an intermediate seek position while buffering.
    const frozenSeconds = state==="buffering" ? last?.frozenSeconds ?? last?.seconds : undefined;
    const active = player.getVideoUrl ? videoId(player.getVideoUrl() || "") : video;
    const duration = player.getDuration() || 0;
    const rate = player.getPlaybackRate() || 1;
    const rates = player.getAvailablePlaybackRates() ?? [];
    const canSeek = duration > 0 && active === video && Number.isFinite(seconds);
    if (last && last.state === state && last.seconds === seconds && last.rate === rate &&
        last.video === active && last.duration === duration && last.rates.join() === rates.join()) return;
    last = { session, video:active, state, seconds, frozenSeconds, rate, rates, canSeek, duration, at:performance.now() };
    options.update(last);
  }
  void load().then(api => {
    if (closed) return;
    const mount = document.createElement("div");
    container.replaceChildren(mount);
    timeout = setTimeout(() => fail("YouTube tardó demasiado en responder. Volvé a intentarlo."), 15000);
    player = new api.Player(mount, {
      // Supply the ID before the first interaction, even on a slow connection.
      videoId: video, width: "100%", height: "100%",
      playerVars: { origin: window.location.origin, playsinline: 1, controls: 1, autoplay: 0 },
      events: {
        onReady() {
          if (closed || !player || ready) return;
          clearTimeout(timeout);
          ready = true;
          // Native seeks while paused don't always dispatch a state change.
          poll = setInterval(sample, 100);
          sample();
        },
        onError: event => fail(videoError(event.data)),
        onStateChange: sample,
        onPlaybackRateChange: sample,
      },
    });
  }).catch(error => fail(error instanceof Error ? error.message : videoError(0)));

  return {
    destroy, pause,
    positionMs() {
      if (closed || !ready || !player || document.hidden || last?.video !== video) return null;
      const seconds = player.getCurrentTime();
      if (![0,1,2,5].includes(player.getPlayerState()) || !Number.isFinite(seconds)) return null;
      return Math.round(seconds * 1000);
    },
    offline: () => fail("Se perdió la conexión. Cuando vuelva, reintentá la carga."),
    visible(value: boolean) {
      visible = value;
      if (!value) pause();
    },
    speed(rate: number) {
      if (!closed && last?.rates.includes(rate)) player?.setPlaybackRate(rate);
    },
    seek(seconds: number) {
      if (closed || !player || !visible || document.hidden || !last?.canSeek || !Number.isFinite(seconds)) return false;
      player.seekTo(Math.min(player.getDuration(), Math.max(0, seconds)), true);
      return true;
    },
  };
}
export type VideoSession = ReturnType<typeof openVideo>;
