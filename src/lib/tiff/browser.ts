/** The parts of TIFF work that need a browser. */
import { freeCanvas, newCanvas } from "@/lib/image-tools/effects";
import { openTiff, type OpenJpeg } from "./read";

export const openJpeg: OpenJpeg = async (jpeg) => {
  const bitmap = await createImageBitmap(new Blob([jpeg as BlobPart], { type: "image/jpeg" }));
  const { width, height } = bitmap;
  const { canvas, ctx } = newCanvas(width, height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, width, height);
  freeCanvas(canvas);
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, o = 0; i < data.length; i += 4, o += 3) {
    rgb[o] = data[i];
    rgb[o + 1] = data[i + 1];
    rgb[o + 2] = data[i + 2];
  }
  return { width, height, rgb };
};

/** The first page, shrunk to the box asked for. */
export async function tiffThumbnail(
  file: Blob,
  boxFor: (width: number, height: number) => { width: number; height: number },
) {
  const [page] = openTiff(new Uint8Array(await file.arrayBuffer()), openJpeg);
  const { picture } = await page.load();
  const opened = picture.kind === "jpeg" ? await openJpeg(picture.data) : null;
  const { width, height } = page;
  const box = boxFor(width, height);
  const { canvas, ctx } = newCanvas(box.width, box.height);
  const image = ctx.createImageData(canvas.width, canvas.height);
  const stride = (width + 7) >> 3;
  const data = opened?.rgb ?? picture.data;
  const at = (x: number, y: number, c: number) => {
    if (picture.kind === "bits") return (data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1 ? 0 : 255;
    return picture.kind === "gray" ? data[y * width + x] : data[(y * width + x) * 3 + c];
  };
  // Averages every source pixel under each dot, so thin scanned text stays visible.
  const [sx, sy] = [width / canvas.width, height / canvas.height];
  for (let y = 0, o = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++, o += 4) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let v = Math.floor(y * sy); v < Math.max(Math.floor(y * sy) + 1, Math.floor((y + 1) * sy)); v++) {
        for (let u = Math.floor(x * sx); u < Math.max(Math.floor(x * sx) + 1, Math.floor((x + 1) * sx)); u++) {
          for (let c = 0; c < 3; c++) sum[c] += at(u, v, c);
          n++;
        }
      }
      for (let c = 0; c < 3; c++) image.data[o + c] = sum[c] / n;
      image.data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return { canvas, width, height };
}
