import { createTracker } from "./tracker";

type Setup = { port: MessagePort; rate: number; threshold: number; waitForQuiet: boolean };
type Block = { samples: Float32Array; time: number };

self.onmessage = ({ data }: MessageEvent<Setup>) => {
  const track = createTracker(data.rate, data.threshold, data.waitForQuiet);
  data.port.onmessage = ({ data: block }: MessageEvent<Block>) => {
    self.postMessage({ ...track(block.samples, block.time), at: block.time });
  };
};
