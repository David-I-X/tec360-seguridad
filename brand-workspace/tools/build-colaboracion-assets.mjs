#!/usr/bin/env node
/**
 * Tec360 Seguridad x Rapimecanicos — Kit Comercial de Colaboracion (`socialwork`)
 * Reemplaza los anuncios legados (tarjeta blanca y volante saturado de Medellin)
 * con piezas editoriales dark-mode 4:5 (Feed/Ads) y 9:16 (Stories/Reels):
 *   1. tec360-alianza-rapimecanicos-4x5 (Route Map Minimalista)
 *   2. tec360-alianza-rapimecanicos-9x16 (Split-Screen Cinematografico)
 *   3. tec360-motos-medellin-4x5 (Route Map Medellin Frenos & Ajuste)
 *   4. tec360-motos-medellin-9x16 (Story/Reel Medellin Vertical)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(REPO, 'brand-workspace', 'deliverables', 'social', 'colaboracion-rapimecanicos');

mkdirSync(OUT_DIR, { recursive: true });

const LOGO_B64 = readFileSync(
  path.join(REPO, 'brand-workspace', 'assets-in', 'logo', 'tec360-logo-oficial.png')
).toString('base64');

const F_DISP = 'Bahnschrift, Archivo, Space Grotesk, sans-serif';
const F_MONO = 'Consolas, Geist Mono, monospace';
const F_SANS = 'Segoe UI, Geist, Inter, sans-serif';

function imgToBase64(relPath) {
  return readFileSync(path.join(REPO, relPath)).toString('base64');
}

function xmlEsc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBrandWatermark({ x, y, logoSize = 42, fontSize = 22 }) {
  const textX = x + logoSize + 14;
  const textY = y + Math.round(logoSize * 0.68);
  return `
  <g id="brand-watermark">
    <image href="data:image/png;base64,${LOGO_B64}" x="${x}" y="${y}" width="${logoSize}" height="${logoSize}"/>
    <text x="${textX}" y="${textY}" font-family="${F_SANS}" font-size="${fontSize}" font-weight="600" letter-spacing="0.2" fill="#F1F5F9">Tec360 Seguridad</text>
  </g>`;
}

function renderRouteVector({ x, y, width, primary, secondary, label }) {
  const endX = x + width;
  const midX = x + Math.round(width * 0.6);
  const lineY = y + 12;
  return `
  <g id="telemetry-route">
    <circle cx="${x + 10}" cy="${lineY}" r="8" fill="${primary}"/>
    <line x1="${x + 26}" y1="${lineY}" x2="${midX}" y2="${lineY}" stroke="${primary}" stroke-width="3" stroke-dasharray="10 8" stroke-linecap="round"/>
    <rect x="${midX + 12}" y="${lineY - 8}" width="16" height="16" rx="2" fill="${secondary}"/>
    <text x="${endX}" y="${lineY + 7}" text-anchor="end" font-family="${F_MONO}" font-size="22" font-weight="700" letter-spacing="3.5" fill="#F8FAFC">${xmlEsc(label)}</text>
  </g>`;
}

function buildAlianza4x5() {
  const photoB64 = imgToBase64('brand-workspace/assets-in/social-graded/moto-tactica-graded.png');
  const W = 1080;
  const H = 1350;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="scrim-al45" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.62"/>
      <stop offset="30%" stop-color="#020617" stop-opacity="0.18"/>
      <stop offset="56%" stop-color="#020617" stop-opacity="0.58"/>
      <stop offset="78%" stop-color="#020617" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.98"/>
    </linearGradient>
    <radialGradient id="glow-al45" cx="22%" cy="74%" r="55%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <image href="data:image/png;base64,${photoB64}" x="-660" y="0" width="2418" height="1350" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#scrim-al45)"/>
  <rect width="${W}" height="${H}" fill="url(#glow-al45)"/>

  <path d="M 52 54 H 1028 V 1072 H 52 V 54" fill="none" stroke="${primary}" stroke-opacity="0.34" stroke-width="2.5"/>
  <path d="M 52 130 V 54 H 130 M 950 54 H 1028 V 130 M 52 996 V 1072 H 130 M 950 1072 H 1028 V 996" fill="none" stroke="${primary}" stroke-width="4"/>

  ${renderRouteVector({ x: 84, y: 84, width: 912, primary, secondary, label: 'ALIANZA' })}

  <text x="84" y="844" font-family="${F_DISP}" font-size="108" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Junto a</text>
  <text x="84" y="950" font-family="${F_DISP}" font-size="112" font-weight="800" letter-spacing="-2.8" fill="#FFFFFF">Rapimecánicos<tspan fill="${primary}">.</tspan></text>

  ${renderBrandWatermark({ x: 84, y: 1004, logoSize: 42, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '4:5',
    serviceLine: 'mecanica',
    archetype: 'Route Map Minimalista',
    caption:
      'Rapimecánicos y Tec360 Seguridad unen mecánica en sitio y respaldo técnico. Técnicos certificados, diagnóstico real y asistencia en tu ubicación sin depender de un taller tradicional. Escríbenos por DM.',
    nodes: [
      { id: 'photo-bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
      { id: 'u-frame', role: 'geometry', type: 'vector', text: '', x: 52, y: 54, width: 976, height: 1018 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: 'ALIANZA', x: 820, y: 80, width: 176, height: 32 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Junto a Rapimecánicos.', x: 84, y: 745, width: 860, height: 215 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 84, y: 1004, width: 256, height: 42 },
    ],
  };

  return { id: 'tec360-alianza-rapimecanicos-4x5', svg, manifest };
}

function buildAlianza9x16() {
  const topB64 = imgToBase64('brand-workspace/assets-in/social-graded/stitch-roadside-moto-graded.png');
  const bottomB64 = imgToBase64('brand-workspace/assets-in/social-graded/medellin-motos-graded.png');
  const W = 1080;
  const H = 1920;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <clipPath id="clipTopAl">
      <rect x="0" y="0" width="${W}" height="740"/>
    </clipPath>
    <clipPath id="clipBottomAl">
      <rect x="0" y="740" width="${W}" height="1180"/>
    </clipPath>
    <linearGradient id="scrim-al916" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.48"/>
      <stop offset="28%" stop-color="#020617" stop-opacity="0.18"/>
      <stop offset="40%" stop-color="#020617" stop-opacity="0.76"/>
      <stop offset="56%" stop-color="#020617" stop-opacity="0.90"/>
      <stop offset="72%" stop-color="#020617" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.94"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <g clip-path="url(#clipTopAl)">
    <image href="data:image/png;base64,${topB64}" x="0" y="-120" width="1080" height="1446" preserveAspectRatio="xMidYMid slice"/>
  </g>
  <g clip-path="url(#clipBottomAl)">
    <image href="data:image/png;base64,${bottomB64}" x="0" y="340" width="1080" height="1935" preserveAspectRatio="xMidYMid slice"/>
  </g>
  <rect width="${W}" height="${H}" fill="url(#scrim-al916)"/>

  <line x1="72" y1="740" x2="1008" y2="740" stroke="${primary}" stroke-width="3" stroke-opacity="0.88"/>
  <circle cx="80" cy="740" r="8" fill="${primary}"/>
  <rect x="992" y="732" width="16" height="16" rx="2" fill="${secondary}"/>

  <text x="72" y="810" font-family="${F_MONO}" font-size="23" font-weight="700" letter-spacing="3.5" fill="${primary}">ALIANZA</text>
  <text x="72" y="926" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Junto a</text>
  <text x="72" y="1028" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Rapimecánicos<tspan fill="${secondary}">.</tspan></text>

  ${renderBrandWatermark({ x: 72, y: 1152, logoSize: 44, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '9:16',
    serviceLine: 'mecanica',
    archetype: 'Split-Screen Cinematográfico',
    caption:
      'Rapimecánicos y Tec360 Seguridad unen mecánica en sitio y respaldo técnico. Técnicos certificados en ruta para motos y vehículos sin hacer fila en taller. Escríbenos por DM.',
    nodes: [
      { id: 'photo-top', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 740 },
      { id: 'photo-bottom', role: 'photo', type: 'image', text: '', x: 0, y: 740, width: 1080, height: 1180 },
      { id: 'split-line', role: 'geometry', type: 'vector', text: '', x: 72, y: 732, width: 936, height: 16 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: 'ALIANZA', x: 72, y: 786, width: 180, height: 32 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Junto a Rapimecánicos.', x: 72, y: 838, width: 760, height: 210 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 72, y: 1152, width: 260, height: 44 },
    ],
  };

  return { id: 'tec360-alianza-rapimecanicos-9x16', svg, manifest };
}

function buildMotosMedellin4x5() {
  const photoB64 = imgToBase64('brand-workspace/assets-in/social-graded/medellin-motos-graded.png');
  const W = 1080;
  const H = 1350;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="scrim-med45" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.54"/>
      <stop offset="28%" stop-color="#020617" stop-opacity="0.16"/>
      <stop offset="56%" stop-color="#020617" stop-opacity="0.58"/>
      <stop offset="78%" stop-color="#020617" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.98"/>
    </linearGradient>
    <radialGradient id="glow-med45" cx="25%" cy="74%" r="54%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <image href="data:image/png;base64,${photoB64}" x="0" y="-260" width="1080" height="1935" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#scrim-med45)"/>
  <rect width="${W}" height="${H}" fill="url(#glow-med45)"/>

  <path d="M 52 54 H 1028 V 1072 H 52 V 54" fill="none" stroke="${primary}" stroke-opacity="0.34" stroke-width="2.5"/>
  <path d="M 52 130 V 54 H 130 M 950 54 H 1028 V 130 M 52 996 V 1072 H 130 M 950 1072 H 1028 V 996" fill="none" stroke="${primary}" stroke-width="4"/>

  ${renderRouteVector({ x: 84, y: 84, width: 912, primary, secondary, label: 'MEDELLÍN' })}

  <text x="84" y="838" font-family="${F_DISP}" font-size="108" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Frenos y ajuste</text>
  <text x="84" y="948" font-family="${F_DISP}" font-size="112" font-weight="800" letter-spacing="-2.8" fill="#FFFFFF">a domicilio<tspan fill="${secondary}">.</tspan></text>

  ${renderBrandWatermark({ x: 84, y: 1004, logoSize: 42, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '4:5',
    serviceLine: 'mecanica',
    archetype: 'Route Map Minimalista',
    caption:
      'Cambio de pastillas y ajuste para tu moto en Medellín sin fila en taller. Técnicos certificados con herramienta profesional llegan a tu punto en alianza con Rapimecánicos. Escríbenos por DM.',
    nodes: [
      { id: 'photo-bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
      { id: 'u-frame', role: 'geometry', type: 'vector', text: '', x: 52, y: 54, width: 976, height: 1018 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: 'MEDELLÍN', x: 800, y: 80, width: 196, height: 32 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Frenos y ajuste a domicilio.', x: 84, y: 745, width: 860, height: 215 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 84, y: 1004, width: 256, height: 42 },
    ],
  };

  return { id: 'tec360-motos-medellin-4x5', svg, manifest };
}

function buildMotosMedellin9x16() {
  const photoB64 = imgToBase64('brand-workspace/assets-in/social-graded/medellin-motos-graded.png');
  const W = 1080;
  const H = 1920;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="scrim-med916" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="26%" stop-color="#020617" stop-opacity="0.24"/>
      <stop offset="48%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="68%" stop-color="#020617" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.96"/>
    </linearGradient>
    <radialGradient id="glow-med916" cx="24%" cy="54%" r="54%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <image href="data:image/png;base64,${photoB64}" x="-110" y="-440" width="1300" height="2360" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#scrim-med916)"/>
  <rect width="${W}" height="${H}" fill="url(#glow-med916)"/>

  <path d="M 68 380 V 300 H 150 M 930 300 H 1012 V 380 M 68 1150 V 1230 H 150" fill="none" stroke="${primary}" stroke-width="4"/>
  <path d="M 68 300 H 1012 V 1140" fill="none" stroke="${primary}" stroke-opacity="0.24" stroke-width="2"/>

  ${renderRouteVector({ x: 84, y: 336, width: 912, primary, secondary, label: 'MEDELLÍN' })}

  <text x="84" y="912" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Frenos y ajuste</text>
  <text x="84" y="1016" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">a domicilio<tspan fill="${secondary}">.</tspan></text>

  ${renderBrandWatermark({ x: 84, y: 1154, logoSize: 42, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '9:16',
    serviceLine: 'mecanica',
    archetype: 'Route Map Minimalista',
    caption:
      'Cambio de pastillas y ajuste para tu moto en Medellín sin fila en taller. Técnicos certificados con herramienta profesional llegan a tu punto en alianza con Rapimecánicos. Escríbenos por DM.',
    nodes: [
      { id: 'photo-bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1920 },
      { id: 'u-frame', role: 'geometry', type: 'vector', text: '', x: 68, y: 300, width: 944, height: 930 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: 'MEDELLÍN', x: 780, y: 330, width: 216, height: 34 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Frenos y ajuste a domicilio.', x: 84, y: 819, width: 760, height: 215 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 84, y: 1154, width: 260, height: 42 },
    ],
  };

  return { id: 'tec360-motos-medellin-9x16', svg, manifest };
}

const pieces = [
  buildAlianza4x5(),
  buildAlianza9x16(),
  buildMotosMedellin4x5(),
  buildMotosMedellin9x16(),
];

for (const piece of pieces) {
  const svgPath = path.join(OUT_DIR, `${piece.id}.svg`);
  const manifestPath = path.join(OUT_DIR, `${piece.id}.manifest.json`);
  writeFileSync(svgPath, piece.svg, 'utf8');
  writeFileSync(manifestPath, JSON.stringify(piece.manifest, null, 2), 'utf8');
  console.log(`✔ Wrote ${piece.id} (.svg, .manifest.json)`);
}
