// Paints a ground off the main thread, so the studio stays smooth while it works (a painting takes around a
// second). Gets the colours and seed, sends back the picture as a bitmap.
import { paintTexture } from "./texture";

type Job = { id: number; seed: number; light: [number, number, number]; dark: [number, number, number]; accent: [number, number, number]; width: number; height: number };

self.onmessage = (e: MessageEvent<Job>) => {
  const { id, seed, light, dark, accent, width, height } = e.data;
  const bitmap = (paintTexture(seed, light, dark, accent, width, height) as OffscreenCanvas).transferToImageBitmap();
  (self as unknown as Worker).postMessage({ id, bitmap }, [bitmap]);
};
