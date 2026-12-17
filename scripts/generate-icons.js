import fs from "fs";
import path from "path";
import zlib from "zlib";

function createPNG(width, height, pixelShader) {
  const lineSize = 1 + width * 4;
  const rawData = Buffer.alloc(lineSize * height);

  for (let y = 0; y < height; y++) {
    const lineOffset = y * lineSize;
    rawData[lineOffset] = 0; // Filter: None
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

// Distance to segment helper for smooth antialiased geometry
function distToSegment(px, py, x1, y1, x2, y2) {
  const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
}

// Distance to rounded rectangle (for outer icon mask)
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

  // Background gradient: Deep Space Slate / Indigo / Violet
  const bgR = 11 + normY * 12 + normX * 8;
  const bgG = 15 + normY * 18 + normX * 12;
  const bgB = 25 + normY * 65 + normX * 45;

  let alpha = 255;

  // Non-maskable icons get nice rounded corners
  if (!isMaskable) {
    const cornerRadius = w * 0.22;
    const dRect = distToRoundedRect(x, y, w, h, cornerRadius);
    if (dRect > 0) {
      const aa = Math.max(0, Math.min(1, 1 - dRect * 1.5));
      alpha = Math.round(255 * aa);
      if (alpha === 0) return [0, 0, 0, 0];
    }
  }

  // Central radial aura/halo
  const dx = normX - 0.5;
  const dy = normY - 0.5;
  const radDist = Math.hypot(dx, dy);
  const glow = Math.max(0, 1 - radDist * 2.2);

  let r = bgR + glow * 45;
  let g = bgG + glow * 55;
  let b = bgB + glow * 115;

  // Geometric scale factor
  // For maskable icon: scale down to fit comfortably within the 80% safe circle
  const scale = isMaskable ? 0.72 : 0.82;
  const centerX = w / 2;
  const centerY = h / 2;

  // Normalized coordinates centered at (0,0) scaled to -1..1
  const lx = ((x - centerX) / (w * scale * 0.5));
  const ly = ((y - centerY) / (h * scale * 0.5));

  // Outer Hex-Diamond vertices
  // Top: (0, -0.9), TopRight: (0.75, -0.45), BottomRight: (0.75, 0.45),
  // Bottom: (0, 0.9), BottomLeft: (-0.75, 0.45), TopLeft: (-0.75, -0.45)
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

  // Pixel stroke width
  const strokeW = 0.085;
  const diamondAA = Math.max(0, Math.min(1, 1 - Math.abs(minDiamondDist) / strokeW));

  if (diamondAA > 0) {
    // Neon Cyan-Indigo gradient along height
    const gradT = (ly + 0.9) / 1.8;
    const neonR = 129 * (1 - gradT) + 56 * gradT;
    const neonG = 140 * (1 - gradT) + 189 * gradT;
    const neonB = 248 * (1 - gradT) + 248 * gradT;

    const blend = diamondAA * 0.95;
    r = r * (1 - blend) + neonR * blend;
    g = g * (1 - blend) + neonG * blend;
    b = b * (1 - blend) + neonB * blend;
  }

  // Internal E-nexus / Neural lines
  // Horizontal line 1: y = -0.32, x from -0.38 to 0.38
  // Horizontal line 2: y = 0.0, x from -0.38 to 0.18
  // Horizontal line 3: y = 0.32, x from -0.38 to 0.38
  // Vertical spine: x = -0.38, y from -0.32 to 0.32
  const innerStroke = 0.085;
  const dLine1 = distToSegment(lx, ly, -0.38, -0.32, 0.38, -0.32);
  const dLine2 = distToSegment(lx, ly, -0.38, 0.0, 0.20, 0.0);
  const dLine3 = distToSegment(lx, ly, -0.38, 0.32, 0.38, 0.32);
  const dSpine = distToSegment(lx, ly, -0.38, -0.32, -0.38, 0.32);

  const minInner = Math.min(dLine1, dLine2, dLine3, dSpine);
  const innerAA = Math.max(0, Math.min(1, 1 - minInner / innerStroke));

  if (innerAA > 0) {
    const isSpine = dSpine < Math.min(dLine1, dLine2, dLine3);
    const lineR = isSpine ? 99 : 147;
    const lineG = isSpine ? 102 : 197;
    const lineB = isSpine ? 241 : 253;

    const blend = innerAA * 0.98;
    r = r * (1 - blend) + lineR * blend;
    g = g * (1 - blend) + lineG * blend;
    b = b * (1 - blend) + lineB * blend;
  }

  // Radiant Spark Core at (0.45, 0.0)
  const dCore = Math.hypot(lx - 0.46, ly - 0.0);
  const coreRadius = 0.11;
  if (dCore < coreRadius * 2.2) {
    const coreGlow = Math.max(0, 1 - dCore / (coreRadius * 2.2));
    const coreCenter = Math.max(0, Math.min(1, 1 - dCore / coreRadius));
    const coreR = 255;
    const coreG = 255;
    const coreB = 255;

    const blend = Math.max(coreCenter, coreGlow * 0.7);
    r = r * (1 - blend) + coreR * blend;
    g = g * (1 - blend) + coreG * blend;
    b = b * (1 - blend) + coreB * blend;
  }

  return [r, g, b, alpha];
}

const iconsDir = path.resolve(process.cwd(), "public", "icons");
const publicDir = path.resolve(process.cwd(), "public");

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

console.log("Generating PWA PNG icons...");

// 1. icon-192x192.png
const png192 = createPNG(192, 192, (x, y, w, h) => renderShader(x, y, w, h, false));
fs.writeFileSync(path.join(iconsDir, "icon-192x192.png"), png192);
console.log("Created public/icons/icon-192x192.png (192x192)");

// 2. icon-512x512.png
const png512 = createPNG(512, 512, (x, y, w, h) => renderShader(x, y, w, h, false));
fs.writeFileSync(path.join(iconsDir, "icon-512x512.png"), png512);
console.log("Created public/icons/icon-512x512.png (512x512)");

// 3. maskable-icon-512x512.png
const pngMaskable = createPNG(512, 512, (x, y, w, h) => renderShader(x, y, w, h, true));
fs.writeFileSync(path.join(iconsDir, "maskable-icon-512x512.png"), pngMaskable);
console.log("Created public/icons/maskable-icon-512x512.png (512x512 Maskable)");

// 4. apple-touch-icon.png (180x180)
const pngApple = createPNG(180, 180, (x, y, w, h) => renderShader(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, "apple-touch-icon.png"), pngApple);
console.log("Created public/apple-touch-icon.png (180x180)");

// 5. favicon.ico / favicon-32x32.png
const pngFavicon32 = createPNG(32, 32, (x, y, w, h) => renderShader(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, "favicon-32x32.png"), pngFavicon32);
console.log("Created public/favicon-32x32.png (32x32)");

console.log("All PWA icons generated successfully!");
