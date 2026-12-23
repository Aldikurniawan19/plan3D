"""
Blender 4.2 Headless Builder, Studio Preview Renderer & Lightweight GLB Exporter
for a Faithful, Razor-Sharp Yamaha Aerox Alpha CyberCity (2025/2026).

Architecture (v2 — Exact R-Series Supersport Proportions & Zero-Gap Sculpted Fairings):
  - Multi-plane sculpted aerodynamic fairing shells with crisp styling creases + beveled
    smooth edges (no mushy blobs, no disconnected floating panels!)
  - Smooth supersampled vector graphic engine (anti-aliased polygons & crisp sans-serif
    stroke lettering — zero blocky pixel fonts!) for CyberCity iridescent teal/cobalt/violet
    paint, crimson racing slashes, 'YAMAHA', 'VVA', 'ABS', and diagonal 'AEROX' graphics
  - Seamless unified front end: low-slung cockpit + smoked windscreen directly joined via
    steering cowl to broad athletic indigo-violet nose mask + recessed dual-projector LED
    headlight eyes + full-return cyan-blue side wings sealing cleanly into lower belly keel
  - Lean, chiseled step-through mid-body with recessed knee pockets, stepped footboards,
    slanted crimson-red 'AEROX' boomerang flank & tight-fitting 2-tier stepped racing seat
  - Wide-open sporty rear suspension bay showcasing twin gold piggyback sub-tank coil shocks,
    chiseled CVT cover (left), louvered radiator shroud & upswept faceted sport exhaust (right)
  - 14-inch vermilion-red 6-spoke alloy rims, sport tires (110/80-14 & 140/70-14), real 3D
    perforated stainless front & rear disc brakes + ABS tone rings + brake calipers

Outputs:
  - exports/yamaha-aerox-alpha-cybercity.glb
  - exports/yamaha-aerox-alpha-cybercity.blend
  - Optional 4-angle studio renders when --render <out_dir> is passed.

Coordinate Convention (Blender Z-up):
  - Ground plane: Z = 0.0
  - Front of scooter: -Y   (maps to +Z in standard glTF Y-up)
  - Rear of scooter:  +Y   (maps to -Z in standard glTF Y-up)
  - Rider's LEFT:     +X   (CVT casing, airbox, folded side stand)
  - Rider's RIGHT:    -X   (hero photo side: front & rear disc brakes, radiator, upswept exhaust)
"""

import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector


# =============================================================================
# ANTI-ALIASED VECTOR DRAWING & SUPERSAMPLED LIVERY TEXTURE ENGINE
# =============================================================================
def srgb_hex_to_linear(hex_int):
    r = ((hex_int >> 16) & 0xFF) / 255.0
    g = ((hex_int >> 8) & 0xFF) / 255.0
    b = (hex_int & 0xFF) / 255.0

    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


def make_pbr_mat(
    name,
    hex_color,
    roughness=0.35,
    metallic=0.0,
    coat_weight=0.0,
    coat_roughness=0.08,
    alpha=1.0,
    emission_hex=None,
    emission_strength=0.0,
    specular_ior=0.5,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_hex_to_linear(hex_color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular_ior
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission_hex is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = srgb_hex_to_linear(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def pack_rgba_image(name, rgba_array):
    h, w, _ = rgba_array.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True)
    flipped = np.flipud(rgba_array).astype(np.float32)
    img.pixels.foreach_set(flipped.ravel())
    img.pack()
    return img


def make_image_mat(
    name,
    rgba_array,
    roughness=0.22,
    metallic=0.38,
    coat_weight=0.90,
    coat_roughness=0.05,
    emission_strength=0.0,
    bump_array=None,
    bump_strength=0.30,
):
    img = pack_rgba_image(f"{name}_Tex", rgba_array)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    tex_node.location = (-380, 260)
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if bump_array is not None:
        b_img = pack_rgba_image(f"{name}_BumpTex", bump_array)
        b_img.colorspace_settings.name = "Non-Color"
        b_tex = nt.nodes.new("ShaderNodeTexImage")
        b_tex.image = b_img
        b_tex.location = (-380, -80)
        b_node = nt.nodes.new("ShaderNodeBump")
        b_node.inputs["Strength"].default_value = bump_strength
        b_node.inputs["Distance"].default_value = 0.008
        b_node.location = (-140, -80)
        nt.links.new(b_tex.outputs["Color"], b_node.inputs["Height"])
        nt.links.new(b_node.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def lerp_rgb(c0, c1, t):
    t = np.clip(t, 0.0, 1.0)[..., None]
    return c0 * (1.0 - t) + c1 * t


def draw_aa_segment(buf, x0, y0, x1, y1, thickness, color):
    """Draw a smooth anti-aliased vector capsule stroke onto an RGBA float32 buffer."""
    h, w, _ = buf.shape
    pad = int(math.ceil(thickness + 2.0))
    min_x = max(0, int(min(x0, x1)) - pad)
    max_x = min(w, int(max(x0, x1)) + pad + 1)
    min_y = max(0, int(min(y0, y1)) - pad)
    max_y = min(h, int(max(y0, y1)) + pad + 1)
    if min_x >= max_x or min_y >= max_y:
        return
    yy, xx = np.mgrid[min_y:max_y, min_x:max_x]
    dx = x1 - x0
    dy = y1 - y0
    l2 = dx * dx + dy * dy
    if l2 < 1e-6:
        dist = np.sqrt((xx - x0) ** 2 + (yy - y0) ** 2)
    else:
        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0.0, 1.0)
        px = x0 + t * dx
        py = y0 + t * dy
        dist = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
    alpha = np.clip(thickness + 0.75 - dist, 0.0, 1.0)
    col = np.array(color[:3], dtype=np.float32)
    sub = buf[min_y:max_y, min_x:max_x, :3]
    buf[min_y:max_y, min_x:max_x, :3] = sub * (1.0 - alpha[..., None]) + col * alpha[..., None]


def draw_aa_polygon(buf, pts, color):
    """Fill a crisp anti-aliased convex/simple polygon in normalized or pixel coords."""
    h, w, _ = buf.shape
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    min_x = max(0, int(min(xs)) - 1)
    max_x = min(w, int(max(xs)) + 2)
    min_y = max(0, int(min(ys)) - 1)
    max_y = min(h, int(max(ys)) + 2)
    if min_x >= max_x or min_y >= max_y:
        return
    yy, xx = np.mgrid[min_y:max_y, min_x:max_x]
    inside = np.zeros(xx.shape, dtype=bool)
    n = len(pts)
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        cond = ((yi > yy) != (yj > yy)) & (xx < (xj - xi) * (yy - yi) / ((yj - yi) + 1e-9) + xi)
        inside ^= cond
        j = i
    col = np.array(color[:3], dtype=np.float32)
    buf[min_y:max_y, min_x:max_x, :3][inside] = col


# Smooth vector stroke alphabet in unit [0..1] box (ZERO blocky pixel fonts!)
VECTOR_FONT = {
    "A": [((0.08, 1.0), (0.50, 0.0)), ((0.50, 0.0), (0.92, 1.0)), ((0.22, 0.68), (0.78, 0.68))],
    "B": [((0.12, 0.0), (0.12, 1.0)), ((0.12, 0.0), (0.76, 0.0)), ((0.76, 0.0), (0.86, 0.22)), ((0.86, 0.22), (0.72, 0.48)),
          ((0.12, 0.48), (0.78, 0.48)), ((0.78, 0.48), (0.90, 0.72)), ((0.90, 0.72), (0.76, 1.0)), ((0.12, 1.0), (0.76, 1.0))],
    "C": [((0.88, 0.16), (0.68, 0.0)), ((0.68, 0.0), (0.26, 0.0)), ((0.26, 0.0), (0.10, 0.24)),
          ((0.10, 0.24), (0.10, 0.76)), ((0.10, 0.76), (0.26, 1.0)), ((0.26, 1.0), (0.68, 1.0)), ((0.68, 1.0), (0.88, 0.84))],
    "E": [((0.14, 0.0), (0.14, 1.0)), ((0.14, 0.0), (0.88, 0.0)), ((0.14, 0.48), (0.76, 0.48)), ((0.14, 1.0), (0.88, 1.0))],
    "G": [((0.88, 0.16), (0.68, 0.0)), ((0.68, 0.0), (0.24, 0.0)), ((0.24, 0.0), (0.10, 0.24)), ((0.10, 0.24), (0.10, 0.76)),
          ((0.10, 0.76), (0.24, 1.0)), ((0.24, 1.0), (0.86, 1.0)), ((0.86, 1.0), (0.86, 0.52)), ((0.50, 0.52), (0.86, 0.52))],
    "H": [((0.14, 0.0), (0.14, 1.0)), ((0.86, 0.0), (0.86, 1.0)), ((0.14, 0.48), (0.86, 0.48))],
    "I": [((0.50, 0.0), (0.50, 1.0)), ((0.24, 0.0), (0.76, 0.0)), ((0.24, 1.0), (0.76, 1.0))],
    "K": [((0.14, 0.0), (0.14, 1.0)), ((0.86, 0.0), (0.16, 0.52)), ((0.36, 0.40), (0.88, 1.0))],
    "M": [((0.10, 1.0), (0.10, 0.0)), ((0.10, 0.0), (0.50, 0.64)), ((0.50, 0.64), (0.90, 0.0)), ((0.90, 0.0), (0.90, 1.0))],
    "N": [((0.14, 1.0), (0.14, 0.0)), ((0.14, 0.0), (0.86, 1.0)), ((0.86, 1.0), (0.86, 0.0))],
    "O": [((0.24, 0.0), (0.76, 0.0)), ((0.76, 0.0), (0.90, 0.22)), ((0.90, 0.22), (0.90, 0.78)),
          ((0.90, 0.78), (0.76, 1.0)), ((0.76, 1.0), (0.24, 1.0)), ((0.24, 1.0), (0.10, 0.78)),
          ((0.10, 0.78), (0.10, 0.22)), ((0.10, 0.22), (0.24, 0.0))],
    "R": [((0.14, 0.0), (0.14, 1.0)), ((0.14, 0.0), (0.76, 0.0)), ((0.76, 0.0), (0.88, 0.24)),
          ((0.88, 0.24), (0.76, 0.50)), ((0.14, 0.50), (0.76, 0.50)), ((0.50, 0.50), (0.88, 1.0))],
    "S": [((0.86, 0.14), (0.68, 0.0)), ((0.68, 0.0), (0.24, 0.0)), ((0.24, 0.0), (0.12, 0.22)),
          ((0.12, 0.22), (0.24, 0.46)), ((0.24, 0.46), (0.76, 0.54)), ((0.76, 0.54), (0.88, 0.78)),
          ((0.88, 0.78), (0.74, 1.0)), ((0.74, 1.0), (0.24, 1.0)), ((0.24, 1.0), (0.12, 0.84))],
    "T": [((0.08, 0.0), (0.92, 0.0)), ((0.50, 0.0), (0.50, 1.0))],
    "V": [((0.10, 0.0), (0.50, 1.0)), ((0.50, 1.0), (0.90, 0.0))],
    "X": [((0.10, 0.0), (0.90, 1.0)), ((0.90, 0.0), (0.10, 1.0))],
    "Y": [((0.10, 0.0), (0.50, 0.50)), ((0.90, 0.0), (0.50, 0.50)), ((0.50, 0.50), (0.50, 1.0))],
    "0": [((0.24, 0.0), (0.76, 0.0)), ((0.76, 0.0), (0.88, 0.20)), ((0.88, 0.20), (0.88, 0.80)),
          ((0.88, 0.80), (0.76, 1.0)), ((0.76, 1.0), (0.24, 1.0)), ((0.24, 1.0), (0.12, 0.80)),
          ((0.12, 0.80), (0.12, 0.20)), ((0.12, 0.20), (0.24, 0.0))],
    "1": [((0.28, 0.20), (0.54, 0.0)), ((0.54, 0.0), (0.54, 1.0)), ((0.24, 1.0), (0.82, 1.0))],
    "2": [((0.14, 0.20), (0.32, 0.0)), ((0.32, 0.0), (0.74, 0.0)), ((0.74, 0.0), (0.86, 0.24)),
          ((0.86, 0.24), (0.14, 1.0)), ((0.14, 1.0), (0.88, 1.0))],
    "5": [((0.84, 0.0), (0.16, 0.0)), ((0.16, 0.0), (0.16, 0.46)), ((0.16, 0.46), (0.72, 0.46)),
          ((0.72, 0.46), (0.86, 0.68)), ((0.86, 0.68), (0.72, 1.0)), ((0.72, 1.0), (0.18, 1.0))],
    "6": [((0.82, 0.08), (0.30, 0.0)), ((0.30, 0.0), (0.14, 0.34)), ((0.14, 0.34), (0.14, 0.82)),
          ((0.14, 0.82), (0.32, 1.0)), ((0.32, 1.0), (0.74, 1.0)), ((0.74, 1.0), (0.86, 0.72)),
          ((0.86, 0.72), (0.72, 0.48)), ((0.72, 0.48), (0.16, 0.48))],
    "8": [((0.26, 0.0), (0.74, 0.0)), ((0.74, 0.0), (0.86, 0.22)), ((0.86, 0.22), (0.74, 0.48)),
          ((0.74, 0.48), (0.26, 0.48)), ((0.26, 0.48), (0.14, 0.22)), ((0.14, 0.22), (0.26, 0.0)),
          ((0.26, 0.48), (0.14, 0.76)), ((0.14, 0.76), (0.26, 1.0)), ((0.26, 1.0), (0.74, 1.0)),
          ((0.74, 1.0), (0.86, 0.76)), ((0.86, 0.76), (0.74, 0.48))],
    "-": [((0.22, 0.50), (0.78, 0.50))],
    " ": [],
}


def draw_vector_text(buf, text, x0, y0, char_w, char_h, thickness, color, italic_skew=0.0, tracking=1.22, slope_dy=0.0):
    """Render razor-sharp anti-aliased vector lettering along horizontal or slanted racing angles."""
    cx = float(x0)
    cy = float(y0)
    step_x = char_w * tracking
    for ch in text.upper():
        strokes = VECTOR_FONT.get(ch, [])
        for (ax, ay), (bx, by) in strokes:
            sx0 = cx + ax * char_w + (1.0 - ay) * italic_skew * char_h
            sy0 = cy + ay * char_h
            sx1 = cx + bx * char_w + (1.0 - by) * italic_skew * char_h
            sy1 = cy + by * char_h
            draw_aa_segment(buf, sx0, sy0, sx1, sy1, thickness, color)
        cx += step_x
        cy += slope_dy


def generate_cybercity_side_wing_rgba(w=512, h=512):
    """Exact Yamaha Aerox Alpha CyberCity sweeping cyan-teal/cobalt/violet front wing with crisp vector livery!"""
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)         # 0 (rear trailing edge) -> 1 (front cheek under headlight)
    v = 1.0 - (yy / float(h)) # 0 (bottom chin) -> 1 (top brow)

    c_deep_navy = np.array([0.07, 0.15, 0.36], dtype=np.float32)
    c_cobalt = np.array([0.10, 0.36, 0.70], dtype=np.float32)
    c_cyan = np.array([0.08, 0.66, 0.86], dtype=np.float32)
    c_violet = np.array([0.36, 0.22, 0.74], dtype=np.float32)

    col = lerp_rgb(c_deep_navy, c_cobalt, np.clip(0.22 + 0.68 * u + 0.24 * v, 0, 1))
    teal_sweep = np.exp(-((v - (0.36 + 0.48 * u)) ** 2) / 0.085) * (0.45 + 0.55 * u)
    col = lerp_rgb(col, c_cyan, np.clip(teal_sweep * 1.18, 0, 1))
    violet_rear = np.clip((0.34 - u) * 2.4, 0, 1) * np.clip((v - 0.52) * 2.0, 0, 1)
    col = lerp_rgb(col, c_violet, violet_rear * 0.78)

    buf = np.ones((h, w, 4), dtype=np.float32)
    buf[:, :, :3] = col

    # Sharp upper charcoal + neon crimson racing slash (VVA stripe running along upper wing ridge!)
    draw_aa_polygon(buf, [(42, 34), (365, 118), (348, 146), (48, 66)], [0.08, 0.10, 0.13])
    draw_aa_polygon(buf, [(24, 22), (372, 110), (366, 124), (30, 38)], [0.90, 0.11, 0.15])
    # Crisp vector "YAMAHA" + "VVA"
    draw_vector_text(buf, "YAMAHA", 112, 108, 22, 26, 2.8, [0.96, 0.97, 0.99], italic_skew=0.10, tracking=1.18, slope_dy=5.5)
    draw_vector_text(buf, "VVA", 118, 52, 13, 14, 1.8, [0.88, 0.92, 0.96], italic_skew=0.22, tracking=1.15, slope_dy=3.0)

    # Lower crimson-red horizontal slash + bold angled electric-cyan "X" cyber accent near lower edge
    draw_aa_polygon(buf, [(30, 326), (255, 378), (248, 404), (24, 352)], [0.90, 0.10, 0.14])
    draw_aa_segment(buf, 42, 384, 215, 492, 11.0, [0.07, 0.74, 0.94])
    draw_aa_segment(buf, 195, 384, 58, 494, 11.0, [0.07, 0.74, 0.94])
    draw_vector_text(buf, "155", 92, 344, 13, 16, 2.0, [0.96, 0.97, 0.99], italic_skew=0.20, tracking=1.20, slope_dy=2.8)
    return buf


def generate_cybercity_upper_nose_rgba(w=512, h=512):
    """Upper front mask: broad matte midnight-indigo cheeks fading smoothly into luminous violet-purple crown + crisp red/cyan stripes."""
    yy, xx = np.mgrid[0:h, 0:w]
    u = (xx / float(w)) * 2.0 - 1.0  # -1 (right flank) .. +1 (left flank)
    v = 1.0 - (yy / float(h))        # 1 (top cowl) -> 0 (nose beak tip)

    c_indigo_dark = np.array([0.08, 0.11, 0.22], dtype=np.float32)
    c_slate_navy = np.array([0.13, 0.17, 0.30], dtype=np.float32)
    c_violet = np.array([0.46, 0.26, 0.84], dtype=np.float32)
    c_cyan = np.array([0.11, 0.56, 0.82], dtype=np.float32)

    col = lerp_rgb(c_indigo_dark, c_slate_navy, np.clip(0.35 + 0.55 * v, 0, 1))
    crown = np.exp(-((np.abs(u) - 0.32) ** 2) / 0.11) * (0.45 + 0.55 * v)
    col = lerp_rgb(col, c_violet, np.clip(crown, 0, 1))
    col = lerp_rgb(col, c_cyan, np.clip((0.32 - v) * 1.3 * np.exp(-(u * u) / 0.26), 0, 0.65))

    buf = np.ones((h, w, 4), dtype=np.float32)
    buf[:, :, :3] = col

    # Gloss-black center nose ridge keel
    center_black = np.abs(u) < (0.13 + 0.10 * v)
    buf[center_black, :3] = [0.045, 0.05, 0.065]

    # Twin razor-sharp crimson-red & electric-cyan stripes flanking center keel + thin side cheek red slash (visible in photo!)
    for sgn in (-1.0, 1.0):
        draw_aa_segment(buf, 256 + sgn * 96, 36, 256 + sgn * 44, 425, 8.0, [0.90, 0.11, 0.15])
        draw_aa_segment(buf, 256 + sgn * 118, 52, 256 + sgn * 62, 410, 3.8, [0.10, 0.74, 0.94])
        # Subtle red side accent slash on matte indigo side cheek (exact detail visible in photo!)
        draw_aa_segment(buf, 256 + sgn * 218, 178, 256 + sgn * 165, 295, 4.2, [0.88, 0.12, 0.16])
    return buf


def generate_aerox_headlight_eye_rgba(w=384, h=192):
    """
    Photorealistic flush Aerox Alpha dual-projector LED headlight optical assembly:
      - Upper razor-sharp glowing white V-DRL brow light-pipe
      - Faceted bright chrome inner reflector wing & upper chrome eyelids
      - Dark smoked inner housing recess
      - Dual crisp square-round glowing LED projector optics in lower zone
    UV: u=0 (inner nose tip) -> u=1 (outer cheek corner), v=0 (bottom) -> v=1 (top brow).
    """
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)
    v = 1.0 - (yy / float(h))

    buf = np.ones((h, w, 4), dtype=np.float32)
    # Deep smoked chrome-black internal headlight housing
    buf[:, :, :3] = [0.07, 0.08, 0.11]

    # Upper sleek faceted bright chrome reflector wing catching studio light (signature R-series look in photo!)
    chrome_wing = (v > 0.44 + 0.16 * u) & (v < 0.88) & (u > 0.06) & (u < 0.94)
    shimmer = 0.72 + 0.18 * np.sin((u * 12.0 + v * 6.0))
    buf[chrome_wing, :3] = shimmer[chrome_wing, None] * np.array([0.92, 0.95, 0.99], dtype=np.float32)

    # Recessed dark gunmetal projector bezel bay along lower half
    bay = (v > 0.10) & (v < 0.48 + 0.12 * u) & (u > 0.10) & (u < 0.88)
    buf[bay, :3] = [0.10, 0.11, 0.14]

    # Twin crisp square-rounded glowing LED projector cubes inside lower bay (exact Aerox Alpha dual-projector!)
    for pu, pv in ((0.30, 0.28), (0.60, 0.34)):
        d_box = np.maximum(np.abs(u - pu) * 1.15, np.abs(v - pv) * 1.45)
        # Silver chrome projector shroud rim
        buf[d_box < 0.16, :3] = [0.68, 0.74, 0.82]
        # Bright crystal-white glowing LED lens center
        core = np.clip((0.12 - d_box) / 0.08, 0.0, 1.0)
        buf[:, :, :3] = buf[:, :, :3] * (1.0 - core[..., None]) + np.array([0.96, 0.98, 1.0], dtype=np.float32) * core[..., None]

    # Crisp glowing pure-white LED DRL eyebrow sweeping cleanly across the upper arch!
    draw_aa_segment(buf, 18, 128, 195, 72, 6.5, [0.98, 0.99, 1.0])
    draw_aa_segment(buf, 195, 72, 362, 26, 7.5, [0.98, 0.99, 1.0])
    # Thin dark perimeter glass gasket frame
    buf[:7, :, :3] = [0.04, 0.045, 0.06]
    buf[-7:, :, :3] = [0.04, 0.045, 0.06]
    buf[:, :7, :3] = [0.04, 0.045, 0.06]
    buf[:, -7:, :3] = [0.04, 0.045, 0.06]
    return buf


def generate_cybercity_mid_aerox_rgba(w=512, h=256):
    """Sharp crimson-red tapered wedge + razor-sharp vector 'AEROX' graphic over matte black."""
    yy, xx = np.mgrid[0:h, 0:w]
    buf = np.ones((h, w, 4), dtype=np.float32)
    buf[:, :, :3] = [0.055, 0.06, 0.075]

    # Tapering vivid crimson-red sport wedge (wide at front knee pocket u=1, razor sharp toward rear u=0!)
    draw_aa_polygon(buf, [(14, 18), (506, 8), (506, 212), (34, 134)], [0.88, 0.10, 0.15])
    # Thin electric-cyan/violet cyber accent stripe along lower edge of red wedge
    draw_aa_segment(buf, 28, 146, 502, 224, 6.0, [0.16, 0.56, 0.94])
    # Bold slanted smooth vector "AEROX" racing graphic
    draw_vector_text(buf, "AEROX", 54, 48, 66, 70, 8.2, [0.09, 0.11, 0.25], italic_skew=0.40, tracking=1.18, slope_dy=7.5)
    draw_vector_text(buf, "AEROX", 48, 42, 66, 70, 6.0, [0.34, 0.52, 0.96], italic_skew=0.40, tracking=1.18, slope_dy=7.5)
    return buf


def generate_cybercity_tail_cowl_rgba(w=512, h=256):
    """Rich iridescent royal-violet-purple -> cobalt-blue tail wing + crimson top stripe + white AEROX (matching photo!)."""
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)         # 0 (rear tail tip) -> 1 (front lower corner)
    v = 1.0 - (yy / float(h)) # 0 (bottom) -> 1 (top crest)

    c_deep_violet = np.array([0.44, 0.24, 0.84], dtype=np.float32)
    c_luminous_purple = np.array([0.52, 0.34, 0.90], dtype=np.float32)
    c_cobalt_blue = np.array([0.16, 0.42, 0.86], dtype=np.float32)

    col = lerp_rgb(c_deep_violet, c_luminous_purple, np.clip(0.30 + 0.55 * v, 0, 1))
    col = lerp_rgb(col, c_cobalt_blue, np.clip((u - 0.35) * 1.45 * (1.0 - 0.55 * v), 0, 0.85))

    buf = np.ones((h, w, 4), dtype=np.float32)
    buf[:, :, :3] = col
    buf[v > 0.89, :3] = [0.90, 0.11, 0.16]
    draw_vector_text(buf, "AEROX", 84, 82, 46, 40, 4.8, [0.96, 0.98, 1.0], italic_skew=0.32, tracking=1.22, slope_dy=0.0)
    return buf


def generate_cybercity_fender_rgba(w=256, h=256):
    """Front fender chameleon gradient: violet-purple crown sweeping into electric cyan-teal lower flanks + ABS mark."""
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)
    v = yy / float(h)

    c_violet = np.array([0.44, 0.25, 0.82], dtype=np.float32)
    c_blue = np.array([0.14, 0.36, 0.78], dtype=np.float32)
    c_cyan = np.array([0.10, 0.70, 0.88], dtype=np.float32)

    side_dist = np.abs(u - 0.5) * 2.0
    col = lerp_rgb(c_violet, c_blue, np.clip(side_dist * 0.9 + (1.0 - v) * 0.25, 0, 1))
    col = lerp_rgb(col, c_cyan, np.clip((side_dist - 0.42) * 1.9, 0, 1))

    buf = np.ones((h, w, 4), dtype=np.float32)
    buf[:, :, :3] = col
    return buf


def generate_tft_cockpit_rgba(w=512, h=256):
    buf = np.zeros((h, w, 4), dtype=np.float32)
    buf[:, :] = [0.025, 0.035, 0.06, 1.0]
    for bi in range(22):
        x0 = 36 + bi * 20
        frac = bi / 21.0
        col = [0.10, 0.78, 0.96, 1.0] if frac < 0.65 else ([0.95, 0.65, 0.10, 1.0] if frac < 0.82 else [0.95, 0.16, 0.18, 1.0])
        buf[26:46, x0 : x0 + 14] = col
    buf[58:61, 32:480] = [0.16, 0.56, 0.88, 1.0]
    buf[212:215, 32:480] = [0.16, 0.56, 0.88, 1.0]
    draw_vector_text(buf, "0", 220, 74, 58, 92, 8.5, [0.96, 0.98, 1.0], italic_skew=0.18)
    draw_vector_text(buf, "KMH", 306, 134, 18, 24, 2.5, [0.42, 0.84, 0.98], tracking=1.18)
    draw_vector_text(buf, "CYBER", 44, 92, 16, 20, 2.2, [0.94, 0.20, 0.28], tracking=1.16)
    draw_vector_text(buf, "VVA", 44, 134, 18, 22, 2.5, [0.12, 0.84, 0.98], italic_skew=0.22, tracking=1.18)
    for fi in range(6):
        fy = 176 - fi * 16
        buf[fy : fy + 10, 424:468] = [0.18, 0.86, 0.45, 1.0] if fi > 0 else [0.94, 0.22, 0.18, 1.0]
    return buf


def generate_sport_tire_maps(w=512, h=256):
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)
    v = yy / float(h)
    dv = np.abs(v - 0.5)
    tread_mask = (v > 0.18) & (v < 0.82)

    height = np.ones((h, w), dtype=np.float32) * 0.76
    phase_l = (u * 16.0 + dv * 3.1) % 1.0
    phase_r = (u * 16.0 + 0.5 + dv * 3.1) % 1.0
    groove_l = (v < 0.5) & (phase_l < 0.11) & (dv > 0.02) & (dv < 0.28)
    groove_r = (v >= 0.5) & (phase_r < 0.11) & (dv > 0.02) & (dv < 0.28)
    grooves = tread_mask & (groove_l | groove_r)
    height[grooves] = 0.16

    albedo = np.zeros((h, w, 4), dtype=np.float32)
    lum = np.where(grooves, 0.026, np.where(tread_mask, 0.058, 0.048))
    albedo[:, :, 0] = lum
    albedo[:, :, 1] = lum * 1.01
    albedo[:, :, 2] = lum * 1.04
    albedo[:, :, 3] = 1.0

    bump = np.ones((h, w, 4), dtype=np.float32)
    bump[:, :, :3] = height[:, :, None]
    return albedo, bump


def generate_brake_disc_rgba(size=256):
    """Opaque metallic rotor surface texture (zero alpha-bounce Cycles slowdown!) with dark cooling holes & ABS tone ring."""
    yy, xx = np.mgrid[0:size, 0:size]
    c = size / 2.0
    dx = (xx - c) / c
    dy = (yy - c) / c
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)

    buf = np.ones((size, size, 4), dtype=np.float32)
    brushed = 0.72 + 0.07 * np.sin(r * 130.0)
    buf[:, :, :3] = brushed[:, :, None]

    # Inner dark anodized rotor carrier & silver slotted ABS tone ring
    in_carrier = r < 0.56
    buf[in_carrier, :3] = [0.10, 0.11, 0.14]
    abs_ring = (r >= 0.36) & (r <= 0.45) & (np.sin(ang * 24.0) > 0.15)
    buf[abs_ring, :3] = [0.74, 0.76, 0.80]
    # Center hub cap cutout dark
    buf[r < 0.26, :3] = [0.14, 0.15, 0.18]

    for k in range(12):
        a0 = (2.0 * math.pi * k) / 12.0
        for ri, r_h in enumerate((0.67, 0.78, 0.89)):
            ah = a0 + ri * 0.085
            hx = math.cos(ah) * r_h
            hy = math.sin(ah) * r_h
            hole = ((dx - hx) ** 2 + (dy - hy) ** 2) < (0.032 ** 2)
            buf[hole, :3] = [0.04, 0.045, 0.05]
    return buf


def generate_license_plate_rgba(text="SAGA HIKARI", w=512, h=208):
    buf = np.zeros((h, w, 4), dtype=np.float32)
    buf[:, :] = [0.045, 0.048, 0.055, 1.0]
    m, t = 10, 5
    buf[m : m + t, m : w - m] = [0.92, 0.94, 0.96, 1.0]
    buf[h - m - t : h - m, m : w - m] = [0.92, 0.94, 0.96, 1.0]
    buf[m : h - m, m : m + t] = [0.92, 0.94, 0.96, 1.0]
    buf[m : h - m, w - m - t : w - m] = [0.92, 0.94, 0.96, 1.0]
    buf[144:148, m + 10 : w - m - 10] = [0.76, 0.78, 0.82, 1.0]
    draw_vector_text(buf, text, 42, 46, 32, 64, 5.2, [0.96, 0.97, 0.99], tracking=1.22)
    draw_vector_text(buf, "08-26  AEROX", 128, 162, 16, 24, 2.4, [0.85, 0.88, 0.92], tracking=1.30)
    return buf


# =============================================================================
# MATERIAL LIBRARY (Yamaha Aerox Alpha CyberCity)
# =============================================================================
def build_materials():
    tire_alb, tire_bump = generate_sport_tire_maps()
    return {
        "cyber_wing": make_image_mat(
            "Aerox_CyberWing", generate_cybercity_side_wing_rgba(), roughness=0.17, metallic=0.45, coat_weight=1.0
        ),
        "cyber_nose": make_image_mat(
            "Aerox_CyberNose", generate_cybercity_upper_nose_rgba(), roughness=0.22, metallic=0.40, coat_weight=0.88
        ),
        "cyber_mid_aerox": make_image_mat(
            "Aerox_CyberMidGraphic", generate_cybercity_mid_aerox_rgba(), roughness=0.22, metallic=0.22, coat_weight=0.78
        ),
        "cyber_tail": make_image_mat(
            "Aerox_CyberTailCowl", generate_cybercity_tail_cowl_rgba(), roughness=0.16, metallic=0.48, coat_weight=1.0
        ),
        "cyber_fender": make_image_mat(
            "Aerox_CyberFender", generate_cybercity_fender_rgba(), roughness=0.16, metallic=0.48, coat_weight=1.0
        ),
        "cyber_red": make_pbr_mat(
            "Aerox_RacingRed", 0xE41E24, roughness=0.18, metallic=0.18, coat_weight=0.92, coat_roughness=0.06
        ),
        "rim_red": make_pbr_mat(
            "Aerox_RimRedOrange", 0xE82220, roughness=0.16, metallic=0.34, coat_weight=0.95, coat_roughness=0.05
        ),
        "matte_black": make_pbr_mat(
            "Aerox_MatteBlack", 0x15171C, roughness=0.52, metallic=0.06, specular_ior=0.42
        ),
        "satin_black": make_pbr_mat(
            "Aerox_SatinBlack", 0x181B21, roughness=0.32, metallic=0.12, coat_weight=0.22, coat_roughness=0.22
        ),
        "gloss_black": make_pbr_mat(
            "Aerox_GlossBlack", 0x0C0E12, roughness=0.10, metallic=0.10, coat_weight=1.0, coat_roughness=0.03
        ),
        # Dark glossy smoked windscreen (opaque dark smoked clearcoat -> zero Cycles alpha slowdown & sharp sport reflection!)
        "smoked_visor": make_pbr_mat(
            "Aerox_SmokedVisor", 0x101319, roughness=0.05, metallic=0.18, coat_weight=1.0, coat_roughness=0.02
        ),
        "seat_black": make_pbr_mat(
            "Aerox_SportSeat", 0x181A20, roughness=0.54, metallic=0.02, coat_weight=0.12, coat_roughness=0.36
        ),
        "seat_stitch": make_pbr_mat("Aerox_SeatStitchSilver", 0x8F96A3, roughness=0.55, metallic=0.10),
        "tire_rubber": make_image_mat(
            "Aerox_SportTire", tire_alb, roughness=0.78, metallic=0.0, coat_weight=0.0,
            bump_array=tire_bump, bump_strength=0.45
        ),
        "rubber_black": make_pbr_mat("Aerox_Rubber", 0x121417, roughness=0.82, metallic=0.0, specular_ior=0.28),
        "chrome": make_pbr_mat("Aerox_Chrome", 0xECEFF4, roughness=0.06, metallic=0.98),
        "alloy_silver": make_pbr_mat("Aerox_AlloySilver", 0xC8CED8, roughness=0.22, metallic=0.90),
        "gold_subtank": make_pbr_mat("Aerox_GoldSubTank", 0xD6A428, roughness=0.18, metallic=0.95, coat_weight=0.35),
        "dark_steel": make_pbr_mat("Aerox_DarkSteel", 0x252931, roughness=0.42, metallic=0.78),
        "brake_disc": make_image_mat(
            "Aerox_BrakeDisc", generate_brake_disc_rgba(), roughness=0.22, metallic=0.92, coat_weight=0.15
        ),
        "led_drl_white": make_pbr_mat(
            "Aerox_LedDrlWhite", 0xF5FBFF, roughness=0.08, metallic=0.05,
            coat_weight=1.0, emission_hex=0xE6F4FF, emission_strength=2.6
        ),
        "led_projector": make_pbr_mat(
            "Aerox_LedProjector", 0xDCEAF6, roughness=0.05, metallic=0.45,
            coat_weight=1.0, emission_hex=0xCFE8FF, emission_strength=1.4
        ),
        "headlight_chrome": make_pbr_mat("Aerox_HeadlightChrome", 0xDCE4EE, roughness=0.08, metallic=0.96, coat_weight=0.8),
        "headlight_eye": make_image_mat(
            "Aerox_HeadlightOpticalEye",
            generate_aerox_headlight_eye_rgba(),
            roughness=0.05,
            metallic=0.35,
            coat_weight=1.0,
            coat_roughness=0.02,
            emission_strength=0.38,
        ),
        "tail_led_red": make_pbr_mat(
            "Aerox_TailLedRed", 0xD81420, roughness=0.12, metallic=0.05,
            coat_weight=1.0, emission_hex=0xFF1A28, emission_strength=1.6
        ),
        "amber_led": make_pbr_mat(
            "Aerox_AmberLed", 0xEE7800, roughness=0.14, metallic=0.05,
            coat_weight=1.0, emission_hex=0xFF8800, emission_strength=0.4
        ),
        "mirror_glass": make_pbr_mat("Aerox_MirrorGlass", 0xDCE5EE, roughness=0.02, metallic=1.0),
        "tft_screen": make_image_mat(
            "Aerox_TftScreen", generate_tft_cockpit_rgba(), roughness=0.10, metallic=0.05, coat_weight=0.95, emission_strength=0.55
        ),
        "license_plate": make_image_mat(
            "Aerox_LicensePlate_SagaHikari", generate_license_plate_rgba("SAGA HIKARI"),
            roughness=0.26, metallic=0.22, coat_weight=0.55
        ),
    }


# =============================================================================
# CRISP SUPERSPORT GEOMETRY BUILDERS (Bevel-Creased Fairings + Smooth Lofts)
# =============================================================================
def link_mesh_obj(name, bm, mat, parent=None, smooth=True, subsurf=0, solidify=0.0, bevel=0.0, bevel_segs=2):
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent

    if solidify != 0.0:
        s = obj.modifiers.new("Solidify", "SOLIDIFY")
        s.thickness = abs(solidify)
        s.offset = -1.0 if solidify < 0 else 1.0
        s.use_even_offset = True

    if bevel > 0.0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width = bevel
        bv.segments = bevel_segs
        bv.limit_method = "ANGLE"
        bv.angle_limit = math.radians(28)

    if subsurf > 0:
        ss = obj.modifiers.new("Subsurf", "SUBSURF")
        ss.levels = subsurf
        ss.render_levels = subsurf
        ss.boundary_smooth = "PRESERVE_CORNERS"

    return obj


def build_uv_loft_obj(
    name,
    rings,
    mat,
    parent=None,
    closed_u=False,
    cap_start=False,
    cap_end=False,
    subsurf=1,
    solidify=0.0,
    bevel=0.0,
    flip_u=False,
    flip_v=False,
):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    bm.verts.ensure_lookup_table()

    n_rings = len(v_rings)
    n_pts = len(v_rings[0])
    seg_count = n_pts if closed_u else n_pts - 1

    for r in range(n_rings - 1):
        r0 = v_rings[r]
        r1 = v_rings[r + 1]
        v0 = r / float(max(1, n_rings - 1))
        v1 = (r + 1) / float(max(1, n_rings - 1))
        if flip_v:
            v0, v1 = 1.0 - v0, 1.0 - v1
        for i in range(seg_count):
            j = (i + 1) % n_pts
            u0 = i / float(max(1, seg_count))
            u1 = (i + 1) / float(max(1, seg_count))
            if flip_u:
                u0, u1 = 1.0 - u0, 1.0 - u1
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                    loop[uv_layer].uv = uv
            except ValueError:
                pass

    if cap_start and n_pts >= 3:
        center = sum((v.co for v in v_rings[0]), Vector()) / n_pts
        cv = bm.verts.new(center)
        for i in range(n_pts):
            j = (i + 1) % n_pts
            try:
                f = bm.faces.new((v_rings[0][j], v_rings[0][i], cv))
                for loop in f.loops:
                    loop[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass

    if cap_end and n_pts >= 3:
        center = sum((v.co for v in v_rings[-1]), Vector()) / n_pts
        cv = bm.verts.new(center)
        for i in range(n_pts):
            j = (i + 1) % n_pts
            try:
                f = bm.faces.new((v_rings[-1][i], v_rings[-1][j], cv))
                for loop in f.loops:
                    loop[uv_layer].uv = (0.5, 1.0)
            except ValueError:
                pass

    return link_mesh_obj(name, bm, mat, parent=parent, smooth=True, subsurf=subsurf, solidify=solidify, bevel=bevel)


def build_tube_along_points(
    name, points, radius, mat, parent=None, segments=10, closed=False, cap_ends=True, rx_scale=1.0, ry_scale=1.0, radii=None
):
    pts = [Vector(p) for p in points]
    n = len(pts)
    if n < 2:
        return None
    tangents = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized() if t.length > 1e-6 else Vector((0, 0, 1)))

    ref = Vector((0, 0, 1)) if abs(tangents[0].z) < 0.9 else Vector((1, 0, 0))
    normal = tangents[0].cross(ref).normalized()
    binormal = tangents[0].cross(normal).normalized()

    rings = []
    for i in range(n):
        t = tangents[i]
        if i > 0:
            axis = tangents[i - 1].cross(t)
            if axis.length > 1e-6:
                angle = tangents[i - 1].angle(t)
                rot = Matrix.Rotation(angle, 3, axis.normalized())
                normal = (rot @ normal).normalized()
                binormal = t.cross(normal).normalized()
        rad = radii[i] if radii is not None else radius
        ring = []
        for s in range(segments):
            th = (2.0 * math.pi * s) / segments
            ring.append(pts[i] + normal * (math.cos(th) * rad * rx_scale) + binormal * (math.sin(th) * rad * ry_scale))
        rings.append(ring)

    bm = bmesh.new()
    v_rings = [[bm.verts.new(p) for p in r] for r in rings]
    ring_steps = n if closed else n - 1
    for i in range(ring_steps):
        r0 = v_rings[i]
        r1 = v_rings[(i + 1) % n]
        for s in range(segments):
            s2 = (s + 1) % segments
            try:
                bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            except ValueError:
                pass

    if cap_ends and not closed:
        c0 = bm.verts.new(pts[0])
        c1 = bm.verts.new(pts[-1])
        for s in range(segments):
            s2 = (s + 1) % segments
            try:
                bm.faces.new((v_rings[0][s2], v_rings[0][s], c0))
                bm.faces.new((v_rings[-1][s], v_rings[-1][s2], c1))
            except ValueError:
                pass

    return link_mesh_obj(name, bm, mat, parent=parent, smooth=True, subsurf=0)


def build_revolved_mesh(name, profile_rz, axis="X", segments=36, mat=None, parent=None, center=(0, 0, 0), with_uv=False):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap") if with_uv else None
    cx, cy, cz = center
    rings = []
    for s in range(segments):
        ang = (2.0 * math.pi * s) / segments
        ca, sa = math.cos(ang), math.sin(ang)
        ring = []
        for r, ax in profile_rz:
            if axis == "X":
                p = Vector((cx + ax, cy + r * ca, cz + r * sa))
            elif axis == "Y":
                p = Vector((cx + r * ca, cy + ax, cz + r * sa))
            else:
                p = Vector((cx + r * ca, cy + r * sa, cz + ax))
            ring.append(bm.verts.new(p))
        rings.append(ring)

    n_p = len(profile_rz)
    for s in range(segments):
        r0 = rings[s]
        r1 = rings[(s + 1) % segments]
        u0 = s / float(segments)
        u1 = (s + 1) / float(segments)
        for i in range(n_p - 1):
            v0 = i / float(n_p - 1)
            v1 = (i + 1) / float(n_p - 1)
            try:
                f = bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
                if uv_layer is not None:
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u0, v1)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u1, v0)
            except ValueError:
                pass

    return link_mesh_obj(name, bm, mat, parent=parent, smooth=True, subsurf=0)


def build_rounded_box_obj(name, size, center, mat, parent=None, rot=(0, 0, 0), bevel=0.008, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            offset_type="OFFSET",
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    obj = link_mesh_obj(name, bm, mat, parent=parent, smooth=True, subsurf=0)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rot, "XYZ")
    return obj


def build_uv_quad(name, width, height, center, rot_euler, mat, parent=None):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw, hh = width / 2.0, height / 2.0
    v0 = bm.verts.new((-hw, 0.0, -hh))
    v1 = bm.verts.new((hw, 0.0, -hh))
    v2 = bm.verts.new((hw, 0.0, hh))
    v3 = bm.verts.new((-hw, 0.0, hh))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    obj = link_mesh_obj(name, bm, mat, parent=parent, smooth=False)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rot_euler, "XYZ")
    return obj


def build_uv_disc_plate(name, radius, x_offset, mat, parent):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs = 32
    center_v = bm.verts.new((x_offset, 0.0, 0.0))
    ring_v = []
    for s in range(segs):
        a = (2.0 * math.pi * s) / segs
        ring_v.append(bm.verts.new((x_offset, math.cos(a) * radius, math.sin(a) * radius)))
    for s in range(segs):
        s2 = (s + 1) % segs
        a0 = (2.0 * math.pi * s) / segs
        a1 = (2.0 * math.pi * s2) / segs
        f1 = bm.faces.new((center_v, ring_v[s], ring_v[s2]))
        f1.loops[0][uv_layer].uv = (0.5, 0.5)
        f1.loops[1][uv_layer].uv = (0.5 + 0.5 * math.cos(a0), 0.5 + 0.5 * math.sin(a0))
        f1.loops[2][uv_layer].uv = (0.5 + 0.5 * math.cos(a1), 0.5 + 0.5 * math.sin(a1))
    return link_mesh_obj(name, bm, mat, parent=parent, smooth=False, solidify=0.0045)


# =============================================================================
# 1. 14-INCH SPORT WHEELS + VIVID VERMILION-RED 6-SPOKE RIMS + PERFORATED DISC BRAKES
# =============================================================================
def build_aerox_wheel(name_prefix, center, outer_r, rim_r, half_w, mats, parent, disc_r=0.118, disc_side=-1.0):
    cx, cy, cz = center
    wheel_root = bpy.data.objects.new(f"{name_prefix}_Root", None)
    wheel_root.location = Vector((cx, cy, cz))
    wheel_root.parent = parent
    bpy.context.collection.objects.link(wheel_root)

    tire_profile = []
    n_arc = 18
    for i in range(n_arc + 1):
        t = i / float(n_arc)
        ang = -math.pi * 0.62 + t * (math.pi * 1.24)
        ax = math.sin(ang) * half_w
        crown = math.cos(ang)
        if crown >= 0.0:
            rad = rim_r + (outer_r - rim_r) * (0.36 + 0.64 * (crown ** 0.78))
        else:
            rad = rim_r + (outer_r - rim_r) * 0.36 * (1.0 + crown)
        tire_profile.append((rad, ax))
    build_revolved_mesh(
        f"{name_prefix}_Tire", tire_profile, axis="X", segments=38, mat=mats["tire_rubber"], parent=wheel_root, with_uv=True
    )

    lip_w = half_w * 0.80
    rim_profile = [
        (rim_r + 0.002, -lip_w),
        (rim_r + 0.002, -lip_w * 0.78),
        (rim_r - 0.015, -lip_w * 0.70),
        (rim_r - 0.022, 0.0),
        (rim_r - 0.015, lip_w * 0.70),
        (rim_r + 0.002, lip_w * 0.78),
        (rim_r + 0.002, lip_w),
        (rim_r - 0.018, lip_w),
        (rim_r - 0.028, lip_w * 0.52),
        (rim_r - 0.028, -lip_w * 0.52),
        (rim_r - 0.018, -lip_w),
        (rim_r + 0.002, -lip_w),
    ]
    build_revolved_mesh(f"{name_prefix}_RedRim", rim_profile, axis="X", segments=36, mat=mats["rim_red"], parent=wheel_root)

    hub_profile = [
        (0.016, -lip_w * 0.82),
        (0.044, -lip_w * 0.78),
        (0.050, -lip_w * 0.45),
        (0.050, lip_w * 0.45),
        (0.044, lip_w * 0.78),
        (0.016, lip_w * 0.82),
    ]
    build_revolved_mesh(f"{name_prefix}_RedHub", hub_profile, axis="X", segments=24, mat=mats["rim_red"], parent=wheel_root)

    # 6 slender sporty slightly-swept vermilion-red cast alloy spokes
    bm_spokes = bmesh.new()
    for i in range(6):
        ang = (2.0 * math.pi * i) / 6.0
        sp_len = (rim_r - 0.020) - 0.036
        sp_mid = 0.036 + sp_len * 0.5
        mat_rot = Matrix.Rotation(ang, 4, "X")
        mat_pos = Matrix.Translation(Vector((0.0, 0.0, sp_mid)))
        mat_sweep = Matrix.Rotation(math.radians(9.0), 4, "X")
        res = bmesh.ops.create_cube(bm_spokes, size=1.0)
        bmesh.ops.scale(bm_spokes, vec=Vector((0.022, 0.017, sp_len)), verts=res["verts"])
        bmesh.ops.bevel(bm_spokes, geom=res["verts"], offset=0.004, segments=1, affect="EDGES", clamp_overlap=True)
        bmesh.ops.transform(bm_spokes, matrix=mat_rot @ mat_pos @ mat_sweep, verts=res["verts"])
    link_mesh_obj(f"{name_prefix}_Spokes", bm_spokes, mats["rim_red"], parent=wheel_root, smooth=True)

    build_revolved_mesh(
        f"{name_prefix}_AxlePin",
        [(0.002, -lip_w - 0.022), (0.014, -lip_w - 0.022), (0.014, lip_w + 0.022), (0.002, lip_w + 0.022)],
        axis="X",
        segments=14,
        mat=mats["alloy_silver"],
        parent=wheel_root,
    )
    disc_x = disc_side * (lip_w * 0.76)
    build_uv_disc_plate(f"{name_prefix}_BrakeDisc", disc_r, disc_x, mats["brake_disc"], parent=wheel_root)

    return wheel_root


# =============================================================================
# 2. FRONT TELESCOPIC FORK (30mm), BRAKE CALIPER & RAZOR-SHARP FRONT FENDER
# =============================================================================
def build_front_fork_and_fender(mats, parent):
    wy, wz = -0.665, 0.266

    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        fx = side * 0.086
        build_tube_along_points(
            f"FrontFork_ChromeTube_{sname}",
            [(fx, -0.425, 0.745), (fx, -0.535, 0.530)],
            radius=0.0155,
            mat=mats["chrome"],
            parent=parent,
            segments=12,
        )
        build_tube_along_points(
            f"FrontFork_Slider_{sname}",
            [(fx, -0.525, 0.550), (fx, -0.605, 0.390), (fx, wy, wz)],
            radius=0.023,
            mat=mats["satin_black"],
            parent=parent,
            segments=12,
            radii=[0.023, 0.022, 0.019],
        )
        bm_b = bmesh.new()
        bmesh.ops.create_uvsphere(bm_b, u_segments=8, v_segments=6, radius=0.0065)
        bo = link_mesh_obj(f"FrontFork_Bolt_{sname}", bm_b, mats["alloy_silver"], parent=parent)
        bo.location = Vector((fx + side * 0.016, wy + 0.010, wz + 0.044))

    build_rounded_box_obj(
        "FrontFork_TripleClamp",
        size=(0.200, 0.055, 0.036),
        center=(0.0, -0.455, 0.690),
        rot=(math.radians(-26), 0, 0),
        mat=mats["dark_steel"],
        parent=parent,
        bevel=0.006,
    )
    build_rounded_box_obj(
        "FrontBrake_Caliper",
        size=(0.044, 0.072, 0.095),
        center=(-0.056, wy + 0.095, wz + 0.045),
        rot=(math.radians(-22), 0, 0),
        mat=mats["dark_steel"],
        parent=parent,
        bevel=0.010,
        segments=2,
    )

    # Low-slung razor-pointed iridescent CyberCity front fender hugging 110/80-14 wheel!
    fender_rings = []
    n_arc = 13
    n_cross = 10
    for i in range(n_arc + 1):
        t = i / float(n_arc)
        theta = math.radians(20.0 + t * 114.0)
        r_crown = 0.288 + 0.022 * math.exp(-((t - 0.08) ** 2) / 0.025) - 0.010 * t
        half_w = 0.044 + 0.048 * math.sin(t * math.pi * 0.90)
        skirt = 0.038 + 0.040 * math.sin(t * math.pi * 0.85)
        dir_y = -math.cos(theta)
        dir_z = math.sin(theta)
        ring = []
        for j in range(n_cross + 1):
            u = -1.0 + 2.0 * (j / float(n_cross))
            r_local = r_crown - skirt * (abs(u) ** 1.45)
            ring.append(Vector((u * half_w, wy + dir_y * r_local, wz + dir_z * r_local)))
        fender_rings.append(ring)

    build_uv_loft_obj("FrontFender_CyberCity", fender_rings, mats["cyber_fender"], parent=parent, subsurf=2, solidify=-0.005)

    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_rounded_box_obj(
            f"FrontFender_ForkGuard_{sname}",
            size=(0.015, 0.086, 0.145),
            center=(side * 0.084, wy + 0.088, wz + 0.162),
            rot=(math.radians(-26), 0, 0),
            mat=mats["matte_black"],
            parent=parent,
            bevel=0.004,
        )


# =============================================================================
# 3. UNIFIED R-SERIES FRONT COWL, RECESSED DUAL-PROJECTOR HEADLIGHTS & SEALED SIDE WINGS
# =============================================================================
def build_front_fairing_and_headlights(mats, parent):
    # --- 3A. COMPACT INNER FRONT SUBFRAME CORE (strictly recessed INSIDE outer fairings — ZERO bleed-through!) ---
    core_stations = [
        (-0.480, -0.335, 0.835, 0.120, 0.132),
        (-0.595, -0.315, 0.725, 0.140, 0.162),
        (-0.675, -0.305, 0.618, 0.135, 0.168),
        (-0.560, -0.295, 0.505, 0.115, 0.158),
        (-0.435, -0.285, 0.365, 0.100, 0.145),
        (-0.370, -0.265, 0.215, 0.088, 0.128),
    ]
    core_rings = []
    for yf, yb, z, hwf, hwb in core_stations:
        ym = (yf + yb) * 0.5
        hwm = max(hwf, hwb)
        core_rings.append([
            Vector((0.0, yf, z)),
            Vector((hwf, yf + 0.035, z)),
            Vector((hwm, ym, z)),
            Vector((hwb, yb, z)),
            Vector((0.0, yb - 0.015, z)),
            Vector((-hwb, yb, z)),
            Vector((-hwm, ym, z)),
            Vector((-hwf, yf + 0.035, z)),
        ])
    build_uv_loft_obj(
        "FrontCore_InnerShell", core_rings, mats["matte_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1
    )

    # --- 3B. BROAD ATHLETIC UPPER FRONT NOSE HOOD (100% clean unobstructed midnight-indigo -> violet wrap!) ---
    # Wraps broadly back along both upper cheeks (hw=0.225, y_back=-0.305) seamlessly meeting the cyan side wings!
    nose_stations = [
        (-0.445, 0.905, 0.185, -0.075, 0.130),  # Top deck wrapping back behind steering neck!
        (-0.525, 0.858, 0.218, -0.105, 0.185),  # Broad muscular midnight-indigo side cheeks!
        (-0.605, 0.798, 0.224, -0.122, 0.195),  # Sweeping down cleanly onto upper LED headlight brow
        (-0.680, 0.728, 0.178, -0.120, 0.115),  # Sharp R-series central V-nose between both eyes
        (-0.730, 0.635, 0.056, -0.088, 0.035),  # Pointed central lower nose beak
    ]
    nose_rings = []
    n_u = 14
    for yc, zc, hw, keel_dy, back_dy in nose_stations:
        ring = []
        for i in range(n_u + 1):
            u = -1.0 + 2.0 * (i / float(n_u))
            x = u * hw
            y = yc + keel_dy * (1.0 - abs(u)) + back_dy * (abs(u) ** 1.65)
            z = zc - 0.030 * (abs(u) ** 1.35)
            ring.append(Vector((x, y, z)))
        nose_rings.append(ring)

    build_uv_loft_obj(
        "FrontMask_UpperCyberNose", nose_rings, mats["cyber_nose"], parent=parent, subsurf=2, solidify=0.008, flip_v=True
    )

    # --- 3C. FLUSH SCULPTED WRAP-AROUND DUAL-PROJECTOR LED HEADLIGHT EYES (ZERO FLOATING STICKS!) ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        # Smoothly curved flush optical eye fairing tucked seamlessly between upper nose & cyan cheek wing!
        eye_rows = [
            # bottom edge -> mid -> top DRL brow; cols: inner nose (u=0) -> outer cheek corner (u=1)
            [
                Vector((side * 0.032, -0.755, 0.625)),
                Vector((side * 0.095, -0.735, 0.634)),
                Vector((side * 0.155, -0.692, 0.652)),
                Vector((side * 0.198, -0.618, 0.682)),
            ],
            [
                Vector((side * 0.030, -0.766, 0.662)),
                Vector((side * 0.098, -0.742, 0.678)),
                Vector((side * 0.162, -0.694, 0.702)),
                Vector((side * 0.205, -0.615, 0.728)),
            ],
            [
                Vector((side * 0.032, -0.758, 0.688)),
                Vector((side * 0.096, -0.732, 0.715)),
                Vector((side * 0.158, -0.682, 0.748)),
                Vector((side * 0.202, -0.602, 0.772)),
            ],
        ]
        build_uv_loft_obj(
            f"Headlight_FlushEye_{sname}",
            eye_rows,
            mats["headlight_eye"],
            parent=parent,
            subsurf=1,
            solidify=-0.012 if side > 0 else 0.012,
            flip_u=(side < 0),
        )

    # --- 3D. RAZOR-ANGLED SWEEPING CYAN-BLUE SIDE WING FAIRINGS ("SAYAP SAMPING" — EXACT PHOTO SILHOUETTE!) ---
    # Trailing edge slants dynamically FORWARD as it drops down (top rear -0.25 -> bottom chin -0.43),
    # upper cheek sweeps seamlessly right up under the LED headlight (-0.70, Z=0.63) with ZERO scoop gap!
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        wing_rows = [
            # (z_rear, z_front, y_rear, y_front, x_rear, x_mid, x_front)
            (0.205, 0.235, -0.355, -0.465, 0.145, 0.168, 0.135),  # Lower chin edge sweeping cleanly into belly keel
            (0.345, 0.410, -0.310, -0.525, 0.178, 0.218, 0.168),  # Forward-slanted trailing edge (cyan-X & red 155!)
            (0.500, 0.545, -0.275, -0.620, 0.212, 0.258, 0.188),  # Broad sweeping metallic cyan cheek
            (0.642, 0.625, -0.268, -0.710, 0.230, 0.268, 0.165),  # Bold YAMAHA cheek right beneath LED headlight!
            (0.735, 0.652, -0.295, -0.685, 0.212, 0.238, 0.138),  # Sharp upper VVA red-slash brow sealing flush to nose!
        ]
        rings = []
        n_cols = 8
        for zr, zf, yr, yf, xr, xm, xf in wing_rows:
            ring = []
            for c in range(n_cols + 1):
                u = c / float(n_cols)
                y = yr + (yf - yr) * (u ** 0.94)
                z = zr + (zf - zr) * (u ** 0.86)
                bulge = math.sin(u * math.pi)
                x_abs = xr * (1.0 - u) + xf * u + (xm - (xr + xf) * 0.5) * bulge
                ring.append(Vector((side * x_abs, y, z)))
            rings.append(ring)

        build_uv_loft_obj(
            f"FrontWing_CyberCity_{sname}",
            rings,
            mats["cyber_wing"],
            parent=parent,
            subsurf=1,
            solidify=-0.012 if side > 0 else 0.012,
            bevel=0.004,
            flip_u=(side > 0),
        )

        # Solid matte-black top shoulder bridge & rear return lip sealing wing 100% flush into front body (ZERO open gap!)
        top_bridge = [
            rings[-1],
            [Vector((side * (abs(p.x) - 0.062), p.y + 0.012, p.z + 0.010)) for p in rings[-1]],
        ]
        if side < 0:
            top_bridge = [list(reversed(r)) for r in top_bridge]
        build_uv_loft_obj(f"FrontWing_TopBridge_{sname}", top_bridge, mats["matte_black"], parent=parent, subsurf=1)

        rear_lip = [
            [rings[r_idx][0], Vector((side * (abs(rings[r_idx][0].x) - 0.055), rings[r_idx][0].y + 0.012, rings[r_idx][0].z))]
            for r_idx in range(len(rings))
        ]
        if side < 0:
            rear_lip = [list(reversed(r)) for r in rear_lip]
        build_uv_loft_obj(f"FrontWing_InnerReturn_{sname}", rear_lip, mats["matte_black"], parent=parent, subsurf=1)


# =============================================================================
# 4. LOW-SLUNG CONNECTED COCKPIT, SMOKED WINDSCREEN, TFT & WING MIRRORS (ZERO GAP!)
# =============================================================================
def build_cockpit_and_mirrors(mats, parent):
    # Solid steering neck cowl bridging upper front mask (Z=0.87) seamlessly up into handlebar shroud (Z=0.95)!
    build_revolved_mesh(
        "Cockpit_SteeringNeck",
        [(0.068, 0.855), (0.088, 0.895), (0.098, 0.935), (0.072, 0.960)],
        axis="Z",
        segments=20,
        mat=mats["matte_black"],
        parent=parent,
        center=(0.0, -0.395, 0.0),
    )

    # Low-slung aerodynamic handlebar shroud tucked tightly onto steering neck (matches photo!)
    hc_stations = [
        (-0.510, 0.912, 0.978, 0.088),
        (-0.455, 0.908, 1.015, 0.145),
        (-0.382, 0.915, 1.018, 0.160),
        (-0.315, 0.932, 0.998, 0.125),
        (-0.285, 0.948, 0.978, 0.072),
    ]
    hc_rings = []
    for y, zb, zt, hw in hc_stations:
        zm = (zb + zt) * 0.5
        hc_rings.append([
            Vector((0.0, y, zb)),
            Vector((hw * 0.74, y, zb + 0.008)),
            Vector((hw, y, zm)),
            Vector((hw * 0.78, y, zt - 0.008)),
            Vector((0.0, y, zt)),
            Vector((-hw * 0.78, y, zt - 0.008)),
            Vector((-hw, y, zm)),
            Vector((-hw * 0.74, y, zb + 0.008)),
        ])
    build_uv_loft_obj(
        "Cockpit_Shroud", hc_rings, mats["satin_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1
    )

    # Sleek, narrow, pointed double-bubble smoked sporty windscreen visor matching Aerox Alpha photo!
    visor_stations = [
        (-0.548, 0.922, 0.024, 0.006),  # Sharp pointed V-base meeting cockpit nose
        (-0.498, 0.985, 0.068, 0.022),  # Sleek narrow waist
        (-0.436, 1.055, 0.064, 0.024),  # Sculpted upper taper
        (-0.388, 1.095, 0.042, 0.016),  # Narrow rounded supersport peak
    ]
    v_rings = []
    for yc, zc, hw, arch in visor_stations:
        ring = []
        for i in range(9):
            u = -1.0 + 2.0 * (i / 8.0)
            ring.append(Vector((u * hw, yc + 0.022 * (u * u), zc + arch * (1.0 - abs(u) ** 1.4))))
        v_rings.append(ring)
    build_uv_loft_obj("Cockpit_SmokedVisor", v_rings, mats["smoked_visor"], parent=parent, subsurf=2, solidify=0.005)

    # Full-color TFT Infotainment display tucked behind visor facing rider
    build_rounded_box_obj(
        "Cockpit_TftBezel",
        size=(0.130, 0.016, 0.074),
        center=(0.0, -0.368, 1.018),
        rot=(math.radians(48), 0, 0),
        mat=mats["gloss_black"],
        parent=parent,
        bevel=0.005,
    )
    build_uv_quad(
        "Cockpit_TftDisplay",
        0.118,
        0.062,
        center=(0.0, -0.360, 1.025),
        rot_euler=(math.radians(-42), 0, math.pi),
        mat=mats["tft_screen"],
        parent=parent,
    )

    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_tube_along_points(
            f"Handlebar_Inner_{sname}",
            [(side * 0.140, -0.378, 0.962), (side * 0.215, -0.352, 0.952)],
            radius=0.021,
            mat=mats["satin_black"],
            parent=parent,
            segments=10,
        )
        build_rounded_box_obj(
            f"Handlebar_Switch_{sname}",
            size=(0.040, 0.046, 0.048),
            center=(side * 0.210, -0.354, 0.952),
            rot=(0, side * math.radians(6), side * math.radians(-16)),
            mat=mats["matte_black"],
            parent=parent,
            bevel=0.006,
        )
        build_tube_along_points(
            f"Handlebar_Grip_{sname}",
            [(side * 0.224, -0.348, 0.950), (side * 0.348, -0.308, 0.936)],
            radius=0.0165,
            mat=mats["rubber_black"],
            parent=parent,
            segments=12,
        )
        build_tube_along_points(
            f"Handlebar_BarEnd_{sname}",
            [(side * 0.346, -0.309, 0.936), (side * 0.365, -0.302, 0.934)],
            radius=0.015,
            mat=mats["dark_steel"],
            parent=parent,
            segments=10,
        )
        l_pts = [
            (side * 0.200, -0.388, 0.948),
            (side * 0.252, -0.402, 0.943),
            (side * 0.305, -0.388, 0.938),
            (side * 0.344, -0.364, 0.933),
        ]
        build_tube_along_points(
            f"Handlebar_Lever_{sname}", l_pts, radius=0.0055, mat=mats["alloy_silver"], parent=parent, segments=8, rx_scale=0.65, ry_scale=1.35
        )
        # Signature kinked Yamaha sport mirror stalk + razor-edged angular wing mirror head!
        stalk_pts = [
            (side * 0.145, -0.375, 0.980),
            (side * 0.168, -0.380, 1.062),
            (side * 0.235, -0.385, 1.115),
            (side * 0.255, -0.382, 1.132),
        ]
        build_tube_along_points(
            f"Mirror_Stalk_{sname}", stalk_pts, radius=0.0055, mat=mats["satin_black"], parent=parent, segments=8
        )
        m_rings = [
            [
                Vector((side * 0.232, -0.396, 1.132)),
                Vector((side * 0.232, -0.372, 1.132)),
                Vector((side * 0.238, -0.374, 1.162)),
                Vector((side * 0.238, -0.394, 1.162)),
            ],
            [
                Vector((side * 0.292, -0.405, 1.118)),
                Vector((side * 0.292, -0.368, 1.118)),
                Vector((side * 0.302, -0.372, 1.198)),
                Vector((side * 0.302, -0.400, 1.198)),
            ],
            [
                Vector((side * 0.354, -0.394, 1.142)),
                Vector((side * 0.354, -0.372, 1.142)),
                Vector((side * 0.348, -0.374, 1.194)),
                Vector((side * 0.348, -0.392, 1.194)),
            ],
        ]
        if side < 0:
            m_rings = [list(reversed(r)) for r in m_rings]
        build_uv_loft_obj(
            f"Mirror_Head_{sname}", m_rings, mats["satin_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1
        )
        build_rounded_box_obj(
            f"Mirror_Glass_{sname}",
            size=(0.102, 0.005, 0.060),
            center=(side * 0.295, -0.368, 1.158),
            rot=(0, side * math.radians(-4), side * math.radians(-10)),
            mat=mats["mirror_glass"],
            parent=parent,
            bevel=0.008,
        )


# =============================================================================
# 5. CHISELED STEP-THROUGH MID-BODY, RED "AEROX" BOOMERANG & SHARP UPTURNED TAIL
# =============================================================================
def build_mid_body_and_tail(mats, parent):
    # --- 5A. LEAN, CHISELED CENTER SPINE & FUEL-TANK BACKBONE (NO FAT WHALE BELLY!) ---
    # Slim central tank spine (hw_top = 0.11) with stepped recessed lower knee panels so footboards pop cleanly!
    spine_stations = [
        # (y, z_bot, z_waist, z_top, hw_bot, hw_waist, hw_top)
        (-0.310, 0.185, 0.380, 0.560, 0.105, 0.125, 0.095),  # Meets inner front shield cleanly
        (-0.140, 0.155, 0.370, 0.585, 0.115, 0.132, 0.102),  # High athletic fuel-cap tunnel
        (0.060,  0.165, 0.405, 0.625, 0.118, 0.140, 0.112),  # Tucks directly under seat front nose (ZERO gap!)
        (0.260,  0.225, 0.485, 0.680, 0.115, 0.152, 0.128),  # Sweeps up steeply ahead of rear wheel!
        (0.450,  0.390, 0.585, 0.725, 0.108, 0.148, 0.128),  # High sporty under-seat tail opening above rear shock!
        (0.660,  0.575, 0.695, 0.788, 0.092, 0.132, 0.115),  # Slim tapered R-series tail frame (open shock view!)
        (0.860,  0.705, 0.778, 0.842, 0.062, 0.092, 0.078),  # Sharp pointed upturned tail core
        (0.955,  0.768, 0.818, 0.865, 0.036, 0.055, 0.044),  # Razor tail tip
    ]
    spine_rings = []
    for y, zb, zw, zt, hwb, hww, hwt in spine_stations:
        spine_rings.append([
            Vector((0.0, y, zb)),
            Vector((hwb, y, zb + 0.015)),
            Vector((hww, y, zw)),
            Vector((hwt, y, zt - 0.012)),
            Vector((0.0, y, zt)),
            Vector((-hwt, y, zt - 0.012)),
            Vector((-hww, y, zw)),
            Vector((-hwb, y, zb + 0.015)),
        ])
    build_uv_loft_obj(
        "Chassis_SpineAndSubframe",
        spine_rings,
        mats["matte_black"],
        parent=parent,
        closed_u=True,
        cap_start=True,
        cap_end=True,
        subsurf=1,
        bevel=0.006,
    )

    # Sleek gloss-black recessed fuel filler lid cap right atop the spine tunnel in front of the rider seat!
    build_rounded_box_obj(
        "Spine_FuelCapLid",
        size=(0.095, 0.115, 0.014),
        center=(0.0, -0.145, 0.592),
        rot=(math.radians(8), 0, 0),
        mat=mats["satin_black"],
        parent=parent,
        bevel=0.005,
    )

    # --- 5B. STEPPED HORIZONTAL MATTE-BLACK FOOTBOARDS & ANGULAR LOWER SIDE SKIRTS ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        fb_stations = [
            # (y, z_bot, z_deck, x_in, x_out)
            (-0.320, 0.215, 0.265, 0.095, 0.195),  # Front angled toe-rest ramp
            (-0.160, 0.165, 0.218, 0.105, 0.215),  # Front flat footboard
            (0.110,  0.172, 0.222, 0.108, 0.215),  # Mid flat footboard
            (0.285,  0.220, 0.268, 0.105, 0.192),  # Swept rear heel ramp rising into side frame
        ]
        fb_rings = []
        for y, zb, zd, xi, xo in fb_stations:
            r = [
                Vector((side * xi, y, zb)),
                Vector((side * (xo - 0.012), y, zb)),
                Vector((side * xo, y, zd - 0.012)),
                Vector((side * xo, y, zd)),
                Vector((side * xi, y, zd + 0.008)),
            ]
            if side < 0:
                r.reverse()
            fb_rings.append(r)
        build_uv_loft_obj(
            f"Footboard_Skirt_{sname}", fb_rings, mats["matte_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1
        )

        # Angular matte-black sculpted side frame rib running diagonally behind the crimson AEROX panel up to the tail!
        rib_rows = [
            [
                Vector((side * 0.165, 0.295, 0.445)),
                Vector((side * 0.175, 0.470, 0.575)),
                Vector((side * 0.152, 0.690, 0.695)),
                Vector((side * 0.115, 0.870, 0.765)),
            ],
            [
                Vector((side * 0.180, 0.305, 0.535)),
                Vector((side * 0.188, 0.485, 0.665)),
                Vector((side * 0.168, 0.700, 0.768)),
                Vector((side * 0.125, 0.880, 0.818)),
            ],
        ]
        build_uv_loft_obj(
            f"RearFrame_BlackCowl_{sname}",
            rib_rows,
            mats["satin_black"],
            parent=parent,
            subsurf=1,
            solidify=-0.014 if side > 0 else 0.014,
        )

        # Sleek brushed-silver foldable aluminum pillion footpeg tucked neatly into lower diagonal side frame
        build_rounded_box_obj(
            f"PillionFootpeg_{sname}",
            size=(0.022, 0.095, 0.022),
            center=(side * 0.188, 0.335, 0.455),
            rot=(math.radians(40), 0, side * math.radians(-8)),
            mat=mats["alloy_silver"],
            parent=parent,
            bevel=0.005,
        )

    # --- 5C. SHARP TAPERED CRIMSON-RED + VIOLET-BLUE "AEROX" DIAGONAL BOOMERANG! ---
    # Wide vivid crimson knee wedge in front (height ~17cm) tapering razor-sharp toward rear seat flank (height ~6cm)!
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        mid_rows = [
            # bottom -> top; cols: sharp rear tip (u=0) -> wide front knee wedge (u=1)
            [
                Vector((side * 0.168, 0.505, 0.635)),
                Vector((side * 0.188, 0.295, 0.535)),
                Vector((side * 0.192, 0.095, 0.455)),
                Vector((side * 0.186, -0.095, 0.415)),
                Vector((side * 0.182, -0.268, 0.432)),
            ],
            [
                Vector((side * 0.178, 0.512, 0.672)),
                Vector((side * 0.200, 0.305, 0.590)),
                Vector((side * 0.202, 0.105, 0.525)),
                Vector((side * 0.195, -0.095, 0.500)),
                Vector((side * 0.190, -0.275, 0.530)),
            ],
            [
                Vector((side * 0.166, 0.520, 0.708)),
                Vector((side * 0.182, 0.315, 0.642)),
                Vector((side * 0.178, 0.110, 0.595)),
                Vector((side * 0.168, -0.095, 0.578)),
                Vector((side * 0.162, -0.285, 0.618)),
            ],
        ]
        build_uv_loft_obj(
            f"MidFlank_AeroxBoomerang_{sname}",
            mid_rows,
            mats["cyber_mid_aerox"],
            parent=parent,
            subsurf=1,
            solidify=-0.010 if side > 0 else 0.010,
            bevel=0.004,
            flip_u=(side > 0),
        )

    # --- 5D. SHARP RAZOR-CREASED UPTURNED IRIDESCENT PURPLE-VIOLET TAIL WING COWLS (ZERO CLIPPING!) ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        tail_rows = [
            [
                Vector((side * 0.078, 0.968, 0.812)),
                Vector((side * 0.140, 0.835, 0.758)),
                Vector((side * 0.176, 0.695, 0.718)),
                Vector((side * 0.184, 0.555, 0.702)),
            ],
            [
                Vector((side * 0.094, 0.975, 0.862)),
                Vector((side * 0.158, 0.840, 0.822)),
                Vector((side * 0.188, 0.700, 0.790)),
                Vector((side * 0.188, 0.565, 0.768)),
            ],
            [
                Vector((side * 0.068, 0.970, 0.908)),
                Vector((side * 0.125, 0.835, 0.878)),
                Vector((side * 0.146, 0.695, 0.852)),
                Vector((side * 0.144, 0.575, 0.826)),
            ],
        ]
        build_uv_loft_obj(
            f"RearTailCowl_CyberCity_{sname}",
            tail_rows,
            mats["cyber_tail"],
            parent=parent,
            subsurf=1,
            solidify=-0.008 if side > 0 else 0.008,
            bevel=0.004,
            flip_u=(side > 0),
        )


# =============================================================================
# 6. TIGHT-FITTING 2-TIER STEPPED R-SERIES RACING SEAT (ZERO FLOATING GAP!)
# =============================================================================
def build_sport_seat(mats, parent):
    # Front nose curves seamlessly down INTO the fuel-tank spine at Y=-0.04, Z=0.585 (ZERO diving board!)
    seat_stations = [
        # (y, z_bot, z_top, half_w)
        (-0.045, 0.578, 0.665, 0.088),  # Tapered front nose hugging tank spine flush!
        (0.055,  0.605, 0.742, 0.138),  # Front rider slope
        (0.175,  0.642, 0.768, 0.162),  # Deep sculpted rider bucket (seat height ~79cm)
        (0.305,  0.678, 0.780, 0.168),  # Broadest ergonomic rider cushion
        (0.415,  0.705, 0.822, 0.156),  # Crisp sporty step-up lumbar bolster!
        (0.530,  0.735, 0.872, 0.145),  # Elevated pillion crown
        (0.675,  0.772, 0.888, 0.128),  # Tapered pillion pad
        (0.805,  0.805, 0.892, 0.098),  # Narrow rear pad
        (0.895,  0.835, 0.886, 0.062),  # Sleek rounded tail tip
    ]
    n_prof = 14
    seat_rings = []
    stitch_left = []
    stitch_right = []

    for idx, (y, zb, zt, hw) in enumerate(seat_stations):
        ring = []
        for j in range(n_prof):
            ang = (2.0 * math.pi * j) / n_prof
            ca, sa = math.cos(ang), math.sin(ang)
            sx = math.copysign(abs(ca) ** 0.70, ca) * hw
            sz_norm = math.copysign(abs(sa) ** 0.74, sa)
            sz = (zb + zt) * 0.5 + sz_norm * ((zt - zb) * 0.5)
            ring.append(Vector((sx, y, sz)))
        seat_rings.append(ring)
        if 1 <= idx <= len(seat_stations) - 2:
            stitch_left.append(Vector((hw * 0.88, y, zt - 0.014)))
            stitch_right.append(Vector((-hw * 0.88, y, zt - 0.014)))

    build_uv_loft_obj(
        "Seat_SportSaddle", seat_rings, mats["seat_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=2
    )
    build_tube_along_points("Seat_Stitch_Left", stitch_left, radius=0.0026, mat=mats["seat_stitch"], parent=parent, segments=6)
    build_tube_along_points("Seat_Stitch_Right", stitch_right, radius=0.0026, mat=mats["seat_stitch"], parent=parent, segments=6)


# =============================================================================
# 7. TWIN GOLD SUB-TANK SHOCKS, RADIATOR, UPSWEPT EXHAUST, CHISELED CVT & REAR TAIL
# =============================================================================
def build_rear_mechanicals_and_tail(mats, parent):
    # --- 7A. TWIN BLACK COIL SHOCKS WITH ANODIZED GOLD PIGGYBACK SUB-TANKS (HIGHLY VISIBLE IN OPEN WHEEL WELL!) ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        sx = side * 0.130
        top_pt = Vector((sx, 0.575, 0.678))
        bot_pt = Vector((sx, 0.685, 0.342))
        build_tube_along_points(f"RearShock_Rod_{sname}", [top_pt, bot_pt], radius=0.014, mat=mats["dark_steel"], parent=parent, segments=10)
        build_rounded_box_obj(
            f"RearShock_SilverTop_{sname}",
            size=(0.036, 0.092, 0.044),
            center=(sx, 0.614, 0.668),
            rot=(math.radians(16), 0, 0),
            mat=mats["alloy_silver"],
            parent=parent,
            bevel=0.006,
        )
        build_tube_along_points(
            f"RearShock_GoldSubTank_{sname}",
            [(sx, 0.648, 0.652), (sx, 0.672, 0.545)],
            radius=0.023,
            mat=mats["gold_subtank"],
            parent=parent,
            segments=14,
        )
        build_tube_along_points(
            f"RearShock_GoldCap_{sname}",
            [(sx, 0.672, 0.545), (sx, 0.675, 0.532)],
            radius=0.024,
            mat=mats["alloy_silver"],
            parent=parent,
            segments=12,
        )
        coil_pts = []
        for k in range(42):
            f = k / 41.0
            ang = f * 8.0 * 2.0 * math.pi
            c_base = top_pt.lerp(bot_pt, 0.14 + f * 0.72)
            coil_pts.append((c_base.x + math.cos(ang) * 0.026, c_base.y + math.sin(ang) * 0.026, c_base.z))
        build_tube_along_points(f"RearShock_Coil_{sname}", coil_pts, radius=0.0052, mat=mats["gloss_black"], parent=parent, segments=6)

    # --- 7B. RIGHT SIDE (-X): LOUVERED RADIATOR COVER, REAR CALIPER & UPSWEPT FACETED SPORT EXHAUST ---
    build_rounded_box_obj(
        "Right_RadiatorCover",
        size=(0.062, 0.215, 0.195),
        center=(-0.165, 0.415, 0.345),
        rot=(math.radians(-12), 0, math.radians(-8)),
        mat=mats["matte_black"],
        parent=parent,
        bevel=0.016,
        segments=2,
    )
    for ri in range(6):
        build_rounded_box_obj(
            f"Right_RadLouver_{ri}",
            size=(0.015, 0.150, 0.012),
            center=(-0.194, 0.418, 0.282 + ri * 0.025),
            rot=(math.radians(-12), 0, math.radians(-8)),
            mat=mats["dark_steel"],
            parent=parent,
            bevel=0.002,
        )

    build_rounded_box_obj(
        "RearBrake_Caliper",
        size=(0.044, 0.068, 0.072),
        center=(-0.095, 0.685, 0.365),
        mat=mats["dark_steel"],
        parent=parent,
        bevel=0.009,
    )

    # Tightly tucked exhaust header pipe (hugging cleanly under engine, NOT sagging!)
    build_tube_along_points(
        "Exhaust_HeaderPipe",
        [(-0.085, 0.310, 0.205), (-0.148, 0.415, 0.212), (-0.185, 0.525, 0.252)],
        radius=0.018,
        mat=mats["dark_steel"],
        parent=parent,
        segments=10,
    )
    # Bold upswept faceted supersport exhaust silencer angled ~30 deg upward (iconic Aerox silhouette!)
    muf_stations = [
        (-0.188, 0.515, 0.250, 0.038, 0.045),
        (-0.205, 0.610, 0.308, 0.058, 0.076),
        (-0.212, 0.760, 0.398, 0.064, 0.086),
        (-0.214, 0.910, 0.485, 0.058, 0.080),
        (-0.210, 1.005, 0.535, 0.040, 0.058),
        (-0.206, 1.032, 0.550, 0.020, 0.028),
    ]
    muf_rings = []
    for mx, my, mz, rx, rz in muf_stations:
        ring = []
        for j in range(8):
            ang = (2.0 * math.pi * j) / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            ring.append(Vector((mx + math.copysign(abs(ca) ** 0.72, ca) * rx, my, mz + math.copysign(abs(sa) ** 0.72, sa) * rz)))
        muf_rings.append(ring)
    build_uv_loft_obj(
        "Exhaust_SportCanister", muf_rings, mats["satin_black"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1, bevel=0.006
    )
    build_rounded_box_obj(
        "Exhaust_HeatShield",
        size=(0.020, 0.375, 0.122),
        center=(-0.270, 0.775, 0.410),
        rot=(math.radians(30), 0, math.radians(-3)),
        mat=mats["matte_black"],
        parent=parent,
        bevel=0.012,
        segments=2,
    )
    build_tube_along_points(
        "Exhaust_TipPipe",
        [(-0.206, 1.008, 0.538), (-0.208, 1.052, 0.562)],
        radius=0.019,
        mat=mats["dark_steel"],
        parent=parent,
        segments=12,
    )

    # --- 7C. LEFT SIDE (+X): CHISELED MECHANICAL CVT TRANSMISSION HOUSING + ANGULAR AIRBOX (NO BALLOON!) ---
    # Main flat-faced beveled CVT arm spanning from front variator boss (Y=0.33) back to rear clutch hub (Y=0.685)!
    build_rounded_box_obj(
        "Left_CVT_MainBody",
        size=(0.072, 0.420, 0.145),
        center=(0.152, 0.505, 0.285),
        rot=(math.radians(-4), 0, math.radians(-3)),
        mat=mats["satin_black"],
        parent=parent,
        bevel=0.016,
        segments=2,
    )
    # Front variator circular ribbed boss + rear clutch circular drum boss (authentic mechanical CVT silhouette!)
    build_revolved_mesh(
        "Left_CVT_VariatorBoss",
        [(0.01, -0.022), (0.092, -0.020), (0.098, 0.018), (0.078, 0.032), (0.01, 0.032)],
        axis="X",
        segments=24,
        mat=mats["satin_black"],
        parent=parent,
        center=(0.168, 0.335, 0.292),
    )
    build_revolved_mesh(
        "Left_CVT_ClutchBoss",
        [(0.01, -0.022), (0.080, -0.020), (0.086, 0.016), (0.068, 0.028), (0.01, 0.028)],
        axis="X",
        segments=24,
        mat=mats["satin_black"],
        parent=parent,
        center=(0.162, 0.675, 0.278),
    )
    # Crisp horizontal cooling ribs along CVT outer face
    for ci in range(3):
        build_rounded_box_obj(
            f"Left_CVT_Rib_{ci}",
            size=(0.012, 0.240, 0.010),
            center=(0.192, 0.505, 0.258 + ci * 0.026),
            mat=mats["dark_steel"],
            parent=parent,
            bevel=0.002,
        )

    # Sleek faceted matte-black airbox housing tucked right above the CVT
    build_rounded_box_obj(
        "Left_Airbox",
        size=(0.096, 0.275, 0.132),
        center=(0.162, 0.475, 0.432),
        rot=(math.radians(12), 0, math.radians(4)),
        mat=mats["matte_black"],
        parent=parent,
        bevel=0.016,
        segments=2,
    )

    # Folded matte-black side stand tucked cleanly under left frame (exact look from uploaded photo — NO awkward hanging sticks!)
    build_tube_along_points(
        "SideStand_Folded",
        [(0.108, 0.285, 0.175), (0.140, 0.555, 0.155), (0.156, 0.618, 0.152)],
        radius=0.0095,
        mat=mats["satin_black"],
        parent=parent,
        segments=8,
    )

    # --- 7D. FULL-LED SHARP V-TAIL LIGHT, REAR FENDER HANGER, STALK SIGNALS & "SAGA HIKARI" PLATE ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_tube_along_points(
            f"TailLight_LedV_{sname}",
            [(0.0, 0.962, 0.805), (side * 0.056, 0.942, 0.835), (side * 0.085, 0.916, 0.855)],
            radius=0.013,
            mat=mats["tail_led_red"],
            parent=parent,
            segments=8,
            rx_scale=0.65,
            ry_scale=1.25,
        )

    build_rounded_box_obj(
        "RearFender_Stem",
        size=(0.140, 0.036, 0.245),
        center=(0.0, 0.925, 0.655),
        rot=(math.radians(-26), 0, 0),
        mat=mats["matte_black"],
        parent=parent,
        bevel=0.008,
    )
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_tube_along_points(
            f"RearSignal_Stalk_{sname}",
            [(side * 0.066, 0.912, 0.728), (side * 0.130, 0.912, 0.732)],
            radius=0.008,
            mat=mats["satin_black"],
            parent=parent,
            segments=8,
        )
        build_rounded_box_obj(
            f"RearSignal_Lens_{sname}",
            size=(0.034, 0.020, 0.019),
            center=(side * 0.140, 0.916, 0.732),
            mat=mats["amber_led"],
            parent=parent,
            bevel=0.005,
        )
    build_rounded_box_obj(
        "RearPlate_Backing",
        size=(0.215, 0.010, 0.088),
        center=(0.0, 0.972, 0.582),
        rot=(math.radians(-24), 0, 0),
        mat=mats["satin_black"],
        parent=parent,
        bevel=0.003,
    )
    build_uv_quad(
        "RearPlate_SagaHikari",
        0.210,
        0.082,
        center=(0.0, 0.980, 0.580),
        rot_euler=(math.radians(24), 0, math.pi),
        mat=mats["license_plate"],
        parent=parent,
    )


# =============================================================================
# FULL ASSEMBLY + FAST STUDIO RENDER PREVIEW + LIGHTWEIGHT GLB EXPORT
# =============================================================================
def build_aerox_alpha_cybercity():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)

    mats = build_materials()
    root = bpy.data.objects.new("Yamaha_Aerox_Alpha_CyberCity", None)
    bpy.context.collection.objects.link(root)

    build_aerox_wheel("Wheel_Front", (0.0, -0.665, 0.266), outer_r=0.266, rim_r=0.178, half_w=0.056, mats=mats, parent=root, disc_r=0.118, disc_side=-1.0)
    build_aerox_wheel("Wheel_Rear",  (0.0,  0.685, 0.275), outer_r=0.275, rim_r=0.178, half_w=0.072, mats=mats, parent=root, disc_r=0.114, disc_side=-1.0)
    build_front_fork_and_fender(mats, root)
    build_front_fairing_and_headlights(mats, root)
    build_cockpit_and_mirrors(mats, root)
    build_mid_body_and_tail(mats, root)
    build_sport_seat(mats, root)
    build_rear_mechanicals_and_tail(mats, root)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    total_objs = 0
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            total_objs += 1
            eval_obj = obj.evaluated_get(depsgraph)
            m = eval_obj.to_mesh()
            m.calc_loop_triangles()
            total_tris += len(m.loop_triangles)
            eval_obj.to_mesh_clear()

    print(f"[AEROX] Built {total_objs} smooth mesh parts, evaluated total = {total_tris:,} triangles.")
    return root


def render_studio_previews(render_dir):
    os.makedirs(render_dir, exist_ok=True)
    scene = bpy.context.scene

    bpy.ops.preferences.addon_enable(module="cycles")
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 2
    scene.render.resolution_x = 760
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.76, 0.78, 0.82, 1.0)
    bg.inputs["Strength"].default_value = 0.95

    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "_StudioFloor"
    floor_mat = make_pbr_mat("_StudioFloorMat", 0xF0F2F5, roughness=0.58, metallic=0.0)
    floor.data.materials.append(floor_mat)

    def add_area_light(name, loc, target, energy, size, color=(1.0, 0.99, 0.98)):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = Vector(loc)
        lobj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lobj

    studio_objs = [
        floor,
        add_area_light("_KeyLight", (-2.8, -2.6, 3.0), (0, 0, 0.56), energy=330, size=2.6),
        add_area_light("_FillLight", (3.0, -1.6, 2.2), (0, 0, 0.56), energy=215, size=3.0, color=(0.94, 0.97, 1.0)),
        add_area_light("_RimLight", (0.6, 3.2, 2.5), (0, 0, 0.56), energy=195, size=2.2),
    ]

    cam_data = bpy.data.cameras.new("_StudioCam")
    cam_data.lens = 52.0
    cam_obj = bpy.data.objects.new("_StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    studio_objs.append(cam_obj)

    views = [
        ("01_front_right_3q.png", (-2.35, -2.25, 0.92), (0.0, 0.04, 0.60)),
        ("02_side_left.png",      (3.25, 0.05, 0.66),   (0.0, 0.04, 0.60)),
        ("03_rear_right_3q.png",  (-2.15, 2.55, 0.95),  (0.0, 0.12, 0.62)),
        ("04_front_elev.png",     (0.0, -3.15, 0.74),   (0.0, 0.0, 0.62)),
    ]

    for fname, pos, tgt in views:
        cam_obj.location = Vector(pos)
        cam_obj.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        out_path = os.path.join(render_dir, fname)
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] Saved {out_path}")

    for o in studio_objs:
        bpy.data.objects.remove(o, do_unlink=True)


def export_aerox_files(glb_path, blend_path):
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[BLEND] Saved {blend_path}")

    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
        export_draco_mesh_compression_enable=False,
    )
    size_kb = os.path.getsize(glb_path) / 1024.0
    print(f"[GLB] Saved {glb_path} ({size_kb:.1f} KB)")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    render_dir = None
    if "--render" in argv:
        idx = argv.index("--render")
        if idx + 1 < len(argv):
            render_dir = argv[idx + 1]

    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    glb_path = os.path.join(repo_root, "exports", "yamaha-aerox-alpha-cybercity.glb")
    blend_path = os.path.join(repo_root, "exports", "yamaha-aerox-alpha-cybercity.blend")

    build_aerox_alpha_cybercity()
    export_aerox_files(glb_path, blend_path)

    if render_dir:
        render_studio_previews(render_dir)


if __name__ == "__main__":
    main()
