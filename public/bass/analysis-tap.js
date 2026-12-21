/* global AudioWorkletProcessor, currentFrame, sampleRate, registerProcessor */
// Only packetize mono audio on the render thread. The receiving port belongs
// to the pitch worker, so audio samples never enter the UI thread.
class BassAnalysisTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(Math.round(sampleRate / 50));
    this.offset = 0;
    this.port.onmessage = ({ data }) => {
      this.receiver?.close();
      this.receiver = data;
    };
  }
  process(inputs) {
    // Chromium requires true while processing. Explicitly end the processor
    // when the owner sends null, even if input monitoring stays connected.
    if (this.receiver === null) return false;
    const mono = inputs[0]?.[0];
    if (!mono || !this.receiver) return true;
    for (let i = 0; i < mono.length; i++) {
      this.block[this.offset++] = mono[i];
      if (this.offset === this.block.length) {
        const samples = this.block;
        const time = (currentFrame + i + 1 - samples.length) / sampleRate;
        this.block = new Float32Array(samples.length);
        this.offset = 0;
        this.receiver.postMessage({ time, samples }, [samples.buffer]);
      }
    }
    return true;
  }
}
registerProcessor("bass-analysis", BassAnalysisTap);
