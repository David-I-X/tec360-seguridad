import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSocialPiece,
  extractNodesFromFigCraft,
  loadSocialTokens,
} from './social-safe-zone-check.mjs';

describe('social-safe-zone-check validator (AC2, AC3, AC4, AC5, AC7)', () => {
  it('passes a compliant 4:5 feed piece within central 1012px and above bottom 250px', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'mecanica',
      caption: 'Tu camión detenido en la variante norte. Técnico certificado en camino en 28 min.',
      nodes: [
        { id: 'bg', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
        { id: 'uframe', role: 'geometry', type: 'vector', text: '', x: 34, y: 40, width: 1012, height: 1040 },
        { id: 'tag', role: 'telemetry', type: 'text', text: 'KM 14 · 02:18', x: 72, y: 80, width: 220, height: 32 },
        { id: 'h1', role: 'headline', type: 'text', text: 'Varado sin perder la carga', x: 72, y: 740, width: 880, height: 180 },
        { id: 'logo', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png', text: '', x: 72, y: 1000, width: 132, height: 38 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, true, `Expected PASS, got violations: ${JSON.stringify(result.violations)}`);
    assert.equal(result.stats.wordCount, 8);
  });

  it('fails 4:5 piece when text touches lateral 34px bleed or bottom 250px dead zone', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'mecanica',
      caption: 'Menos de 120 chars.',
      nodes: [
        { id: 'h1', role: 'headline', type: 'text', text: 'Borde lateral roto', x: 16, y: 400, width: 500, height: 80 },
        { id: 'logo', role: 'brand-watermark', type: 'image', text: '', x: 80, y: 1120, width: 140, height: 40 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    assert.ok(result.violations.some((v) => v.rule === 'SAFE_ZONE_4_5_LATERAL'));
    assert.ok(result.violations.some((v) => v.rule === 'SAFE_ZONE_4_5_BOTTOM'));
  });

  it('passes a compliant 9:16 story inside Y=285..1248 avoiding right rail', () => {
    const manifest = {
      format: '9:16',
      serviceLine: 'reaccion',
      caption: 'Señal perdida en corredor sur. Activamos protocolo en 42 segundos.',
      nodes: [
        { id: 'photo-top', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 960 },
        { id: 'h1', role: 'headline', type: 'text', text: 'Reacción real en 42s', x: 72, y: 980, width: 720, height: 140 },
        { id: 'logo', role: 'brand-watermark', type: 'image', assetPath: 'brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png', text: '', x: 72, y: 1180, width: 130, height: 36 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, true, `Expected PASS, got: ${JSON.stringify(result.violations)}`);
  });

  it('fails 9:16 story violating top 285px, bottom 672px, or right rail 227x768', () => {
    const manifest = {
      format: '9:16',
      serviceLine: 'reaccion',
      caption: 'Corto.',
      nodes: [
        { id: 'top-text', role: 'headline', type: 'text', text: 'Muy arriba', x: 80, y: 180, width: 400, height: 60 },
        { id: 'rail-text', role: 'telemetry', type: 'text', text: 'En rail', x: 880, y: 1170, width: 140, height: 30 },
        { id: 'bottom-logo', role: 'brand-watermark', type: 'image', text: '', x: 80, y: 1300, width: 130, height: 40 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    assert.ok(result.violations.some((v) => v.rule === 'SAFE_ZONE_9_16_TOP'));
    assert.ok(result.violations.some((v) => v.rule === 'SAFE_ZONE_9_16_RAIL'));
    assert.ok(result.violations.some((v) => v.rule === 'SAFE_ZONE_9_16_BOTTOM'));
  });

  it('fails when canvas has more than 10 rendered words or contains body paragraphs', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'instalaciones',
      caption: 'Corto.',
      nodes: [
        {
          id: 'h1',
          role: 'headline',
          type: 'text',
          text: 'Uno dos tres cuatro cinco seis siete ocho nueve diez once',
          x: 80,
          y: 300,
          width: 700,
          height: 200,
        },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    assert.ok(result.violations.some((v) => v.rule === 'MAX_CANVAS_WORDS'));
  });

  it('fails on forbidden UI elements (CTA button, card grid, phone mockup, top navbar)', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'instalaciones',
      caption: 'Corto.',
      nodes: [
        { id: 'cta', role: 'button', type: 'cta-button', text: 'Cotizar', x: 80, y: 800, width: 220, height: 56 },
        { id: 'grid', role: 'feature-grid', type: 'card-grid', text: '', x: 80, y: 400, width: 900, height: 300 },
        { id: 'phone', role: 'phone-mockup', type: 'device-frame', text: '', x: 300, y: 200, width: 400, height: 700 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    const rules = result.violations.map((v) => v.rule);
    assert.ok(rules.includes('FORBIDDEN_NODE_TYPE'));
    assert.ok(result.violations.filter((v) => v.rule === 'FORBIDDEN_NODE_TYPE').length >= 3);
  });

  it('fails on forbidden text (TELEMETRÍA & SEGURIDAD, SENA) and long caption first sentence (>120 chars)', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'mecanica',
      caption: 'Esta es una primera oracion extremadamente larga diseñada para superar el umbral de ciento veinte caracteres antes del corte de Instagram. Segunda oracion.',
      nodes: [
        { id: 'bad1', role: 'brand-watermark', type: 'text', text: 'TELEMETRÍA & SEGURIDAD', x: 80, y: 900, width: 320, height: 30 },
        { id: 'bad2', role: 'headline', type: 'text', text: 'Técnicos SENA', x: 80, y: 500, width: 320, height: 60 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    assert.ok(result.violations.some((v) => v.rule === 'FORBIDDEN_BRAND_TERM'));
    assert.ok(result.violations.some((v) => v.rule === 'FORBIDDEN_SENA_TERM'));
    assert.ok(result.violations.some((v) => v.rule === 'CAPTION_PREFOLD_LENGTH'));
  });

  it('parses raw FigCraft inspect_document tree using absoluteBounds', () => {
    const figCraftDoc = {
      name: 'Post_4_5',
      width: 1080,
      height: 1350,
      children: [
        {
          id: 'n1',
          name: 'bg_photo',
          type: 'image',
          absoluteBounds: { x: 0, y: 0, width: 1080, height: 1350 },
        },
        {
          id: 'n2',
          name: 'headline_main',
          type: 'text',
          text: 'Sin señal en la vía',
          absoluteBounds: { x: 80, y: 760, width: 820, height: 120 },
        },
        {
          id: 'n3',
          name: 'logo_brand-watermark',
          type: 'image',
          absoluteBounds: { x: 80, y: 1010, width: 130, height: 36 },
        },
      ],
    };

    const nodes = extractNodesFromFigCraft(figCraftDoc);
    assert.equal(nodes.length, 3);
    assert.equal(nodes[1].role, 'headline');
    assert.equal(nodes[2].role, 'brand-watermark');

    const result = validateSocialPiece({
      format: '4:5',
      serviceLine: 'reaccion',
      caption: 'Señal perdida en la variante. Respuesta táctica inmediata.',
      nodes,
    });
    assert.equal(result.pass, true);
  });
});


describe('social-safe-zone-check validator v3.0 (forbidden CTAs, carousels, video 9:16)', () => {
  it('fails with FORBIDDEN_CTA_TERM when canvas nodes render forbidden CTA strings from tokens', () => {
    const manifest = {
      format: '4:5',
      serviceLine: 'instalaciones',
      caption: 'Cobertura GPS en ruta nacional. Escríbenos por DM.',
      nodes: [
        { id: 'h1', role: 'headline', type: 'text', text: 'GPS oculto 10s', x: 72, y: 740, width: 800, height: 120 },
        { id: 'bad-cta', role: 'headline', type: 'text', text: 'Solicitar ahora', x: 72, y: 920, width: 320, height: 60 },
      ],
    };

    const result = validateSocialPiece(manifest);
    assert.equal(result.pass, false);
    assert.ok(result.violations.some((v) => v.rule === 'FORBIDDEN_CTA_TERM'));
  });

  it('validates multi-slide 4:5 carousels and enforces Slide 2 hook + max 8 headline words per slide', () => {
    const validCarousel = {
      format: '4:5',
      serviceLine: 'flotas',
      caption: 'Detenciones nocturnas en corredor norte sin perder trazabilidad. Revisa el protocolo completo.',
      slides: [
        {
          nodes: [
            { id: 'bg1', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
            { id: 'h1', role: 'headline', type: 'text', text: 'Carga detenida a las 2 AM', x: 72, y: 720, width: 880, height: 150 },
          ],
        },
        {
          nodes: [
            { id: 'bg2', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
            { id: 'h2', role: 'headline', type: 'text', text: 'Tres señales antes del bloqueo', x: 72, y: 680, width: 880, height: 150 },
          ],
        },
        {
          nodes: [
            { id: 'h3', role: 'headline', type: 'text', text: 'Corte remoto a 0 km/h', x: 72, y: 700, width: 820, height: 140 },
            { id: 'logo', role: 'brand-watermark', type: 'image', text: '', x: 72, y: 1000, width: 150, height: 42 },
          ],
        },
      ],
    };

    const okResult = validateSocialPiece(validCarousel);
    assert.equal(okResult.pass, true, `Expected PASS, got: ${JSON.stringify(okResult.violations)}`);
    assert.equal(okResult.stats.slideCount, 3);

    const brokenCarousel = {
      format: '4:5',
      serviceLine: 'flotas',
      caption: 'Resumen corto.',
      slides: [
        {
          nodes: [
            { id: 'h1', role: 'headline', type: 'text', text: 'Portada válida', x: 72, y: 720, width: 800, height: 120 },
          ],
        },
        {
          // Slide 2 sin titular (falta segunda portada)
          nodes: [
            { id: 'bg2', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 },
          ],
        },
        {
          nodes: [
            {
              id: 'h3',
              role: 'headline',
              type: 'text',
              text: 'Este titular excede las ocho palabras permitidas por slide',
              x: 72,
              y: 1020,
              width: 880,
              height: 150,
            },
          ],
        },
      ],
    };

    const badResult = validateSocialPiece(brokenCarousel);
    assert.equal(badResult.pass, false);
    assert.ok(badResult.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_2_HOOK'));
    assert.ok(badResult.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_HEADLINE_WORDS'));
    assert.ok(badResult.violations.some((v) => v.rule === 'SAFE_ZONE_4_5_BOTTOM'));
  });

  it('validates 9:16 video safe zones (288/672/96/192), <=59s duration, and <=2x5 subtitle limits', () => {
    const validVideo = {
      format: 'video_9_16',
      mediaType: 'video',
      durationSec: 42,
      serviceLine: 'reaccion',
      caption: 'Corte remoto validado en corredor sur. Técnicos certificados 24/7.',
      subtitles: [
        { id: 'sub-1', lines: ['Motor detenido en ruta', 'Alerta enviada al instante'] },
      ],
      nodes: [
        { id: 'h1', role: 'headline', type: 'text', text: 'Corte a 0 km/h', x: 110, y: 360, width: 720, height: 120 },
        { id: 'logo', role: 'brand-watermark', type: 'image', text: '', x: 110, y: 1160, width: 150, height: 42 },
      ],
    };

    const okResult = validateSocialPiece(validVideo);
    assert.equal(okResult.pass, true, `Expected PASS, got: ${JSON.stringify(okResult.violations)}`);

    const badVideo = {
      format: '9:16',
      mediaType: 'video',
      durationSec: 65,
      serviceLine: 'reaccion',
      caption: 'Corto.',
      subtitles: [
        {
          id: 'sub-bad',
          lines: [
            'Esta línea tiene demasiadas palabras juntas aquí',
            'Segunda línea',
            'Tercera línea prohibida',
          ],
        },
      ],
      nodes: [
        { id: 'left-out', role: 'headline', type: 'text', text: 'Muy a la izquierda', x: 60, y: 260, width: 860, height: 120 },
        { id: 'bottom-out', role: 'telemetry', type: 'text', text: 'Abajo', x: 120, y: 1220, width: 200, height: 60 },
      ],
    };

    const badResult = validateSocialPiece(badVideo);
    assert.equal(badResult.pass, false);
    const rules = new Set(badResult.violations.map((v) => v.rule));
    assert.ok(rules.has('VIDEO_MAX_DURATION'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_LEFT'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_RIGHT'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_TOP'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_BOTTOM'));
    assert.ok(rules.has('VIDEO_SUBTITLE_MAX_LINES'));
    assert.ok(rules.has('VIDEO_SUBTITLE_WORDS_PER_LINE'));
  });
});


describe('social-safe-zone-check v3.0 edge cases (bounds, story lateral, video, carousel, FigCraft)', () => {
  it('rejects NaN/negative bounds, story_9_16 lateral violations, and TELEMETRÍA & SEGURIDAD in caption', () => {
    const res = validateSocialPiece({
      format: '9:16',
      serviceLine: 'reaccion',
      caption: 'ORVA — TELEMETRÍA & SEGURIDAD vehicular.',
      nodes: [
        { id: 'bad-nan', role: 'headline', type: 'text', text: 'NaN', x: Number('abc'), y: 400, width: 200, height: 60 },
        { id: 'bad-neg', role: 'headline', type: 'text', text: 'Neg', x: 100, y: 400, width: -10, height: 60 },
        { id: 'lat-left', role: 'headline', type: 'text', text: 'Left', x: 30, y: 500, width: 200, height: 60 },
      ],
    });
    assert.equal(res.pass, false);
    assert.equal(res.violations.filter((v) => v.rule === 'INVALID_NODE_BOUNDS').length, 2);
    assert.ok(res.violations.some((v) => v.rule === 'SAFE_ZONE_9_16_LATERAL'));
    assert.ok(res.violations.some((v) => v.rule === 'FORBIDDEN_BRAND_TERM' && v.nodeId === 'caption'));
  });

  it('rejects invalid video_9_16 durations, boundary >59s, and string/null subtitles', () => {
    for (const badDur of [0, -5, Number.NaN, '40', undefined]) {
      const durRes = validateSocialPiece({
        format: 'video_9_16',
        durationSec: badDur,
        caption: 'Corte a 0 km/h.',
        nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Corte seguro', x: 120, y: 400, width: 500, height: 80 }],
      });
      assert.equal(durRes.pass, false);
      assert.ok(durRes.violations.some((v) => v.rule === 'VIDEO_INVALID_DURATION'));
    }

    assert.equal(
      validateSocialPiece({
        format: 'video_9_16',
        durationSec: 59,
        caption: 'Corte a 0 km/h.',
        nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Corte seguro', x: 120, y: 400, width: 500, height: 80 }],
      }).pass,
      true
    );

    const subRes = validateSocialPiece({
      format: 'video_9_16',
      durationSec: 60,
      caption: 'Corte.',
      subtitles: ['Uno\nDos\nTres', null],
      nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Corte seguro', x: 120, y: 400, width: 500, height: 80 }],
    });
    assert.equal(subRes.pass, false);
    const rules = new Set(subRes.violations.map((v) => v.rule));
    assert.ok(rules.has('VIDEO_MAX_DURATION'));
    assert.ok(rules.has('VIDEO_SUBTITLE_MAX_LINES'));
    assert.ok(rules.has('VIDEO_INVALID_SUBTITLE'));
  });

  it('handles carousel edge cases, FigCraft wrapper pruning, snake_case roles, and blank forbiddenTerms', () => {
    const customTokens = {
      ...loadSocialTokens(),
      forbiddenTerms: ['', '   ', null, 'Solicitar ahora'],
    };

    const edgeRes = validateSocialPiece(
      {
        format: '4:5',
        caption: 'Protocolo nocturno.',
        slides: [
          null,
          { nodes: [{ id: 't2', role: 'telemetry', type: 'text', text: '02/05', x: 72, y: 120, width: 120, height: 30 }] },
        ],
      },
      customTokens
    );
    assert.equal(edgeRes.pass, false);
    assert.ok(edgeRes.violations.some((v) => v.rule === 'CAROUSEL_INVALID_SLIDE'));
    assert.ok(edgeRes.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_2_HOOK'));

    const emptyCarousel = validateSocialPiece({ format: '4:5', caption: 'Ok.', slides: [] }, customTokens);
    assert.equal(emptyCarousel.pass, false);
    assert.ok(emptyCarousel.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_COUNT'));

    const figNodes = extractNodesFromFigCraft({
      id: 'root',
      name: 'headline_group',
      children: [
        { id: 'c1', name: 'card_box', type: 'frame', absoluteBounds: { x: 80, y: 300, width: 200, height: 100 } },
        { id: 'p1', name: 'body_paragraph_main', type: 'text', text: 'Texto', absoluteBounds: { x: 80, y: 500, width: 300, height: 80 } },
      ],
    });
    assert.equal(figNodes.length, 2);
    assert.equal(figNodes[0].role, 'card');
    assert.equal(figNodes[1].role, 'body-paragraph');
    assert.equal(extractNodesFromFigCraft({}).length, 0);
  });
});
