import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_TOKENS_PATH = path.resolve(
  __dirname,
  '../../.agents/skills/socialwork/resources/social-tokens.json'
);

const FORMAT_MAP = {
  '4:5': 'feed_4_5',
  feed_4_5: 'feed_4_5',
  '3:4': 'grid_3_4',
  grid_3_4: 'grid_3_4',
  '9:16': 'story_9_16',
  story_9_16: 'story_9_16',
  video_9_16: 'video_9_16',
};

const PROTECTED_ROLES = new Set([
  'headline',
  'subheadline',
  'telemetry',
  'brand-watermark',
  'logo',
  'text',
  'caption-overlay',
]);

const ROLE_PATTERNS = [
  ['brand-watermark', /brand[-_]?watermark|logo/i],
  ['headline', /headline|title|h1/i],
  ['subheadline', /subheadline|subtitle/i],
  ['telemetry', /telemetry|mono|fig|coord/i],
  ['button', /button|cta/i],
  ['card-grid', /card[-_]?grid|feature[-_]?grid/i],
  ['card', /(?<![a-z0-9])card(?![a-z0-9])/i],
  ['body-paragraph', /body[-_]?para(graph)?|\bparagraph\b/i],
  ['phone-mockup', /phone|device[-_]?frame|browser[-_]?mockup/i],
  ['top-navbar', /top[-_]?nav|navbar/i],
  ['fake-timeline', /timeline|progress[-_]?bar/i],
  ['photo', /photo|bg|background/i],
  ['geometry', /u[-_]?frame|route|vector/i],
];

/**
 * Loads social tokens JSON from disk or returns a provided object.
 */
export function loadSocialTokens(tokensPath = DEFAULT_TOKENS_PATH) {
  const raw = fs.readFileSync(tokensPath, 'utf8');
  return JSON.parse(raw);
}

function inferRoleFromName(name = '', type = '') {
  for (const [role, pattern] of ROLE_PATTERNS) {
    if (pattern.test(name)) return role;
  }
  if (type === 'text') return 'text';
  return type || 'unknown';
}

/**
 * Flattens a FigCraft `inspect_document` node tree into normalized leaf bounding boxes.
 */
export function extractNodesFromFigCraft(rootNode) {
  const collected = [];

  function walk(node, depth = 0) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isLeafNode = !hasChildren && (depth > 0 || node.id != null || node.type != null);

    if (isLeafNode) {
      const bounds = node.absoluteBounds ?? {
        x: node.x ?? 0,
        y: node.y ?? 0,
        width: node.width ?? 0,
        height: node.height ?? 0,
      };
      collected.push({
        id: node.id ?? `node-${collected.length + 1}`,
        name: node.name ?? '',
        role: node.role ?? inferRoleFromName(node.name, node.type),
        type: node.type ?? 'unknown',
        text: typeof node.text === 'string' ? node.text : '',
        assetPath: node.assetPath ?? '',
        x: Number(bounds.x ?? 0),
        y: Number(bounds.y ?? 0),
        width: Number(bounds.width ?? 0),
        height: Number(bounds.height ?? 0),
      });
    }

    if (hasChildren) {
      for (const child of node.children) {
        walk(child, depth + 1);
      }
    }
  }

  walk(rootNode, 0);
  return collected;
}

function isProtectedContentNode(node) {
  const hasText = typeof node.text === 'string' && node.text.trim().length > 0;
  return hasText || node.type === 'text' || PROTECTED_ROLES.has(node.role);
}

function hasValidBounds(node) {
  return (
    Number.isFinite(node.x) &&
    Number.isFinite(node.y) &&
    Number.isFinite(node.width) &&
    Number.isFinite(node.height) &&
    node.width >= 0 &&
    node.height >= 0
  );
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function check4x5Or3x4SafeZone(node, safeZone, violations) {
  const right = node.x + node.width;
  const bottom = node.y + node.height;

  if (node.x < safeZone.xMin || right > safeZone.xMax) {
    violations.push({
      rule: 'SAFE_ZONE_4_5_LATERAL',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (x=${node.x}..${right}) enters 34px lateral bleed outside [${safeZone.xMin}..${safeZone.xMax}].`,
    });
  }

  if (bottom > safeZone.yMax) {
    violations.push({
      rule: 'SAFE_ZONE_4_5_BOTTOM',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (bottom=${bottom}) enters bottom 250px dead zone (yMax=${safeZone.yMax}).`,
    });
  }

  if (node.y < safeZone.yMin) {
    violations.push({
      rule: 'SAFE_ZONE_4_5_TOP',
      severity: 'Major',
      nodeId: node.id,
      message: `Node "${node.id}" (y=${node.y}) crosses top safe margin (yMin=${safeZone.yMin}).`,
    });
  }
}

function check9x16SafeZone(node, formatSpec, violations) {
  const { safeZone, exclusions = [] } = formatSpec;
  const bottom = node.y + node.height;
  const right = node.x + node.width;

  if (
    (safeZone.xMin != null && node.x < safeZone.xMin) ||
    (safeZone.xMax != null && right > safeZone.xMax)
  ) {
    violations.push({
      rule: 'SAFE_ZONE_9_16_LATERAL',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (${node.x}..${right}) enters Meta 9:16 lateral margin outside [${safeZone.xMin}..${safeZone.xMax}].`,
    });
  }

  if (node.y < safeZone.yMin) {
    violations.push({
      rule: 'SAFE_ZONE_9_16_TOP',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (y=${node.y}) enters Meta 9:16 top exclusion zone (yMin=${safeZone.yMin}).`,
    });
  }

  if (bottom > safeZone.yMax) {
    violations.push({
      rule: 'SAFE_ZONE_9_16_BOTTOM',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (bottom=${bottom}) enters Meta 9:16 bottom exclusion zone (yMax=${safeZone.yMax}).`,
    });
  }

  const rightRail = exclusions.find((ex) => ex.name === 'meta_right_action_rail');
  if (rightRail && rectsOverlap(node, rightRail)) {
    violations.push({
      rule: 'SAFE_ZONE_9_16_RAIL',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Node "${node.id}" (${node.x}..${right}, ${node.y}..${bottom}) collides with 227x768 right action rail.`,
    });
  }
}

function checkVideoSafeZone(node, safeZone, violations) {
  const right = node.x + node.width;
  const bottom = node.y + node.height;

  if (node.x < safeZone.xMin) {
    violations.push({
      rule: 'VIDEO_SAFE_ZONE_LEFT',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Video node "${node.id}" (x=${node.x}) enters ${safeZone.leftClearPx ?? safeZone.xMin}px left margin.`,
    });
  }

  if (right > safeZone.xMax) {
    violations.push({
      rule: 'VIDEO_SAFE_ZONE_RIGHT',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Video node "${node.id}" (right=${right}) enters ${safeZone.rightClearPx ?? 192}px right action margin (xMax=${safeZone.xMax}).`,
    });
  }

  if (node.y < safeZone.yMin) {
    violations.push({
      rule: 'VIDEO_SAFE_ZONE_TOP',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Video node "${node.id}" (y=${node.y}) enters ${safeZone.topClearPx ?? safeZone.yMin}px top safe margin.`,
    });
  }

  if (bottom > safeZone.yMax) {
    violations.push({
      rule: 'VIDEO_SAFE_ZONE_BOTTOM',
      severity: 'Blocker',
      nodeId: node.id,
      message: `Video node "${node.id}" (bottom=${bottom}) enters ${safeZone.bottomClearPx ?? 672}px bottom caption margin (yMax=${safeZone.yMax}).`,
    });
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTermPattern(term) {
  const normalized = escapeRegExp(term.trim()).replace(/\s+/g, '\\s+');
  return new RegExp(
    `(?<![A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ])${normalized}(?![A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ])`,
    'i'
  );
}

function checkForbiddenNodes(nodes, tokens, violations, idPrefix = '') {
  const forbidden = new Set(tokens.forbiddenNodeTypes ?? []);

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    if (forbidden.has(node.role) || forbidden.has(node.type)) {
      violations.push({
        rule: 'FORBIDDEN_NODE_TYPE',
        severity: 'Blocker',
        nodeId: `${idPrefix}${node.id}`,
        message: `Forbidden UI element detected on social canvas: role="${node.role}", type="${node.type}".`,
      });
    }
  }
}

function checkForbiddenText(nodes, caption, tokens, violations, idPrefix = '') {
  const legacyRegex = /telemetr[ií]a\s*&\s*seguridad/i;
  const senaRegex = buildTermPattern('sena');
  const extraMatchers = (tokens.forbiddenTerms ?? [])
    .filter((term) => typeof term === 'string' && term.trim().length > 0)
    .filter((term) => !/^telemetr[ií]a\s*&\s*seguridad$/i.test(term.trim()) && !/^sena$/i.test(term.trim()))
    .map((term) => ({ term: term.trim(), regex: buildTermPattern(term) }));

  for (const node of nodes) {
    const text = node?.text ?? '';
    if (!text) continue;
    const qualifiedId = `${idPrefix}${node.id}`;

    if (legacyRegex.test(text)) {
      violations.push({
        rule: 'FORBIDDEN_BRAND_TERM',
        severity: 'Blocker',
        nodeId: qualifiedId,
        message: `Forbidden legacy subtitle "TELEMETRÍA & SEGURIDAD" found in node "${qualifiedId}".`,
      });
    }

    if (senaRegex.test(text)) {
      violations.push({
        rule: 'FORBIDDEN_SENA_TERM',
        severity: 'Blocker',
        nodeId: qualifiedId,
        message: `Forbidden term "SENA" found in node "${qualifiedId}". Use "técnicos certificados".`,
      });
    }

    for (const { term, regex } of extraMatchers) {
      if (regex.test(text)) {
        violations.push({
          rule: 'FORBIDDEN_CTA_TERM',
          severity: 'Blocker',
          nodeId: qualifiedId,
          message: `Forbidden CTA/overlay term "${term}" found in canvas node "${qualifiedId}".`,
        });
      }
    }
  }

  if (caption) {
    if (legacyRegex.test(caption)) {
      violations.push({
        rule: 'FORBIDDEN_BRAND_TERM',
        severity: 'Blocker',
        nodeId: 'caption',
        message: 'Forbidden legacy subtitle "TELEMETRÍA & SEGURIDAD" found in caption.',
      });
    }

    if (senaRegex.test(caption)) {
      violations.push({
        rule: 'FORBIDDEN_SENA_TERM',
        severity: 'Blocker',
        nodeId: 'caption',
        message: 'Forbidden term "SENA" found in caption. Use "técnicos certificados".',
      });
    }
  }
}

function countWords(text) {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((token) => /[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]/.test(token)).length;
}

function extractFirstSentence(caption = '') {
  const trimmed = caption.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^.+?[.!?](?=\s|$)/);
  return match ? match[0].trim() : trimmed.split(/\r?\n/)[0].trim();
}

function checkCanvasWords(nodes, tokens, violations, idPrefix = '') {
  const { maxWordsOnCanvas = 10 } = tokens.copyLimits ?? {};
  let wordCount = 0;

  for (const node of nodes) {
    if (typeof node?.text === 'string' && node.text.trim().length > 0) {
      wordCount += countWords(node.text);
    }
  }

  if (wordCount > maxWordsOnCanvas) {
    violations.push({
      rule: 'MAX_CANVAS_WORDS',
      severity: 'Blocker',
      nodeId: `${idPrefix}canvas`,
      message: `Rendered canvas word count is ${wordCount}, exceeding maximum of ${maxWordsOnCanvas} words.`,
    });
  }

  return wordCount;
}

function checkCaptionLength(caption, tokens, violations) {
  const { captionPreFoldMaxChars = 120 } = tokens.copyLimits ?? {};
  const firstSentence = extractFirstSentence(caption);
  if (firstSentence.length > captionPreFoldMaxChars) {
    violations.push({
      rule: 'CAPTION_PREFOLD_LENGTH',
      severity: 'Major',
      nodeId: 'caption',
      message: `Caption first sentence is ${firstSentence.length} chars (must be <= ${captionPreFoldMaxChars} before Meta 125-char truncation).`,
    });
  }
  return firstSentence.length;
}

function resolveFormatKey(manifest, tokens) {
  let rawKey = FORMAT_MAP[manifest.format];
  if (manifest.mediaType === 'video' && rawKey === 'story_9_16') {
    rawKey = 'video_9_16';
  }
  if (!rawKey || !tokens.formats?.[rawKey]) {
    throw new Error(`Unsupported or missing format "${manifest.format}". Use 4:5, 3:4, 9:16, or video_9_16.`);
  }
  return rawKey;
}

function validateFrameNodes(nodes, formatKey, formatSpec, tokens, violations, idPrefix = '') {
  const localViolations = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    if (!isProtectedContentNode(node)) continue;
    if (!hasValidBounds(node)) {
      localViolations.push({
        rule: 'INVALID_NODE_BOUNDS',
        severity: 'Blocker',
        nodeId: node.id ?? 'unknown',
        message: `Node "${node.id ?? 'unknown'}" has invalid bounds (x=${node.x}, y=${node.y}, w=${node.width}, h=${node.height}).`,
      });
      continue;
    }

    if (formatKey === 'video_9_16') {
      checkVideoSafeZone(node, formatSpec.safeZone, localViolations);
    } else if (formatKey === 'story_9_16') {
      check9x16SafeZone(node, formatSpec, localViolations);
    } else {
      check4x5Or3x4SafeZone(node, formatSpec.safeZone, localViolations);
    }
  }

  for (const v of localViolations) {
    violations.push({ ...v, nodeId: `${idPrefix}${v.nodeId}` });
  }

  checkForbiddenNodes(nodes, tokens, violations, idPrefix);
  checkForbiddenText(nodes, '', tokens, violations, idPrefix);
  return checkCanvasWords(nodes, tokens, violations, idPrefix);
}

function checkVideoConstraints(manifest, formatSpec, tokens, violations) {
  const maxDurationSec = formatSpec.maxDurationSec ?? 59;
  if (
    typeof manifest.durationSec !== 'number' ||
    !Number.isFinite(manifest.durationSec) ||
    manifest.durationSec <= 0
  ) {
    violations.push({
      rule: 'VIDEO_INVALID_DURATION',
      severity: 'Blocker',
      nodeId: 'video',
      message: `Video durationSec must be a positive finite number <= ${maxDurationSec}s (got ${manifest.durationSec}).`,
    });
  } else if (manifest.durationSec > maxDurationSec) {
    violations.push({
      rule: 'VIDEO_MAX_DURATION',
      severity: 'Blocker',
      nodeId: 'video',
      message: `Video duration ${manifest.durationSec}s exceeds maximum of ${maxDurationSec}s.`,
    });
  }

  const subtitles = Array.isArray(manifest.subtitles) ? manifest.subtitles : [];
  const subLimits = formatSpec.subtitles ?? { maxLines: 2, maxWordsPerLine: 5 };
  const subtitleTextNodes = [];

  subtitles.forEach((sub, idx) => {
    const subId = sub && typeof sub === 'object' && sub.id ? sub.id : `subtitle-${idx + 1}`;
    if (typeof sub !== 'string' && (!sub || typeof sub !== 'object' || Array.isArray(sub))) {
      violations.push({
        rule: 'VIDEO_INVALID_SUBTITLE',
        severity: 'Blocker',
        nodeId: subId,
        message: `Subtitle entry "${subId}" must be a non-null string or subtitle object.`,
      });
      return;
    }

    const rawLines =
      typeof sub === 'string'
        ? sub.split(/\r?\n/)
        : Array.isArray(sub.lines)
          ? sub.lines
          : String(sub.text ?? '').split(/\r?\n/);

    const lines = rawLines.map((line) => String(line ?? '').trim()).filter(Boolean);

    if (lines.length > subLimits.maxLines) {
      violations.push({
        rule: 'VIDEO_SUBTITLE_MAX_LINES',
        severity: 'Blocker',
        nodeId: subId,
        message: `Subtitle "${subId}" renders ${lines.length} lines (max ${subLimits.maxLines}).`,
      });
    }

    lines.forEach((line, lineIdx) => {
      const wc = countWords(line);
      if (wc > subLimits.maxWordsPerLine) {
        violations.push({
          rule: 'VIDEO_SUBTITLE_WORDS_PER_LINE',
          severity: 'Major',
          nodeId: `${subId}:line-${lineIdx + 1}`,
          message: `Subtitle line "${subId}" has ${wc} words (max ${subLimits.maxWordsPerLine} words per line).`,
        });
      }
    });

    if (lines.length > 0) {
      subtitleTextNodes.push({ id: subId, text: lines.join(' ') });
    }
  });

  if (subtitleTextNodes.length > 0) {
    checkForbiddenText(subtitleTextNodes, '', tokens, violations);
  }
}

function validateCarousel(manifest, formatKey, tokens, violations) {
  const slides = manifest.slides;
  const carouselCfg = tokens.carousel ?? {};
  const maxSlides = carouselCfg.maxSlides ?? 10;
  const maxHeadlineWords = carouselCfg.maxHeadlineWordsPerSlide ?? 8;

  if (slides.length === 0 || slides.length > maxSlides) {
    violations.push({
      rule: 'CAROUSEL_SLIDE_COUNT',
      severity: 'Major',
      nodeId: 'carousel',
      message: `Carousel has ${slides.length} slides (allowed range: 1..${maxSlides}).`,
    });
  }

  let totalNodes = 0;
  let totalWords = 0;

  slides.forEach((slide, idx) => {
    const slideNum = idx + 1;
    const prefix = `slide-${slideNum}:`;
    if (!slide || typeof slide !== 'object' || Array.isArray(slide)) {
      violations.push({
        rule: 'CAROUSEL_INVALID_SLIDE',
        severity: 'Blocker',
        nodeId: `slide-${slideNum}`,
        message: `Carousel slide ${slideNum} must be a non-null object.`,
      });
      return;
    }

    const slideNodes = Array.isArray(slide.nodes)
      ? slide.nodes
      : extractNodesFromFigCraft(slide.figCraftDocument ?? slide);
    totalNodes += slideNodes.length;

    const slideFormatKey = slide.format ? resolveFormatKey(slide, tokens) : formatKey;
    const slideFormatSpec = tokens.formats[slideFormatKey];
    totalWords += validateFrameNodes(
      slideNodes,
      slideFormatKey,
      slideFormatSpec,
      tokens,
      violations,
      prefix
    );

    if (slideNum === 2 && carouselCfg.slide2ActsAsSecondCover !== false) {
      const hasSecondCoverHook = slideNodes.some(
        (n) =>
          n &&
          typeof n === 'object' &&
          (n.role === 'headline' || n.role === 'text') &&
          typeof n.text === 'string' &&
          countWords(n.text) > 0
      );
      if (!hasSecondCoverHook) {
        violations.push({
          rule: 'CAROUSEL_SLIDE_2_HOOK',
          severity: 'Major',
          nodeId: 'slide-2',
          message: 'Carousel Slide 2 must include an autonomous headline hook acting as a second cover.',
        });
      }
    }

    for (const node of slideNodes) {
      if (node?.role === 'headline' && typeof node.text === 'string') {
        const hw = countWords(node.text);
        if (hw > maxHeadlineWords) {
          violations.push({
            rule: 'CAROUSEL_SLIDE_HEADLINE_WORDS',
            severity: 'Blocker',
            nodeId: `${prefix}${node.id}`,
            message: `Slide ${slideNum} headline has ${hw} words (max ${maxHeadlineWords} words per slide).`,
          });
        }
      }
    }
  });

  return { nodeCount: totalNodes, wordCount: totalWords, slideCount: slides.length };
}

/**
 * Validates a social media piece manifest (single asset, carousel slides[], or video 9:16) against Meta/TikTok 2026 safe zones and Tec360 socialwork constraints.
 */
export function validateSocialPiece(manifest, customTokens) {
  const tokens = customTokens ?? loadSocialTokens();
  const formatKey = resolveFormatKey(manifest, tokens);
  const formatSpec = tokens.formats[formatKey];
  const caption = manifest.caption ?? '';
  const violations = [];

  let frameStats;
  if (Array.isArray(manifest.slides)) {
    frameStats = validateCarousel(manifest, formatKey, tokens, violations);
  } else {
    const nodes = Array.isArray(manifest.nodes)
      ? manifest.nodes
      : extractNodesFromFigCraft(manifest.figCraftDocument ?? manifest);
    const wordCount = validateFrameNodes(nodes, formatKey, formatSpec, tokens, violations);
    if (formatKey === 'video_9_16') {
      checkVideoConstraints(manifest, formatSpec, tokens, violations);
    }
    frameStats = { nodeCount: nodes.length, wordCount };
  }

  checkForbiddenText([], caption, tokens, violations);
  const captionFirstSentenceLength = checkCaptionLength(caption, tokens, violations);

  return {
    pass: violations.length === 0,
    format: manifest.format,
    formatKey,
    serviceLine: manifest.serviceLine ?? null,
    stats: {
      ...frameStats,
      captionFirstSentenceLength,
    },
    violations,
  };
}

function parseCliArgs(argv) {
  const args = { file: null, format: null, tokens: DEFAULT_TOKENS_PATH };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--format' && argv[i + 1]) {
      args.format = argv[++i];
    } else if (arg === '--tokens' && argv[i + 1]) {
      args.tokens = path.resolve(argv[++i]);
    } else if (!arg.startsWith('--') && !args.file) {
      args.file = path.resolve(arg);
    }
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseCliArgs(process.argv.slice(2));
  if (!args.file) {
    console.error('Usage: node social-safe-zone-check.mjs <manifest.json> [--format 4:5|3:4|9:16|video_9_16] [--tokens <path>]');
    process.exit(2);
  }

  const payload = JSON.parse(fs.readFileSync(args.file, 'utf8'));
  if (args.format && !payload.format) {
    payload.format = args.format;
  }

  const tokens = loadSocialTokens(args.tokens);
  const result = validateSocialPiece(payload, tokens);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.pass ? 0 : 1);
}
