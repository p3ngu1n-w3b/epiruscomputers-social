import type { ProductDetail } from "../shared/types";

export function formatZar(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "Ask for the price";
  const [whole, fraction] = value.toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `R${grouped},${fraction}`;
}

function hook(product: ProductDetail): string {
  if (product.isSpecial) return "Special this week at Epirus Computers";
  if (product.inStock) return "In stock at Epirus Computers";
  if (/laptop/i.test(`${product.category} ${product.name}`)) return "Ready for work and play";
  if (/gaming|desktop|gpu|graphics|ryzen|geforce/i.test(`${product.category} ${product.name}`)) {
    return "Ready for the next build";
  }
  return "Now at Epirus Computers";
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
}

function captionPoints(product: ProductDetail): string[] {
  const rich = product.description
    .split(/\r?\n/)
    .map((line) => line.replace(/^(quick spec|features|specifications)\s*:?\s*/i, "").trim())
    .filter((line) => line && !/^(quick spec|features|specifications):?$/i.test(line))
    .map((line) => {
      const parts = line.split(/\s+[–—-]\s+/);
      return (parts.length > 1 ? parts.slice(1).join(" – ") : line).trim();
    })
    .filter((line) => line.length > 2 && line.length <= 90)
    .slice(0, 3);
  if (rich.length >= 2) return rich;

  const sentences = product.description
    .replace(/\s+/g, " ")
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 8)
    .slice(0, 2)
    .map((sentence) => clip(sentence, 110));
  if (sentences.length) return sentences;

  return product.points
    .map((point) => point.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((point) => clip(point, 90));
}

function bullets(product: ProductDetail): string {
  return captionPoints(product)
    .map((point) => `• ${point}`)
    .join("\n");
}

function stockLine(product: ProductDetail): string {
  if (product.inStock) return product.availability || "In stock in George";
  if (/enquire/i.test(product.availability)) return "Ask us to confirm stock before you buy";
  return product.availability || "Collect in George, or ask about delivery";
}

function hashtags(product: ProductDetail): string {
  const tags = ["#EpirusComputers"];
  const blob = `${product.category} ${product.name}`.toLowerCase();
  if (product.isSpecial) tags.push("#TechDeals");
  if (blob.includes("laptop")) tags.push("#Laptop");
  else if (/gpu|graphics|gaming|desktop|ryzen|geforce|intel/.test(blob)) tags.push("#Gaming");
  else tags.push("#PCHardware");
  tags.push("#George", "#SouthAfrica");
  const brand = product.brand.replace(/[^a-zA-Z0-9]/g, "");
  if (brand && brand.length <= 18 && !/epirus|pcbuilder/i.test(brand)) tags.push(`#${brand}`);
  return [...new Set(tags)].slice(0, 6).join(" ");
}

function tidy(lines: string[]): string {
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function buildCaptions(product: ProductDetail): { facebook: string; instagram: string } {
  const price = `${formatZar(product.price)} EFT incl. VAT`;
  const points = bullets(product);
  const facebook = tidy([
    hook(product),
    "",
    product.name,
    "",
    points,
    "",
    price,
    stockLine(product),
    "",
    `Shop: ${product.url}`,
    "Collect in George, or we deliver across South Africa.",
    "",
    hashtags(product),
  ]);
  const instagram = tidy([
    hook(product),
    "",
    product.name,
    "",
    points,
    "",
    price,
    "",
    "Shop at epiruscomputers.co.za — link in bio.",
    "Collect in George, or ask us about delivery.",
    "",
    hashtags(product),
  ]);
  return { facebook, instagram };
}
