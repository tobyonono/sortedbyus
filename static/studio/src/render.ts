// Drawing a page for the stage, the thumbnails and the export, and packing several PNGs into one ZIP.
import { imageFor, loadFonts, preloadImages } from "../../../motion/studio/src/media";
import { prepareTextures, sizeOf, textureFor, type Layout, type StaticData } from "../../engine";

/** Draw a page. `across` is how many pixels wide to draw it (thumbnails draw small; the stage and exports at full size). */
export function drawPage(canvas: HTMLCanvasElement, layout: Layout, data: StaticData, page: number, guides = false, across?: number) {
  const [width, height] = sizeOf(data.format);
  const scale = across ? Math.min(1, across / width) : 1;
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.scale(w / width, h / height);
  layout.draw(ctx, page, data, { width, height, image: imageFor, texture: textureFor(width, height), guides });
  ctx.restore();
}

/** Fonts, photos and painted grounds for a piece. Returns the photos that couldn't be loaded. */
export async function prepare(layout: Layout, data: StaticData) {
  const [width, height] = sizeOf(data.format);
  const [, missing] = await Promise.all([loadFonts(), preloadImages(layout.images(data), true), prepareTextures(layout.textures(data), width, height)]);
  return missing;
}

/** One page as a full-size PNG, with everything loaded and no guides. */
export async function renderPage(layout: Layout, data: StaticData, page: number): Promise<Blob> {
  const missing = await prepare(layout, data);
  if (missing.length) throw new Error("A photo couldn’t be loaded. Choose it again, then export.");
  const canvas = document.createElement("canvas");
  drawPage(canvas, layout, data, page);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The browser couldn’t make the PNG."))), "image/png"));
}

/** Words still in [square brackets]: placeholders for the owner, which shouldn't go out. */
export function placeholders(data: unknown): string[] {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") for (const m of v.match(/\[[^\]]+\]/g) ?? []) found.add(m);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(data);
  return [...found];
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array) {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const b of bytes) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** A ZIP of files, stored without compression (PNGs are already compressed). */
export async function zip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: BlobPart[] = [];
  let offset = 0;
  for (const f of files) {
    const bytes = new Uint8Array(await f.blob.arrayBuffer());
    const name = enc.encode(f.name);
    const crc = crc32(bytes);
    const head = (signature: number, extra: number) => {
      const view = new DataView(new ArrayBuffer(extra));
      view.setUint32(0, signature, true);
      return view;
    };
    const local = head(0x04034b50, 30);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // names are UTF-8
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    parts.push(local.buffer, name, bytes);
    const entry = head(0x02014b50, 46);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(entry.buffer, name);
    offset += 30 + name.length + bytes.length;
  }
  const size = central.reduce((n, p) => n + ((p as ArrayBuffer).byteLength ?? 0), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}
