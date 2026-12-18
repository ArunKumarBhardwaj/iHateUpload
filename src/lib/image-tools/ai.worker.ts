export {};
declare function importScripts(url: string): void;
declare const ort: typeof import("onnxruntime-web");
declare const tf: typeof import("@tensorflow/tfjs");

async function mask(image: ImageData) {
  importScripts("/image-ai/ort.wasm.min.js");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = location.origin + "/image-ai/";
  const session = await ort.InferenceSession.create("/models/u2netp.onnx", { executionProviders: ["wasm"] });
  const n = 320 * 320;
  const input = new Float32Array(n * 3);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) input[c * n + i] = (image.data[i * 4 + c] / 255 - mean[c]) / std[c];
  }
  const output = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, 320, 320]) });
  const values = output[session.outputNames[0]].data as Float32Array;
  let min = 1, max = 0;
  for (const v of values) { min = Math.min(min, v); max = Math.max(max, v); }
  if (max - min < 0.05) throw Error("No clear subject found. Try the manual outline.");
  for (let i = 0; i < n; i++) image.data[i * 4 + 3] = 255 * (values[i] - min) / (max - min);
  return image;
}

async function enlarge(image: ImageData, scale: number) {
  importScripts("/image-ai/tf.min.js");
  await tf.ready();
  const model = await tf.loadLayersModel(location.origin + "/image-ai/x" + scale + "/model.json");
  const { width, height } = image;
  const output = new ImageData(width * scale, height * scale);

  // Overlap tiles so the model has neighbouring pixels at each seam.
  const step = 96, pad = 12;
  const input = tf.tidy(() => tf.mirrorPad(tf.browser.fromPixels(image), [[pad, pad], [pad, pad], [0, 0]], "symmetric"));
  let count = 0;
  const total = Math.ceil(width / step) * Math.ceil(height / step);
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const w = Math.min(step, width - x), h = Math.min(step, height - y);
      const tile = tf.tidy(() => {
        const patch = input.slice([y, x, 0], [h + 2 * pad, w + 2 * pad, 3]);
        const result = model.predict(patch.toFloat().expandDims()) as import("@tensorflow/tfjs").Tensor4D;
        return result.slice([0, pad * scale, pad * scale, 0], [1, h * scale, w * scale, 3]);
      });
      const pixels = await tile.data();
      tile.dispose();
      for (let j = 0; j < h * scale; j++) {
        for (let i = 0; i < w * scale; i++) {
          const index = (j * w * scale + i) * 3;
          const dest = ((y * scale + j) * output.width + x * scale + i) * 4;
          for (let c = 0; c < 3; c++) output.data[dest + c] = pixels[index + c];
          output.data[dest + 3] = image.data[((y + Math.floor(j / scale)) * width + x + Math.floor(i / scale)) * 4 + 3];
        }
      }
      self.postMessage({ progress: Math.round(++count * 100 / total) });
    }
  }
  return output;
}

self.onmessage = async ({ data }: MessageEvent<{ image: ImageData; scale: number }>) => {
  try {
    const image = data.scale === 1 ? await mask(data.image) : await enlarge(data.image, data.scale);
    self.postMessage({ image }, { transfer: [image.data.buffer] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "AI processing failed." });
  }
};
