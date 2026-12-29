class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.data = new Float32Array(1920);
    this.i = 0;
  }
  process(inputs) {
    const signal = inputs[0]?.[0];
    if (signal)
      for (const value of signal) {
        this.data[this.i++] = value;
        if (this.i === 1920) {
          this.port.postMessage(this.data, [this.data.buffer]);
          this.data = new Float32Array(1920);
          this.i = 0;
        }
      }
    return true;
  }
}
registerProcessor("capture", Capture);
