# Vertical Video `9:16` Production Guide (`socialwork` Portable v3.0)

1. **Real Clips / HTML-GSAP (`hyperframes` + `ffmpeg`):** Trim to `<= 59s`, crop/scale to `1080x1920`, place animated subtitles (`<= 2 lines`, `3–5 words/line`) strictly inside `x=96..888, y=288..1248`, normalize audio to `-14 LUFS`.
2. **Kinetic Text & Data (`remotion-shorts-skill` + `remotion-best-practices`):** Deterministic React frame animation (`useCurrentFrame` / `interpolate`, never CSS transitions) with code-enforced margins (`288` top, `672` bottom, `96` left, `192` right) and `<= 59s` hard cap.
3. **Local Reference Breakdown (`ffprobe` + `ffmpeg`):** Extract shot pacing and keyframes solely from user-supplied local `.mp4` files; never access private browser cookies or sessions.
