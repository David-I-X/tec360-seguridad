"""
Suite TDD (Codework) — Previsualización de Cuadrícula Instagram 3x3 (`social-grid-preview.py`).

Criterios cubiertos (CA-5):
- Generación de cuadrícula 3x3 con celdas 3:4 sobre fondo Obsidian `#0B0B0D` para 1, 3 y 9 imágenes.
- Recorte centrado (`ImageOps.fit`) desde `4:5` (`1080x1350`) y `9:16` (`1080x1920`) sin distorsión.
- Manejo de errores determinista ante lista vacía o rutas inexistentes + soporte CLI (`--dir`, `--out`).
"""
import importlib.util
from pathlib import Path

from PIL import Image, ImageDraw
import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
SCRIPT_PATH = REPO_ROOT / "brand-workspace" / "tools" / "social-grid-preview.py"


def _load_grid_module():
    if not SCRIPT_PATH.exists():
        pytest.fail(f"Missing generator script: {SCRIPT_PATH}")
    spec = importlib.util.spec_from_file_location("social_grid_preview", SCRIPT_PATH)
    module = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(module)
    return module


def _make_sample_image(path: Path, size: tuple[int, int], center_color=(233, 161, 0), bg_color=(11, 11, 13)) -> Path:
    img = Image.new("RGB", size, bg_color)
    draw = ImageDraw.Draw(img)
    cx, cy = size[0] // 2, size[1] // 2
    half = min(size) // 4
    draw.rectangle([cx - half, cy - half, cx + half, cy + half], fill=center_color)
    img.save(path, "PNG")
    return path


@pytest.mark.parametrize("count", [1, 3, 9])
def test_grid_preview_renders_3x3_cells_at_3_4_aspect_on_obsidian(tmp_path: Path, count: int):
    mod = _load_grid_module()
    inputs = [
        _make_sample_image(tmp_path / f"post_{i}.png", (1080, 1350), center_color=(90, 41, 228))
        for i in range(count)
    ]
    out_path = tmp_path / f"grid_{count}.png"

    result_path = mod.build_grid_preview(inputs, out_path, cell_width=360, gap=12)
    assert result_path == out_path
    assert out_path.exists()

    with Image.open(out_path) as grid:
        expected_cell_h = 480  # 360 * 4 / 3
        expected_w = 3 * 360 + 4 * 12
        expected_h = 3 * expected_cell_h + 4 * 12
        assert grid.size == (expected_w, expected_h)
        # Fondo obsidian #0B0B0D en borde superior izquierdo
        assert grid.getpixel((2, 2)) == (11, 11, 13)
        if count < 9:
            # Celda vacía (última fila/columna) mantiene fondo #0B0B0D
            assert grid.getpixel((expected_w - 20, expected_h - 20)) == (11, 11, 13)


def test_grid_preview_center_crops_4x5_and_9x16_without_distortion(tmp_path: Path):
    mod = _load_grid_module()
    img_4x5 = _make_sample_image(tmp_path / "feed_4x5.png", (1080, 1350), center_color=(233, 161, 0))
    img_9x16 = _make_sample_image(tmp_path / "reel_9x16.png", (1080, 1920), center_color=(217, 30, 54))
    out_path = tmp_path / "cropped_grid.png"

    mod.build_grid_preview([img_4x5, img_9x16], out_path, cell_width=360, gap=12)

    with Image.open(out_path) as grid:
        # Centro de celda (0, 0) -> (12 + 180, 12 + 240)
        c0 = grid.getpixel((192, 252))
        assert c0 == (233, 161, 0)
        # Centro de celda (0, 1) -> (12 + 360 + 12 + 180, 12 + 240)
        c1 = grid.getpixel((564, 252))
        assert c1 == (217, 30, 54)


def test_grid_preview_error_handling_and_cli_dir_mode(tmp_path: Path):
    mod = _load_grid_module()

    with pytest.raises(ValueError):
        mod.build_grid_preview([], tmp_path / "empty.png")

    with pytest.raises(FileNotFoundError):
        mod.build_grid_preview([tmp_path / "missing.png"], tmp_path / "missing_out.png")

    assets_dir = tmp_path / "assets"
    assets_dir.mkdir()
    _make_sample_image(assets_dir / "01.png", (1080, 1350))
    _make_sample_image(assets_dir / "02.png", (1080, 1440))
    cli_out = tmp_path / "cli_grid.png"

    exit_code = mod.main(["--dir", str(assets_dir), "--out", str(cli_out)])
    assert exit_code == 0
    assert cli_out.exists()


def test_grid_preview_transparency_exif_truncation_and_bounds_safety(tmp_path: Path, monkeypatch):
    mod = _load_grid_module()

    # 1. RGBA y modo paleta P con transparencia compuestos limpiamente sobre #0B0B0D
    rgba_path = tmp_path / "rgba.png"
    rgba = Image.new("RGBA", (1080, 1350), (0, 0, 0, 0))
    rgba_draw = ImageDraw.Draw(rgba)
    rgba_draw.rectangle([440, 575, 640, 775], fill=(90, 41, 228, 255))
    rgba.save(rgba_path, "PNG")

    pal_path = tmp_path / "palette.png"
    pal = Image.new("P", (1080, 1350), 0)
    pal.putpalette([0, 0, 0, 233, 161, 0] + [0] * 762)
    pal.info["transparency"] = 0
    pal_draw = ImageDraw.Draw(pal)
    pal_draw.rectangle([440, 575, 640, 775], fill=1)
    pal.save(pal_path, "PNG", transparency=0)

    # 2. Imagen JPEG con tag EXIF Orientation=6 (rotada 90° CW): franja izquierda pasa arriba tras rotar
    exif_path = tmp_path / "exif.jpg"
    raw_exif_img = Image.new("RGB", (1920, 1080), (11, 11, 13))
    exif_draw = ImageDraw.Draw(raw_exif_img)
    exif_draw.rectangle([0, 0, 450, 1080], fill=(217, 30, 54))
    exif = Image.Exif()
    exif[0x0112] = 6  # Orientation = Rotate 90 CW
    raw_exif_img.save(exif_path, "JPEG", exif=exif.tobytes())

    out_alpha = tmp_path / "alpha_exif_grid.png"
    mod.build_grid_preview([rgba_path, pal_path, exif_path], out_alpha, cell_width=360, gap=12)
    with Image.open(out_alpha) as grid:
        # Borde de celda RGBA transparente debe ser obsidian #0B0B0D, centro violeta #5A29E4
        assert grid.getpixel((16, 16)) == (11, 11, 13)
        assert grid.getpixel((192, 252)) == (90, 41, 228)
        # Celda 2 (palette P) -> centro ámbar #E9A100
        assert grid.getpixel((564, 252)) == (233, 161, 0)
        # Celda 3 (exif rotada) -> banda superior roja dentro de celda (sin rotar se recortaría!)
        exif_top = grid.getpixel((936, 30))
        assert exif_top[0] > 180 and exif_top[1] < 60 and exif_top[2] < 80

    # 3. >9 imágenes se truncan limpiamente a 3x3
    twelve = [rgba_path] * 12
    out_twelve = tmp_path / "twelve.png"
    mod.build_grid_preview(twelve, out_twelve, cell_width=120, gap=6)
    with Image.open(out_twelve) as g12:
        assert g12.size == (3 * 120 + 4 * 6, 3 * 160 + 4 * 6)

    # 4. --dir excluye --out incluso si --out vive dentro del directorio escaneado
    same_dir = tmp_path / "same_dir"
    same_dir.mkdir()
    _make_sample_image(same_dir / "a.png", (1080, 1350))
    inside_out = same_dir / "grid.png"
    assert mod.main(["--dir", str(same_dir), "--out", str(inside_out)]) == 0
    assert mod.main(["--dir", str(same_dir), "--out", str(inside_out)]) == 0

    # 5. Rechaza bools, cotas exageradas, bombas de píxeles y archivos corruptos
    for bad_kwargs in (
        {"cell_width": True},
        {"cell_width": 0},
        {"cell_width": 3000},
        {"gap": -1},
        {"gap": 512},
        {"columns": 20},
        {"rows": 0},
    ):
        with pytest.raises(ValueError):
            mod.build_grid_preview([rgba_path], tmp_path / "bad.png", **bad_kwargs)

    monkeypatch.setattr(mod, "MAX_SOURCE_PIXELS", 1_000_000)
    with pytest.raises(ValueError):
        mod.build_grid_preview([rgba_path], tmp_path / "bomb.png")

    corrupt = tmp_path / "corrupt.png"
    corrupt.write_bytes(b"not-a-valid-png")
    assert mod.main([str(corrupt), "--out", str(tmp_path / "corrupt_out.png")]) == 1
