import type { ProductDetail } from "../shared/types";
import { formatZar } from "./captions";

export const FORMATS = {
  square: { width: 1080, height: 1080, label: "Instagram square" },
  portrait: { width: 1080, height: 1350, label: "Feed portrait" },
  landscape: { width: 1200, height: 630, label: "Facebook landscape" },
  story: { width: 1080, height: 1920, label: "Story" },
} as const;

export type CardFormat = keyof typeof FORMATS;

const NAVY = "#0c1428";
const ORANGE = "#ff6a00";
const WHITE = "#ffffff";
const MUTED = "#c5d0e4";
const HEADING = "Barlow, Segoe UI, sans-serif";
const BODY = '"Source Sans 3", Segoe UI, sans-serif';

export async function loadCardFonts(): Promise<void> {
  if (!document.fonts) return;
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`800 64px ${HEADING}`),
    document.fonts.load(`600 28px ${BODY}`),
  ]);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#17284a");
  gradient.addColorStop(0.45, NAVY);
  gradient.addColorStop(1, "#070d1c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 0, Math.max(12, width * 0.012), height);
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource | null,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const radius = Math.round(Math.min(width, height) * 0.06);
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = WHITE;
  ctx.fill();
  if (image) {
    const sourceWidth = image instanceof HTMLImageElement ? image.naturalWidth : width;
    const sourceHeight = image instanceof HTMLImageElement ? image.naturalHeight : height;
    const pad = Math.round(Math.min(width, height) * 0.07);
    const boxWidth = width - pad * 2;
    const boxHeight = height - pad * 2;
    const scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.clip();
    ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.lineWidth = Math.max(6, Math.round(width * 0.018));
  ctx.strokeStyle = ORANGE;
  ctx.stroke();
}

function drawBrand(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): number {
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x, y, 84 * scale, 7 * scale);
  ctx.fillStyle = WHITE;
  ctx.font = `800 ${Math.round(30 * scale)}px ${HEADING}`;
  ctx.textBaseline = "top";
  ctx.fillText("EPIRUS COMPUTERS", x, y + 18 * scale);
  ctx.fillStyle = MUTED;
  ctx.font = `600 ${Math.round(18 * scale)}px ${BODY}`;
  ctx.fillText("Gaming PCs & Custom Systems", x, y + 56 * scale);
  return y + 96 * scale;
}

function drawName(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  maxLines: number,
): number {
  let fontSize = size;
  let lines: string[] = [];
  while (fontSize >= size * 0.72) {
    ctx.font = `800 ${fontSize}px ${HEADING}`;
    lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines) break;
    fontSize -= 2;
  }
  lines = lines.slice(0, maxLines);
  ctx.fillStyle = WHITE;
  ctx.textBaseline = "top";
  const lineHeight = fontSize * 1.12;
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

function drawPoints(
  ctx: CanvasRenderingContext2D,
  points: string[],
  x: number,
  y: number,
  maxWidth: number,
  size: number,
): number {
  ctx.font = `600 ${size}px ${BODY}`;
  ctx.textBaseline = "top";
  let cursor = y;
  for (const point of points.slice(0, 3)) {
    const lines = wrap(ctx, point, maxWidth - size * 1.4).slice(0, 2);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(x, cursor + size * 0.28, size * 0.42, size * 0.42);
    ctx.fillStyle = "#edf2fb";
    lines.forEach((line, index) => ctx.fillText(line, x + size * 0.9, cursor + index * (size + 4)));
    cursor += lines.length * (size + 4) + size * 0.45;
  }
  return cursor;
}

function drawPrice(ctx: CanvasRenderingContext2D, price: string, x: number, y: number, size: number) {
  ctx.font = `800 ${size}px ${HEADING}`;
  const padX = size * 0.46;
  const width = ctx.measureText(price).width + padX * 2;
  const height = size * 1.45;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.textBaseline = "middle";
  ctx.fillText(price, x + padX, y + height / 2 + 1);
  ctx.textBaseline = "top";
  return { width, height };
}

function drawFooter(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x, y, 120 * scale, 6 * scale);
  ctx.fillStyle = MUTED;
  ctx.font = `700 ${Math.round(20 * scale)}px ${BODY}`;
  ctx.textBaseline = "top";
  ctx.fillText("epiruscomputers.co.za", x, y + 16 * scale);
}

export function drawProductCard(
  canvas: HTMLCanvasElement,
  product: ProductDetail,
  format: CardFormat,
  image: CanvasImageSource | null,
) {
  const { width, height } = FORMATS[format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  drawBackground(ctx, width, height);
  const price = formatZar(product.price);
  const points = product.points.filter(Boolean).slice(0, 3);

  if (format === "landscape") {
    const textX = 56;
    let y = drawBrand(ctx, textX, 42, 0.92);
    if (product.isSpecial) {
      ctx.fillStyle = ORANGE;
      ctx.font = `800 16px ${HEADING}`;
      ctx.fillText("SPECIAL", textX, y);
      y += 28;
    }
    y = drawName(ctx, product.name, textX, y, 600, 40, 3) + 18;
    y = drawPoints(ctx, points, textX, y, 600, 22) + 8;
    drawPrice(ctx, price, textX, Math.min(y, 500), 32);
    drawFooter(ctx, textX, 560, 0.9);
    drawPhoto(ctx, image, 730, 54, 410, 522);
    return;
  }

  const scale = format === "story" ? 1.15 : 1;
  const margin = format === "story" ? 72 : 64;
  let y = drawBrand(ctx, margin, format === "story" ? 72 : 48, scale);
  const photoHeight = format === "story" ? 860 : format === "portrait" ? 620 : 470;
  drawPhoto(ctx, image, margin, y, width - margin * 2, photoHeight);
  y += photoHeight + (format === "story" ? 48 : 32);
  if (product.isSpecial) {
    ctx.fillStyle = ORANGE;
    ctx.font = `800 ${Math.round(18 * scale)}px ${HEADING}`;
    ctx.fillText("SPECIAL", margin, y);
    y += 30 * scale;
  }
  if (product.brand) {
    ctx.fillStyle = ORANGE;
    ctx.font = `700 ${Math.round(20 * scale)}px ${BODY}`;
    ctx.fillText(product.brand.toUpperCase(), margin, y);
    y += 32 * scale;
  }
  y = drawName(ctx, product.name, margin, y, width - margin * 2, format === "story" ? 54 : 40, 3) + 20;
  y = drawPoints(ctx, points, margin, y, width - margin * 2, format === "story" ? 30 : 24) + 16;
  drawPrice(ctx, price, margin, y, format === "story" ? 42 : 34);
  drawFooter(ctx, margin, height - (format === "story" ? 120 : 78), scale);
}

export function cardFileName(product: ProductDetail, format: CardFormat): string {
  const slug = product.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `epirus-${slug || product.id}-${format}.png`;
}

export function renderCardBlob(
  product: ProductDetail,
  format: CardFormat,
  image: CanvasImageSource | null,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  drawProductCard(canvas, product, format, image);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("Could not create the post image."));
      else resolve(blob);
    }, "image/png");
  });
}
