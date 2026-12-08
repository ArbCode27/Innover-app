/**
 * Regenera assets de splash alineados con AppBootScreen.
 *
 * Uso: pnpm exec node scripts/generate-splash.mjs
 */
import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const assets = path.join(root, "assets");

const MARK = path.join(assets, "innover-mark.png");
const OUT_SPLASH = path.join(assets, "splash.png");
const OUT_ICON = path.join(assets, "splash-icon.png");

/** Misma base que AppBootScreen / app.json. */
const BG = "#030816";
/** Tope lógico del emblema (pt) × densidad típica de asset 3x. */
const LOGO_MAX_PT = 120;
const LOGO_RATIO = 0.28;

/** Portrait de referencia (~phone). */
const W = 1284;
const H = 2778;

const logoPx = Math.min(Math.round(W * LOGO_RATIO), LOGO_MAX_PT * 3);
const ringPx = logoPx + 40 * 3;
const centerY = Math.round(H * 0.42);

const ambientSvg = `
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bootBase" x1="12%" y1="0%" x2="88%" y2="100%">
      <stop offset="0%" stop-color="rgb(10, 24, 64)"/>
      <stop offset="42%" stop-color="rgb(5, 12, 32)"/>
      <stop offset="100%" stop-color="rgb(3, 8, 22)"/>
    </linearGradient>
    <radialGradient id="bootBlueGlow" cx="78%" cy="8%" r="72%">
      <stop offset="0%" stop-color="rgb(51, 108, 255)" stop-opacity="0.55"/>
      <stop offset="38%" stop-color="rgb(51, 108, 255)" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="rgb(5, 11, 24)" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bootCyanGlow" cx="12%" cy="92%" r="74%">
      <stop offset="0%" stop-color="rgb(34, 211, 238)" stop-opacity="0.36"/>
      <stop offset="45%" stop-color="rgb(51, 108, 255)" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="rgb(5, 11, 24)" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bootCenterGlow" cx="50%" cy="44%" r="40%">
      <stop offset="0%" stop-color="rgb(125, 211, 252)" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="rgb(5, 11, 24)" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bootSheen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgb(255,255,255)" stop-opacity="0.06"/>
      <stop offset="28%" stop-color="rgb(255,255,255)" stop-opacity="0"/>
      <stop offset="100%" stop-color="rgb(0,0,0)" stop-opacity="0.18"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bootBase)"/>
  <rect width="100%" height="100%" fill="url(#bootBlueGlow)"/>
  <rect width="100%" height="100%" fill="url(#bootCyanGlow)"/>
  <rect width="100%" height="100%" fill="url(#bootCenterGlow)"/>
  <rect width="100%" height="100%" fill="url(#bootSheen)"/>
  <circle cx="16%" cy="18%" r="1.4" fill="white" opacity="0.55"/>
  <circle cx="88%" cy="22%" r="2" fill="rgb(125, 211, 252)" opacity="0.8"/>
  <circle cx="28%" cy="32%" r="1.1" fill="white" opacity="0.32"/>
  <circle cx="74%" cy="54%" r="1.3" fill="white" opacity="0.4"/>
  <circle cx="20%" cy="64%" r="1.7" fill="rgb(51, 108, 255)" opacity="0.7"/>
  <circle cx="62%" cy="80%" r="1.2" fill="white" opacity="0.42"/>
  <circle cx="42%" cy="14%" r="1" fill="rgb(34, 211, 238)" opacity="0.55"/>
</svg>
`;

const ringSvg = `
<svg width="${ringPx + 108}" height="${ringPx + 108}" xmlns="http://www.w3.org/2000/svg">
  <circle
    cx="${(ringPx + 108) / 2}"
    cy="${(ringPx + 108) / 2}"
    r="${(ringPx + 108) / 2}"
    fill="rgba(51, 108, 255, 0.12)"
  />
  <circle
    cx="${(ringPx + 108) / 2}"
    cy="${(ringPx + 108) / 2}"
    r="${ringPx / 2}"
    fill="rgba(51, 108, 255, 0.08)"
    stroke="rgba(125, 211, 252, 0.35)"
    stroke-width="4.5"
  />
</svg>
`;

const wordmarkSvg = `
<svg width="${W}" height="220" xmlns="http://www.w3.org/2000/svg">
  <text
    x="50%"
    y="48"
    text-anchor="middle"
    font-family="Arial, Helvetica, sans-serif"
    font-size="39"
    font-weight="800"
    letter-spacing="14"
    fill="white"
  >INNOVER</text>
  <text
    x="50%"
    y="100"
    text-anchor="middle"
    font-family="Arial, Helvetica, sans-serif"
    font-size="36"
    font-weight="500"
    fill="rgba(255,255,255,0.55)"
  >Tu conexión, en una sola app</text>
</svg>
`;

/**
 * El mark suele traer negro opaco; para el splash Android el fondo debe
 * ser transparente y heredar `#030816` del plugin.
 */
const loadMarkWithKnockout = async () => {
  const { data, info } = await sharp(MARK)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const threshold = 28;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r <= threshold && g <= threshold && b <= threshold) {
      data[i + 3] = 0;
    }
  }

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();
};

const generateSplashIcon = async () => {
  const size = 1024;
  const markSize = Math.round(size * 0.62);
  const knocked = await loadMarkWithKnockout();
  const resized = await sharp(knocked)
    .resize(markSize, markSize, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: resized,
        gravity: "center",
      },
    ])
    .png()
    .toFile(OUT_ICON);
};

const generateFullSplash = async () => {
  const knocked = await loadMarkWithKnockout();
  const logo = await sharp(knocked)
    .resize(logoPx, logoPx, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const ring = await sharp(Buffer.from(ringSvg)).png().toBuffer();
  const wordmark = await sharp(Buffer.from(wordmarkSvg)).png().toBuffer();

  const ringSize = ringPx + 108;
  const logoLeft = Math.round((W - logoPx) / 2);
  const logoTop = Math.round(centerY - logoPx / 2);
  const ringLeft = Math.round((W - ringSize) / 2);
  const ringTop = Math.round(centerY - ringSize / 2);
  const wordTop = Math.round(centerY + ringSize / 2 + 36);

  await sharp(Buffer.from(ambientSvg))
    .composite([
      { input: ring, left: ringLeft, top: ringTop },
      { input: logo, left: logoLeft, top: logoTop },
      { input: wordmark, left: 0, top: wordTop },
    ])
    .png()
    .toFile(OUT_SPLASH);
};

const main = async () => {
  if (!fs.existsSync(MARK)) {
    throw new Error(`Falta el emblema: ${MARK}`);
  }
  await generateSplashIcon();
  await generateFullSplash();
  console.log(
    `OK ${path.relative(root, OUT_ICON)} (icono transparente ${1024}², bg ${BG})`,
  );
  console.log(
    `OK ${path.relative(root, OUT_SPLASH)} (${W}x${H}, logo ${logoPx}px, bg ${BG})`,
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
