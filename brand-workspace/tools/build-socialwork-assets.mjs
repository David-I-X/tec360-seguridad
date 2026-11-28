#!/usr/bin/env node
/**
 * Tec360 Seguridad — Constructor Determinista `socialwork` (ArtCraft + LightCraft + VectorCraft)
 * Genera:
 *   1. Piloto Rapimecanicos 4:5 (1080x1350) — Arquetipo A (Route Map Minimalista)
 *   2. Piloto Rapimecanicos 9:16 (1080x1920) — Arquetipo B (Split-Screen Cinematografico)
 *   3. Tres portadas de Reel nativas 9:16 (1080x1920): Instalaciones, Reaccion 24/7, Mecanica
 *   4. Manifiestos .manifest.json listos para validar con social-safe-zone-check.mjs
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(REPO, 'brand-workspace', 'deliverables', 'social', 'socialwork-pilot');
const REEL_OUT_DIR = path.join(REPO, 'brand-workspace', 'deliverables', 'social');

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(REEL_OUT_DIR, { recursive: true });

const RENDER_CLI = process.argv.includes('--render-cli');
let VC_CLI = null;
if (RENDER_CLI) {
  const manifestPath = path.join(os.homedir(), '.artcraft', 'artcraft-manifest.json');
  if (existsSync(manifestPath)) {
    const artcraftManifest = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
    VC_CLI = artcraftManifest.vectorcraft.cli;
  }
}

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
  const midX = x + Math.round(width * 0.56);
  const lineY = y + 12;
  return `
  <g id="telemetry-route">
    <circle cx="${x + 10}" cy="${lineY}" r="8" fill="${primary}"/>
    <line x1="${x + 26}" y1="${lineY}" x2="${midX}" y2="${lineY}" stroke="${primary}" stroke-width="3" stroke-dasharray="10 8" stroke-linecap="round"/>
    <rect x="${midX + 12}" y="${lineY - 8}" width="16" height="16" rx="2" fill="${secondary}"/>
    <text x="${endX}" y="${lineY + 7}" text-anchor="end" font-family="${F_MONO}" font-size="22" font-weight="700" letter-spacing="3" fill="#F8FAFC">${xmlEsc(label)}</text>
  </g>`;
}

function buildPilot4x5RouteMap() {
  const photoB64 = imgToBase64('brand-workspace/assets-in/social-graded/stitch-roadside-moto-graded.png');
  const W = 1080;
  const H = 1350;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="scrim45" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.58"/>
      <stop offset="32%" stop-color="#020617" stop-opacity="0.16"/>
      <stop offset="56%" stop-color="#020617" stop-opacity="0.52"/>
      <stop offset="78%" stop-color="#020617" stop-opacity="0.90"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.98"/>
    </linearGradient>
    <radialGradient id="amberHalo" cx="25%" cy="76%" r="55%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <image href="data:image/png;base64,${photoB64}" x="0" y="-48" width="1080" height="1446" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#scrim45)"/>
  <rect width="${W}" height="${H}" fill="url(#amberHalo)"/>

  <!-- Uber U-Frame Abierto (respetando columna central 1012px y zona muerta inferior 250px) -->
  <path d="M 52 54 H 1028 V 1072 H 52 V 54" fill="none" stroke="${primary}" stroke-opacity="0.34" stroke-width="2.5"/>
  <path d="M 52 130 V 54 H 130 M 950 54 H 1028 V 130 M 52 996 V 1072 H 130 M 950 1072 H 1028 V 996" fill="none" stroke="${primary}" stroke-width="4"/>

  ${renderRouteVector({ x: 84, y: 84, width: 912, primary, secondary, label: '28 MIN' })}

  <!-- Titular Monumental dentro de columna central y sobre y=1100 -->
  <text x="84" y="838" font-family="${F_DISP}" font-size="112" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Varado a las</text>
  <text x="84" y="948" font-family="${F_DISP}" font-size="126" font-weight="800" letter-spacing="-3" fill="#FFFFFF">2 AM<tspan fill="${primary}">.</tspan></text>

  ${renderBrandWatermark({ x: 84, y: 1004, logoSize: 42, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '4:5',
    serviceLine: 'mecanica',
    archetype: 'Route Map Minimalista',
    caption:
      'Varado a las 2 AM en carretera sin perder la ruta. Técnicos certificados llegan a tu ubicación en 28 minutos promedio con diagnóstico y herramienta en sitio. Escríbenos por DM para auxilio inmediato.',
    nodes: [
      { id: 'photo-bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
      { id: 'u-frame', role: 'geometry', type: 'vector', text: '', x: 52, y: 54, width: 976, height: 1018 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: '28 MIN', x: 760, y: 80, width: 236, height: 32 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Varado a las 2 AM.', x: 84, y: 745, width: 820, height: 215 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 84, y: 1004, width: 256, height: 42 },
    ],
  };

  return {
    id: 'tec360-rapimecanicos-4x5-route-map',
    outDir: OUT_DIR,
    svg,
    manifest,
  };
}

function buildPilot9x16SplitScreen() {
  const topB64 = imgToBase64('brand-workspace/assets-in/social-graded/stitch-roadside-moto-graded.png');
  const bottomB64 = imgToBase64('brand-workspace/assets-in/social-graded/moto-tactica-graded.png');
  const W = 1080;
  const H = 1920;
  const primary = '#F59E0B';
  const secondary = '#10B981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <clipPath id="clipTop">
      <rect x="0" y="0" width="${W}" height="740"/>
    </clipPath>
    <clipPath id="clipBottom">
      <rect x="0" y="740" width="${W}" height="1180"/>
    </clipPath>
    <linearGradient id="splitScrim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.45"/>
      <stop offset="28%" stop-color="#020617" stop-opacity="0.18"/>
      <stop offset="40%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="56%" stop-color="#020617" stop-opacity="0.88"/>
      <stop offset="68%" stop-color="#020617" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.92"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <g clip-path="url(#clipTop)">
    <image href="data:image/png;base64,${topB64}" x="0" y="-120" width="1080" height="1446" preserveAspectRatio="xMidYMid slice"/>
  </g>
  <g clip-path="url(#clipBottom)">
    <image href="data:image/png;base64,${bottomB64}" x="-480" y="740" width="2115" height="1180" preserveAspectRatio="xMidYMid slice"/>
  </g>
  <rect width="${W}" height="${H}" fill="url(#splitScrim)"/>

  <!-- Linea divisoria Split-Screen + Vector de ruta dentro de Y=285..1248 -->
  <line x1="72" y1="740" x2="1008" y2="740" stroke="${primary}" stroke-width="3" stroke-opacity="0.85"/>
  <circle cx="80" cy="740" r="8" fill="${primary}"/>
  <rect x="992" y="732" width="16" height="16" rx="2" fill="${secondary}"/>

  <!-- Banda central protegida (Y=780..1210, libre de rail derecho x>853 bajo Y=1152) -->
  <text x="72" y="810" font-family="${F_MONO}" font-size="23" font-weight="700" letter-spacing="3.2" fill="${primary}">KM 14</text>

  <text x="72" y="930" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">Auxilio experto</text>
  <text x="72" y="1032" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">en tu ruta<tspan fill="${secondary}">.</tspan></text>

  ${renderBrandWatermark({ x: 72, y: 1152, logoSize: 44, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '9:16',
    serviceLine: 'mecanica',
    archetype: 'Split-Screen Cinematográfico',
    caption:
      'Tu moto o vehículo detenido en vía no espera horario de taller. Despachamos técnicos certificados directo a tu coordenada con herramienta completa. Escríbenos por DM.',
    nodes: [
      { id: 'photo-top', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 740 },
      { id: 'photo-bottom', role: 'photo', type: 'image', text: '', x: 0, y: 740, width: 1080, height: 1180 },
      { id: 'split-line', role: 'geometry', type: 'vector', text: '', x: 72, y: 732, width: 936, height: 16 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: 'KM 14', x: 72, y: 786, width: 180, height: 32 },
      { id: 'headline-main', role: 'headline', type: 'text', text: 'Auxilio experto en tu ruta.', x: 72, y: 838, width: 760, height: 210 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 72, y: 1152, width: 260, height: 44 },
    ],
  };

  return {
    id: 'tec360-rapimecanicos-9x16-split-screen',
    outDir: OUT_DIR,
    svg,
    manifest,
  };
}

function buildEditorialReelCover9x16({
  slug,
  serviceLine,
  photoRelPath,
  primary,
  secondary,
  monoTag,
  line1,
  line2,
  captionFirstSentence,
  captionBody,
}) {
  const photoB64 = imgToBase64(photoRelPath);
  const W = 1080;
  const H = 1920;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="reelScrim-${slug}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.78"/>
      <stop offset="28%" stop-color="#020617" stop-opacity="0.34"/>
      <stop offset="52%" stop-color="#020617" stop-opacity="0.72"/>
      <stop offset="72%" stop-color="#020617" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0.96"/>
    </linearGradient>
    <radialGradient id="reelGlow-${slug}" cx="24%" cy="52%" r="54%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#020617"/>
  <image href="data:image/png;base64,${photoB64}" x="-540" y="0" width="2160" height="1920" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#reelScrim-${slug})"/>
  <rect width="${W}" height="${H}" fill="url(#reelGlow-${slug})"/>

  <!-- Uber U-Frame contenido en zona segura 9:16 (Y=295..1230) -->
  <path d="M 68 380 V 300 H 150 M 930 300 H 1012 V 380 M 68 1150 V 1230 H 150" fill="none" stroke="${primary}" stroke-width="4"/>
  <path d="M 68 300 H 1012 V 1140" fill="none" stroke="${primary}" stroke-opacity="0.24" stroke-width="2"/>

  ${renderRouteVector({ x: 84, y: 336, width: 912, primary, secondary, label: monoTag })}

  <text x="84" y="888" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">${xmlEsc(line1)}</text>
  <text x="84" y="992" font-family="${F_DISP}" font-size="104" font-weight="800" letter-spacing="-2.5" fill="#FFFFFF">${xmlEsc(line2)}<tspan fill="${primary}">.</tspan></text>

  ${renderBrandWatermark({ x: 84, y: 1154, logoSize: 42, fontSize: 22 })}
</svg>`;

  const manifest = {
    format: '9:16',
    serviceLine,
    archetype: 'Route Map Reel Cover',
    caption: `${captionFirstSentence} ${captionBody}`,
    nodes: [
      { id: 'photo-bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1920 },
      { id: 'u-frame', role: 'geometry', type: 'vector', text: '', x: 68, y: 300, width: 944, height: 930 },
      { id: 'telemetry-tag', role: 'telemetry', type: 'text', text: monoTag, x: 520, y: 330, width: 476, height: 34 },
      { id: 'headline-main', role: 'headline', type: 'text', text: `${line1} ${line2}.`, x: 84, y: 795, width: 760, height: 215 },
      { id: 'logo-watermark', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/assets-in/logo/tec360-logo-oficial.png', text: 'Tec360 Seguridad', x: 84, y: 1154, width: 260, height: 42 },
    ],
  };

  return {
    id: `tec360-reel-cover-${slug}-9x16`,
    outDir: REEL_OUT_DIR,
    svg,
    manifest,
  };
}

const pieces = [
  buildPilot4x5RouteMap(),
  buildPilot9x16SplitScreen(),
  buildEditorialReelCover9x16({
    slug: 'instalaciones',
    serviceLine: 'instalaciones',
    photoRelPath: 'brand-workspace/assets-in/social-graded/installation-bay-graded.png',
    primary: '#8B5CF6',
    secondary: '#7C3AED',
    monoTag: '45 MIN',
    line1: 'Cableado oculto',
    line2: 'sin rastro',
    captionFirstSentence: 'Un GPS mal escondido lo desconectan en 30 segundos.',
    captionBody: 'Nuestros técnicos certificados integran telemetría oculta sin alterar la garantía eléctrica original. Agenda por DM.',
  }),
  buildEditorialReelCover9x16({
    slug: 'reaccion',
    serviceLine: 'reaccion',
    photoRelPath: 'brand-workspace/assets-in/social-graded/reaction-team-graded.png',
    primary: '#00F0FF',
    secondary: '#FF2A55',
    monoTag: '24/7',
    line1: 'Respuesta real',
    line2: 'en segundos',
    captionFirstSentence: 'Cuando cae la señal en corredor vial cada segundo decide el rescate.',
    captionBody: 'Monitoreo continuo, corte seguro y patrulla táctica en coordinación en vivo. Solicita cobertura por DM.',
  }),
  buildEditorialReelCover9x16({
    slug: 'mecanica',
    serviceLine: 'mecanica',
    photoRelPath: 'brand-workspace/assets-in/social-graded/moto-tactica-graded.png',
    primary: '#F59E0B',
    secondary: '#10B981',
    monoTag: 'EN SITIO',
    line1: 'Torque preciso',
    line2: 'donde estés',
    captionFirstSentence: 'Sin grúa ni esperas eternas cuando tu vehículo falla en ruta.',
    captionBody: 'Técnicos certificados acuden directo a tu ubicación con escáner y herramienta calibrada. Escríbenos por DM.',
  }),
];

for (const piece of pieces) {
  const svgPath = path.join(piece.outDir, `${piece.id}.svg`);
  const pngPath = path.join(piece.outDir, `${piece.id}.png`);
  const webpPath = path.join(piece.outDir, `${piece.id}.webp`);
  const manifestPath = path.join(piece.outDir, `${piece.id}.manifest.json`);

  writeFileSync(svgPath, piece.svg, 'utf8');
  writeFileSync(manifestPath, JSON.stringify(piece.manifest, null, 2), 'utf8');
  if (VC_CLI) {
    execFileSync(VC_CLI, ['convert', svgPath, pngPath, '--replace-lossy'], { cwd: REPO });
    execFileSync(VC_CLI, ['convert', svgPath, webpPath, '--replace-lossy'], { cwd: REPO });
    console.log(`✔ Exported ${piece.id} (.svg, .png, .webp, .manifest.json)`);
  } else {
    console.log(`✔ Wrote ${piece.id} (.svg, .manifest.json) — ready for VectorCraft MCP export`);
  }
}
