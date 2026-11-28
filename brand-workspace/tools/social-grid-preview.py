"""
Generador local determinista de previsualización de cuadrícula Instagram 3x3 (aspecto 3:4).

Uso CLI:
  python brand-workspace/tools/social-grid-preview.py --out preview.png post1.png post2.png ...
  python brand-workspace/tools/social-grid-preview.py --dir brand-workspace/deliverables/social/carousel --out grid.png
"""
from __future__ import annotations

import argparse
from collections.abc import Sequence
from pathlib import Path
import sys

from PIL import Image, ImageOps, UnidentifiedImageError

OBSIDIAN_BG = (11, 11, 13)  # #0B0B0D ORVA v4.5
SUPPORTED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_SOURCE_PIXELS = 40_000_000
MAX_CELL_WIDTH = 2160
MAX_GAP = 256
MAX_GRID_AXIS = 12


def _validate_int_bound(value: int, name: str, *, minimum: int, maximum: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < minimum or value > maximum:
        raise ValueError(f"Parámetro '{name}' inválido ({value}); rango permitido: {minimum}..{maximum}.")
    return value


def _has_alpha(img: Image.Image) -> bool:
    return img.mode in ("RGBA", "LA", "PA", "RGBa") or (
        img.mode == "P" and "transparency" in img.info
    )


def build_grid_preview(
    image_paths: Sequence[str | Path],
    output_path: str | Path,
    *,
    cell_width: int = 360,
    gap: int = 12,
    columns: int = 3,
    rows: int = 3,
) -> Path:
    """Renderiza hasta `columns * rows` imágenes recortadas al centro en celdas 3:4."""
    cell_width = _validate_int_bound(cell_width, "cell_width", minimum=1, maximum=MAX_CELL_WIDTH)
    gap = _validate_int_bound(gap, "gap", minimum=0, maximum=MAX_GAP)
    columns = _validate_int_bound(columns, "columns", minimum=1, maximum=MAX_GRID_AXIS)
    rows = _validate_int_bound(rows, "rows", minimum=1, maximum=MAX_GRID_AXIS)

    paths = [Path(p) for p in image_paths]
    if not paths:
        raise ValueError("Se requiere al menos una imagen para generar la previsualización.")

    for path in paths:
        if not path.is_file():
            raise FileNotFoundError(f"Imagen no encontrada: {path}")

    cell_height = round(cell_width * 4 / 3)
    canvas_w = columns * cell_width + (columns + 1) * gap
    canvas_h = rows * cell_height + (rows + 1) * gap
    canvas = Image.new("RGB", (canvas_w, canvas_h), OBSIDIAN_BG)

    for idx, img_path in enumerate(paths[: columns * rows]):
        row, col = divmod(idx, columns)
        x = gap + col * (cell_width + gap)
        y = gap + row * (cell_height + gap)
        with Image.open(img_path) as raw:
            if raw.width * raw.height > MAX_SOURCE_PIXELS:
                raise ValueError(
                    f"Imagen supera el límite de {MAX_SOURCE_PIXELS} px ({raw.width}x{raw.height}): {img_path}"
                )
            transposed = ImageOps.exif_transpose(raw)
            has_alpha = _has_alpha(transposed)
            working = transposed.convert("RGBA") if has_alpha else transposed.convert("RGB")
            fitted = ImageOps.fit(
                working,
                (cell_width, cell_height),
                method=Image.Resampling.LANCZOS,
                centering=(0.5, 0.5),
            )
            if has_alpha:
                tile_bg = Image.new("RGBA", (cell_width, cell_height), (*OBSIDIAN_BG, 255))
                cell_tile = Image.alpha_composite(tile_bg, fitted).convert("RGB")
            else:
                cell_tile = fitted
        canvas.paste(cell_tile, (x, y))

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out, "PNG")
    return out


def collect_images_from_dir(directory: Path, exclude: Path | None = None) -> list[Path]:
    """Recolecta imágenes ordenadas alfabéticamente desde un directorio."""
    if not directory.is_dir():
        raise FileNotFoundError(f"Directorio no encontrado: {directory}")
    excluded_resolved = exclude.resolve() if exclude else None
    found = []
    for entry in sorted(directory.iterdir()):
        if not entry.is_file():
            continue
        if entry.suffix.lower() not in SUPPORTED_EXTENSIONS:
            continue
        if excluded_resolved and entry.resolve() == excluded_resolved:
            continue
        found.append(entry)
    return found


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Genera una previsualización 3x3 (celdas 3:4 sobre #0B0B0D) para feeds sociales."
    )
    parser.add_argument("images", nargs="*", help="Rutas de imágenes en orden de lectura del feed.")
    parser.add_argument("--dir", dest="directory", help="Directorio con imágenes a ordenar.")
    parser.add_argument("--out", required=True, help="Ruta del PNG de salida.")
    parser.add_argument("--cell-width", type=int, default=360, help="Ancho en px de cada celda 3:4.")
    parser.add_argument("--gap", type=int, default=12, help="Separación en px entre celdas.")
    args = parser.parse_args(argv)

    out_path = Path(args.out)
    try:
        inputs: list[Path] = [Path(p) for p in args.images]
        if args.directory:
            inputs.extend(collect_images_from_dir(Path(args.directory), exclude=out_path))
        build_grid_preview(inputs, out_path, cell_width=args.cell_width, gap=args.gap)
    except (
        ValueError,
        FileNotFoundError,
        OSError,
        UnidentifiedImageError,
        Image.DecompressionBombError,
    ) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
