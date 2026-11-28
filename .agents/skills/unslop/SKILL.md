---
name: unslop
description: Edit or audit prose for AI writing patterns. Use when someone wants to humanize a draft, remove slop, flag robotic phrasing, or learn and write in an author's voice.
license: MIT
user-invocable: true
argument-hint: "[teach · cleanup · rewrite · mimic] [input]"
metadata:
  author: claytonkim
  version: "2.3.0"
---

# Unslop

Open the matching command before acting. Input can be pasted text, a file, or stdin.
For audits and rewrites, [the core contract](references/core-contract.md) governs what to edit and preserve.

## Routing by phrase

| Request | Command |
|---------|---------|
| `rewrite`, humanize a draft, or bare `/unslop <text>` | [references/commands/rewrite.md](references/commands/rewrite.md) |
| `cleanup`, propose edits I can accept or reject | [references/commands/cleanup.md](references/commands/cleanup.md) |
| audit, review before publication, flag only, or `--report` | [references/commands/cleanup.md](references/commands/cleanup.md#report-only) |
| `teach`, build a voice profile | [references/commands/teach.md](references/commands/teach.md) |
| harvest writing samples, what writing of mine do you have? | [references/commands/teach.md](references/commands/teach.md#1-gather-samples-harvest) |
| calibrate my voice profile, quiz me on paired samples | [references/commands/teach.md](references/commands/teach.md#calibrate) |
| `mimic` or draft in my voice | [references/commands/mimic.md](references/commands/mimic.md) |
| refine until it sounds like me | [references/commands/mimic.md](references/commands/mimic.md#refine) |
| voice check, does this sound like me? | [references/commands/mimic.md](references/commands/mimic.md#voice-check) |
| add a newly observed AI tell to the library | [references/commands/contribute.md](references/commands/contribute.md) |

## Output Format

Before writing, read the selected voice preset in `presets/`. The default is `crisp`; `--preset` also accepts `warm`, `expert`, and `story`.

Return the cleaned text for a rewrite. For a report, give **Issues Found** (span, category, severity, contextual reason) and **Assessment** (confirmed defects and judgment calls). Preserve the original text in report mode.

For strict or requested analysis, return **Transformed Text** and **Validation**. Report constraints preserved, before/after pattern counts, structure, readability grade, sentence variance, percentage changed, and rubric score. With `--strict`, scores below 32/40 fail. See [the rubric](references/rubric.md).

## Soporte Bilingüe (EN/ES) e Integración rápida en `brandingwork`

Los escáneres (`scripts/_lang.py`, `scripts/banned_phrase_scan.py`, `scripts/structure_scan.py`) operan de forma nativa sobre prosa y micro-copy en **inglés y español**, incluyendo reglas de marca Tec360 (`references/packs/pack-es-tec360-ui.md`) bajo el preset por defecto `presets/crisp-human.md`.

```powershell
python .agents/skills/unslop/scripts/banned_phrase_scan.py <archivo>
python .agents/skills/unslop/scripts/structure_scan.py <archivo>
python .agents/skills/unslop/scripts/validate_preservation.py <original> <transformado> --strict
```
