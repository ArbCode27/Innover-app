"""
Extrae `brand-logo.png` (fondo transparente, sin sombras ni glow en la imagen)
y `splash.png` (logo limpio y sin cortes para splash nativo de Android/iOS)
desde el activo original en alta resolución `splash-logo.png` del commit `0c4667b`.

Uso:
  python apps/mobile/scripts/extract-brand-logo.py

Requisitos: pillow, numpy, scipy
"""

from __future__ import annotations

import io
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

REPO = Path(__file__).resolve().parents[3]
ASSETS = Path(__file__).resolve().parents[1] / "assets"
ORIGINAL_COMMIT = "0c4667bb"


def _restore_original() -> Image.Image:
    cmd = ["git", "show", f"{ORIGINAL_COMMIT}:apps/mobile/assets/splash-logo.png"]
    proc = subprocess.run(cmd, cwd=REPO, check=True, capture_output=True)
    return Image.open(io.BytesIO(proc.stdout)).convert("RGB")


def main() -> None:
    src = _restore_original()
    arr = np.array(src).astype(float)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    bright = (r + g + b) / 3.0
    diff = np.max(np.abs(arr - 255.0), axis=2)

    # 1. Segmentación del núcleo del logo limpio (sin halos, sombras ni atmósfera)
    # Estrella roja
    star_real = (r > 150) & (r - g > 50) & (r - b > 50) & (g < 160) & (b < 160)

    # Texto azul marino (STAR y CONECTADOS)
    text_real = (
        (bright < 165) & (b >= r - 15) & (diff > 55) & (r < 155) & (g < 160)
    )

    logo_core = star_real | text_real

    # 2. Transformada de distancia euclidiana para aislar el antialiasing subpixel
    dist = distance_transform_edt(~logo_core)

    # Alpha:
    # - Núcleo del logo: 255 (opaco)
    # - Borde de antialiasing (hasta 2.2 px): transición suave
    # - Fondo (> 2.2 px): 0 (elimina por completo sombras y glow difuso)
    alpha = np.zeros_like(dist)
    alpha[logo_core] = 255.0
    edge_mask = (dist > 0) & (dist <= 2.2)
    alpha[edge_mask] = np.clip(
        (diff[edge_mask] - 12.0) / (180.0 - 12.0) * 255.0, 0.0, 255.0
    )

    # Desmezclado de color en bordes para evitar halos blanquecinos
    a_norm = np.clip(alpha / 255.0, 0.0, 1.0)[:, :, None]
    fg = np.where(
        a_norm > 0.02,
        (arr - (1.0 - a_norm) * 255.0) / np.maximum(a_norm, 0.02),
        arr,
    )
    fg = np.clip(fg, 0.0, 255.0)

    clean_rgba = Image.fromarray(
        np.dstack([fg, alpha]).astype(np.uint8), "RGBA"
    )

    # Bounding box con margen de resguardo de 32 px para antialiasing seguro
    ys, xs = np.where(alpha > 5)
    if len(xs) == 0:
        raise SystemExit("No logo content found")

    pad = 32
    crop_x0 = max(0, int(xs.min()) - pad)
    crop_y0 = max(0, int(ys.min()) - pad)
    crop_x1 = min(src.width, int(xs.max()) + pad + 1)
    crop_y1 = min(src.height, int(ys.max()) + pad + 1)
    cropped = clean_rgba.crop((crop_x0, crop_y0, crop_x1, crop_y1))

    # Guardar brand-logo.png (RGBA transparente, limpio, sin sombras)
    cropped.save(ASSETS / "brand-logo.png", optimize=True)

    # Guardar splash.png (RGBA transparente con márgenes seguros para Android 12+ e iOS)
    cropped.save(ASSETS / "splash.png", optimize=True)

    # notification-icon.png (Android notification: 96x96 blanco puro sobre transparente)
    _generate_notification_icon()

    print(
        f"Wrote clean brand-logo.png + splash.png ({cropped.size[0]}x{cropped.size[1]}) + notification-icon.png"
    )


def _generate_notification_icon() -> None:
    from PIL import ImageDraw

    S = 384
    pad = S * 0.1
    content_size = S * 0.8
    scale = content_size / 24.0

    raw_pts = [
        (12, 2),
        (14.8, 8.6),
        (22, 9.3),
        (16.7, 14.1),
        (18.2, 21.2),
        (12, 17.5),
        (5.8, 21.2),
        (7.3, 14.1),
        (2, 9.3),
        (9.2, 8.6),
    ]
    pts = [(pad + x * scale, pad + y * scale) for x, y in raw_pts]

    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.polygon(pts, fill=(255, 255, 255, 255))
    icon = img.resize((96, 96), Image.Resampling.LANCZOS)
    icon.save(ASSETS / "notification-icon.png", optimize=True)


if __name__ == "__main__":
    main()
