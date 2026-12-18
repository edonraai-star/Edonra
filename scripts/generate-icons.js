import fs from "fs";
import path from "path";
import zlib from "zlib";

function createPNG(width, height, pixelShader) {
  const lineSize = 1 + width * 4;
  const rawData = Buffer.alloc(lineSize * height);

  for (let y = 0; y < height; y++) {
    const lineOffset = y * lineSize;
    rawData[lineOffset] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelShader(x, y, width, height);
      const pxOffset = lineOffset + 1 + x * 4;
      rawData[pxOffset] = Math.max(0, Math.min(255, Math.round(r)));
      rawData[pxOffset + 1] = Math.max(0, Math.min(255, Math.round(g)));
      rawData[pxOffset + 2] = Math.max(0, Math.min(255, Math.round(b)));
      rawData[pxOffset + 3] = Math.max(0, Math.min(255, Math.round(a)));
    }
  }

  const compressed = zlib.deflateSync(rawData, { level: 9 });

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      let byte = buf[i];
      for (let j = 0; j < 8; j++) {
        if ((crc ^ byte) & 1) {
          crc = (crc >>> 1) ^ 0xedb88320;
        } else {
          crc = crc >>> 1;
        }
        byte >>>= 1;
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type);
    const body = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([len, body, crcBuf]);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
}

function distToRoundedRect(x, y, w, h, r) {
  const cx = Math.abs(x - w / 2) - (w / 2 - r);
  const cy = Math.abs(y - h / 2) - (h / 2 - r);
  const outside = Math.hypot(Math.max(0, cx), Math.max(0, cy));
  const inside = Math.min(Math.max(cx, cy), 0);
  return outside + inside - r;
}

function renderShader(x, y, w, h, isMaskable = false) {
  const normX = x / w;
  const normY = y / h;

  const bgR = 6 + normY * 14 + normX * 6;
  const bgG = 14 + normY * 22 + normX * 14;
  const bgB = 34 + normY * 56 + normX * 42;

  let alpha = 255;

  if (!isMaskable) {
    const cornerRadius = w * 0.22;
    const dRect = distToRoundedRect(x, y, w, h, cornerRadius);
    if (dRect > 0) {
      const aa = Math.max(0, Math.min(1, 1 - dRect * 1.5));
      alpha = Math.round(255 * aa);
      if (alpha === 0) return [0, 0, 0, 0];
    }
  }

  const dx = normX - 0.5;
  const dy = normY - 0.5;
  const radDist = Math.hypot(dx, dy);
  const glow = Math.max(0, 1 - radDist * 2.1);

  let r = bgR + glow * 22;
  let g = bgG + glow * 64;
  let b = bgB + glow * 118;

  const scale = isMaskable ? 0.72 : 0.82;
  const centerX = w / 2;
  const centerY = h / 2;
  const lx = (x - centerX) / (w * scale * 0.5);
  const ly = (y - centerY) / (h * scale * 0.5);

  const pts = [
    [0, -0.9],
    [0.75, -0.45],
    [0.75, 0.45],
    [0, 0.9],
    [-0.75, 0.45],
    [-0.75, -0.45],
  ];

  let minDiamondDist = 999;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const d = distToSegment(lx, ly, p1[0], p1[1], p2[0], p2[1]);
    if (d < minDiamondDist) minDiamondDist = d;
  }

  const strokeW = 0.085;
  const diamondAA = Math.max(0, Math.min(1, 1 - Math.abs(minDiamondDist) / strokeW));

  if (diamondAA > 0) {
    const gradT = (ly + 0.9) / 1.8;
    const neonR = 56 * (1 - gradT) + 129 * gradT;
    const neonG = 189 * (1 - gradT) + 140 * gradT;
    const neonB = 248;

    const blend = diamondAA * 0.95;
    r = r * (1 - blend) + neonR * blend;
    g = g * (1 - blend) + neonG * blend;
    b = b * (1 - blend) + neonB * blend;
  }

  // Geometric LUNA Z 'Z' channels
  const zStroke = 0.095;
  const dTop = distToSegment(lx, ly, -0.38, -0.34, 0.38, -0.34);
  const dDiag = distToSegment(lx, ly, 0.38, -0.34, -0.38, 0.34);
  const dBot = distToSegment(lx, ly, -0.38, 0.34, 0.38, 0.34);

  const minZ = Math.min(dTop, dDiag, dBot);
  const zAA = Math.max(0, Math.min(1, 1 - minZ / zStroke));
  if (zAA > 0) {
    const blend = zAA * 0.98;
    r = r * (1 - blend) + 224 * blend;
    g = g * (1 - blend) + 242 * blend;
    b = b * (1 - blend) + 254 * blend;
  }

  // Neon spark nodes at Z vertices
  const dSpark1 = Math.hypot(lx - 0.4, ly + 0.34);
  const dSpark2 = Math.hypot(lx + 0.4, ly - 0.34);
  const sparkDist = Math.min(dSpark1, dSpark2);
  if (sparkDist < 0.18) {
    const center = Math.max(0, Math.min(1, 1 - sparkDist / 0.09));
    r = r * (1 - center) + 56 * center;
    g = g * (1 - center) + 189 * center;
    b = b * (1 - center) + 248 * center;
  }

  return [r, g, b, alpha];
}

const iconsDir = path.resolve(process.cwd(), "public", "icons");
const publicDir = path.resolve(process.cwd(), "public");

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

console.log("Generating LUNA Z PWA PNG icons...");
fs.writeFileSync(path.join(iconsDir, "icon-192x192.png"), createPNG(192, 192, (x, y, w, h) => renderShader(x, y, w, h, false)));
fs.writeFileSync(path.join(iconsDir, "icon-512x512.png"), createPNG(512, 512, (x, y, w, h) => renderShader(x, y, w, h, false)));
fs.writeFileSync(path.join(iconsDir, "maskable-icon-512x512.png"), createPNG(512, 512, (x, y, w, h) => renderShader(x, y, w, h, true)));
fs.writeFileSync(path.join(publicDir, "apple-touch-icon.png"), createPNG(180, 180, (x, y, w, h) => renderShader(x, y, w, h, true)));
fs.writeFileSync(path.join(publicDir, "favicon-32x32.png"), createPNG(32, 32, (x, y, w, h) => renderShader(x, y, w, h, false)));
console.log("LUNA Z PWA icons generated successfully!");
