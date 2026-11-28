import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateSocialPiece, extractNodesFromFigCraft, loadSocialTokens } from './social-safe-zone-check.mjs';

describe('portable social-safe-zone-check', () => {
  it('validates compliant 4:5 feed piece and enforces configurable forbiddenTerms', () => {
    const customTokens = {
      ...loadSocialTokens(),
      forbiddenTerms: ['LEGACY_TAG', 'Cotizar ahora'],
    };

    const ok = validateSocialPiece(
      {
        format: '4:5',
        caption: 'Gancho corto antes del corte de Meta.',
        nodes: [
          { id: 'h1', role: 'headline', type: 'text', text: 'Servicio en ruta hoy', x: 72, y: 720, width: 700, height: 140 },
          { id: 'logo', role: 'brand-watermark', type: 'image', text: '', x: 72, y: 1000, width: 140, height: 40 },
        ],
      },
      customTokens
    );
    assert.equal(ok.pass, true);

    const bad = validateSocialPiece(
      {
        format: '4:5',
        caption: 'Gancho corto.',
        nodes: [
          { id: 'h1', role: 'headline', type: 'text', text: 'Con LEGACY_TAG', x: 72, y: 720, width: 400, height: 80 },
        ],
      },
      customTokens
    );
    assert.equal(bad.pass, false);
    assert.ok(bad.violations.some((v) => v.rule === 'FORBIDDEN_TERM'));
  });

  it('extracts FigCraft nodes using absoluteBounds and detects 9:16 right rail collisions', () => {
    const nodes = extractNodesFromFigCraft({
      name: 'Story',
      children: [
        { id: 'railHit', name: 'telemetry', type: 'text', text: 'LIVE', absoluteBounds: { x: 880, y: 1180, width: 120, height: 30 } },
      ],
    });
    const res = validateSocialPiece({ format: '9:16', caption: 'Ok.', nodes });
    assert.equal(res.pass, false);
    assert.ok(res.violations.some((v) => v.rule === 'SAFE_ZONE_STORY_RAIL'));
  });

  it('validates multi-slide 4:5 carousels and requires Slide 2 autonomous hook', () => {
    const validCarousel = {
      format: '4:5',
      caption: 'Short pre-fold hook for carousel.',
      slides: [
        { nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Slide one cover', x: 72, y: 700, width: 700, height: 120 }] },
        { nodes: [{ id: 'h2', role: 'headline', type: 'text', text: 'Slide two second cover', x: 72, y: 700, width: 700, height: 120 }] },
      ],
    };
    const okRes = validateSocialPiece(validCarousel);
    assert.equal(okRes.pass, true);
    assert.equal(okRes.stats.slideCount, 2);

    const badCarousel = {
      format: '4:5',
      caption: 'Short.',
      slides: [
        { nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Cover', x: 72, y: 700, width: 500, height: 100 }] },
        { nodes: [{ id: 'bg2', role: 'photo', type: 'image', text: '', x: 0, y: 0, width: 1080, height: 1350 }] },
        { nodes: [{ id: 'h3', role: 'headline', type: 'text', text: 'One two three four five six seven eight nine', x: 72, y: 1000, width: 700, height: 160 }] },
      ],
    };
    const badRes = validateSocialPiece(badCarousel);
    assert.equal(badRes.pass, false);
    assert.ok(badRes.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_2_HOOK'));
    assert.ok(badRes.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_HEADLINE_WORDS'));
    assert.ok(badRes.violations.some((v) => v.rule === 'SAFE_ZONE_FEED_BOTTOM'));
  });

  it('validates video_9_16 duration <=59s, strict margins (288/672/96/192), and subtitles <=2x5', () => {
    const okVideo = {
      format: '9:16',
      mediaType: 'video',
      durationSec: 38,
      caption: 'Concise caption.',
      subtitles: [{ id: 's1', lines: ['Short line one here', 'Second concise line'] }],
      nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Clear hook', x: 110, y: 340, width: 700, height: 120 }],
    };
    assert.equal(validateSocialPiece(okVideo).pass, true);

    const badVideo = {
      format: 'video_9_16',
      durationSec: 72,
      caption: 'Concise.',
      subtitles: [{ id: 's1', lines: ['Too many words on a single line', 'Two', 'Three'] }],
      nodes: [{ id: 'out', role: 'headline', type: 'text', text: 'Out', x: 50, y: 260, width: 880, height: 1020 }],
    };
    const badRes = validateSocialPiece(badVideo);
    assert.equal(badRes.pass, false);
    const rules = new Set(badRes.violations.map((v) => v.rule));
    assert.ok(rules.has('VIDEO_MAX_DURATION'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_LEFT'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_RIGHT'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_TOP'));
    assert.ok(rules.has('VIDEO_SAFE_ZONE_BOTTOM'));
    assert.ok(rules.has('VIDEO_SUBTITLE_MAX_LINES'));
    assert.ok(rules.has('VIDEO_SUBTITLE_WORDS_PER_LINE'));
  });
});


describe('portable social-safe-zone-check edge cases (bounds, story lateral, video, carousel, FigCraft)', () => {
  it('rejects NaN or negative bounds and enforces story_9_16 lateral xMin/xMax', () => {
    const res = validateSocialPiece({
      format: '9:16',
      caption: 'Ok.',
      nodes: [
        { id: 'bad-nan', role: 'headline', type: 'text', text: 'NaN', x: Number('abc'), y: 400, width: 200, height: 60 },
        { id: 'bad-neg', role: 'headline', type: 'text', text: 'Neg', x: 100, y: 400, width: -10, height: 60 },
        { id: 'lat-left', role: 'headline', type: 'text', text: 'Left', x: 30, y: 500, width: 200, height: 60 },
      ],
    });
    assert.equal(res.pass, false);
    assert.ok(res.violations.filter((v) => v.rule === 'INVALID_NODE_BOUNDS').length === 2);
    assert.ok(res.violations.some((v) => v.rule === 'SAFE_ZONE_STORY_LATERAL'));
  });

  it('rejects invalid video_9_16 durations, boundary >59s, string/null subtitles', () => {
    for (const badDur of [0, -5, Number.NaN, '40', undefined]) {
      const durRes = validateSocialPiece({
        format: 'video_9_16',
        durationSec: badDur,
        caption: 'Ok.',
        nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Title', x: 120, y: 400, width: 500, height: 80 }],
      });
      assert.equal(durRes.pass, false);
      assert.ok(durRes.violations.some((v) => v.rule === 'VIDEO_INVALID_DURATION'));
    }

    assert.equal(
      validateSocialPiece({
        format: 'video_9_16',
        durationSec: 59,
        caption: 'Ok.',
        nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Title', x: 120, y: 400, width: 500, height: 80 }],
      }).pass,
      true
    );

    const subRes = validateSocialPiece({
      format: 'video_9_16',
      durationSec: 60,
      caption: 'Ok.',
      subtitles: ['One\nTwo\nThree', null],
      nodes: [{ id: 'h1', role: 'headline', type: 'text', text: 'Title', x: 120, y: 400, width: 500, height: 80 }],
    });
    assert.equal(subRes.pass, false);
    const rules = new Set(subRes.violations.map((v) => v.rule));
    assert.ok(rules.has('VIDEO_MAX_DURATION'));
    assert.ok(rules.has('VIDEO_SUBTITLE_MAX_LINES'));
    assert.ok(rules.has('VIDEO_INVALID_SUBTITLE'));
  });

  it('handles carousel edge cases, ignores non-leaf FigCraft wrappers and blank forbiddenTerms', () => {
    const tokens = { ...loadSocialTokens(), forbiddenTerms: ['', '   ', null, 'Solicitar ahora'] };
    const edgeRes = validateSocialPiece(
      {
        format: '4:5',
        caption: 'Ok.',
        slides: [
          null,
          { nodes: [{ id: 't2', role: 'telemetry', type: 'text', text: '02/05', x: 72, y: 120, width: 120, height: 30 }] },
        ],
      },
      tokens
    );
    assert.equal(edgeRes.pass, false);
    assert.ok(edgeRes.violations.some((v) => v.rule === 'CAROUSEL_INVALID_SLIDE'));
    assert.ok(edgeRes.violations.some((v) => v.rule === 'CAROUSEL_SLIDE_2_HOOK'));

    const figNodes = extractNodesFromFigCraft({
      id: 'root',
      name: 'headline_group',
      children: [
        { id: 'leaf', name: 'headline_main', type: 'text', text: 'Clean', absoluteBounds: { x: 80, y: 700, width: 500, height: 80 } },
      ],
    });
    assert.equal(figNodes.length, 1);
    assert.equal(extractNodesFromFigCraft({}).length, 0);
  });
});
