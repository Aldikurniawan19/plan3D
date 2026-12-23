"""
Blender 4.2 Headless Builder, Studio Preview Renderer & Lightweight GLB Exporter
for a Realistic, Smooth-Curved Vespa Spartan P200XE (Putih / Biancospino White).

Modeling pipeline (automotive-grade smooth geometry, zero boxy faceting):
  - Multi-section parametric quad lofting (BMesh) + Catmull-Clark Subdivision Surface
  - Solidify pressed-steel panel edges + Smooth shading across all body panels
  - Smooth street-profile 3.50-10 tires with procedural herringbone tread texture,
    vented black split-rims & radially fluted brushed-silver hubcap
  - Compound-curved monocoque legshield, rounded shoulders, chrome edge beading,
    flush glovebox, center spine tunnel, 6 aluminum/rubber floor rails & bulbous side cowls
  - Rectangular Spartan/Lusso headlight with chrome parabolic reflector + fluted clear glass lens
  - V-angled matte-black rectangular mirrors, tailored ribbed vinyl bench seat, center stand
  - Crisp packed procedural textures (speedometer dial, Piaggio hex badge, Vespa / P200XE /
    SPARTAN 200 curved badges, tire tread & optical headlight lens fluting)
  - Lightweight universal binary glTF 2.0 (.glb) + editable native Blender (.blend)

Outputs:
  - exports/vespa-spartan-p200xe.glb
  - exports/vespa-spartan-p200xe.blend
  - Optional 4-angle studio renders when --render <out_dir> is passed.

Coordinate Convention (Blender Z-up):
  - Ground plane: Z = 0.0
  - Front of scooter: -Y   (maps to +Z in standard glTF Y-up)
  - Rear of scooter:  +Y   (maps to -Z in standard glTF Y-up)
  - Rider's LEFT:     +X   (open front hubcap, spare wheel shroud, P200XE legshield badge)
  - Rider's RIGHT:    -X   (trailing-link fork + shock, engine/exhaust/kickstarter, Vespa badge)
"""

import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector


# =============================================================================
# COLOR & PROCEDURAL TEXTURE UTILITIES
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
    transmission=0.0,
    ior=1.5,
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
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular_ior
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if "Transmission Weight" in bsdf.inputs and transmission > 0.0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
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
    roughness=0.25,
    metallic=0.1,
    coat_weight=0.4,
    alpha_blend=False,
    bump_array=None,
    bump_strength=0.25,
):
    img = pack_rgba_image(f"{name}_Tex", rgba_array)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    tex_node.location = (-360, 260)
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    if alpha_blend:
        nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "BLEND"

    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = 0.08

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


FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
}


def draw_text(buf, text, x0, y0, scale, color, italic=False):
    h, w, _ = buf.shape
    cx = x0
    for ch in text.upper():
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        for ry, row in enumerate(glyph):
            shear = int((6 - ry) * scale * 0.25) if italic else 0
            for rx, bit in enumerate(row):
                if bit == "1":
                    px0 = max(0, cx + rx * scale + shear)
                    py0 = max(0, y0 + ry * scale)
                    px1 = min(w, px0 + scale)
                    py1 = min(h, py0 + scale)
                    if px1 > px0 and py1 > py0:
                        buf[py0:py1, px0:px1] = color
        cx += 6 * scale


def generate_speedometer_rgba(w=512, h=384):
    buf = np.zeros((h, w, 4), dtype=np.float32)
    buf[:, :] = [0.04, 0.045, 0.05, 1.0]
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy, rad = 256, 198, 152
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    buf[(dist < rad + 10) & (dist >= rad)] = [0.52, 0.54, 0.58, 1.0]
    buf[dist < rad] = [0.06, 0.065, 0.075, 1.0]
    buf[dist < rad - 10] = [0.045, 0.05, 0.058, 1.0]

    for i in range(25):
        frac = i / 24.0
        ang = math.radians(215 - frac * 250)
        is_major = i % 2 == 0
        r_in = rad - (28 if is_major else 18)
        r_out = rad - 6
        for t in np.linspace(r_in, r_out, 36):
            tx = int(cx + math.cos(ang) * t)
            ty = int(cy - math.sin(ang) * t)
            thick = 3 if is_major else 2
            col = [0.92, 0.94, 0.96, 1.0] if frac < 0.8 else [0.88, 0.22, 0.16, 1.0]
            buf[max(0, ty - thick):min(h, ty + thick), max(0, tx - thick):min(w, tx + thick)] = col

    buf[232:266, 194:318] = [0.16, 0.17, 0.19, 1.0]
    buf[236:262, 198:314] = [0.03, 0.03, 0.035, 1.0]
    draw_text(buf, "02486", 206, 241, 3, [0.92, 0.92, 0.9, 1.0])
    buf[284:326, 174:338] = [0.08, 0.085, 0.095, 1.0]
    buf[302:312, 194:224] = [0.85, 0.18, 0.12, 1.0]
    buf[302:312, 228:316] = [0.85, 0.88, 0.92, 1.0]

    for lx, col in [(152, [0.15, 0.78, 0.28, 1.0]), (256, [0.94, 0.62, 0.08, 1.0]), (360, [0.18, 0.45, 0.95, 1.0])]:
        d_led = np.sqrt((xx - lx) ** 2 + (yy - 36) ** 2)
        buf[d_led < 14] = col

    ang_n = math.radians(215)
    for t in np.linspace(-20, rad - 28, 180):
        nx = int(cx + math.cos(ang_n) * t)
        ny = int(cy - math.sin(ang_n) * t)
        buf[max(0, ny - 3):min(h, ny + 3), max(0, nx - 3):min(w, nx + 3)] = [0.94, 0.2, 0.12, 1.0]
    buf[dist < 16] = [0.14, 0.14, 0.16, 1.0]
    buf[dist < 8] = [0.75, 0.77, 0.8, 1.0]
    draw_text(buf, "VESPA", 214, 128, 3, [0.85, 0.88, 0.92, 1.0], italic=True)
    draw_text(buf, "KMH", 232, 158, 2, [0.65, 0.68, 0.72, 1.0])
    return buf


def generate_badge_rgba(text, bg_rgba, fg_rgba, border_rgba=None, w=384, h=96, italic=False):
    buf = np.zeros((h, w, 4), dtype=np.float32)
    buf[:, :] = bg_rgba
    if border_rgba is not None:
        buf[:5, :] = border_rgba
        buf[-5:, :] = border_rgba
        buf[:, :5] = border_rgba
        buf[:, -5:] = border_rgba
    scale = max(2, min((w - 28) // max(1, len(text) * 6), (h - 24) // 7))
    tw = len(text) * 6 * scale
    th = 7 * scale
    draw_text(buf, text, (w - tw) // 2, (h - th) // 2, scale, fg_rgba, italic=italic)
    return buf


def generate_license_plate_rgba(text="SAGA HIKARI", subtext="PT SHTS  •  P200XE", w=512, h=208):
    """Crisp authentic Indonesian-style black embossed metal plate with white border & bold SAGA HIKARI lettering."""
    buf = np.zeros((h, w, 4), dtype=np.float32)
    # Deep satin-black enameled plate face
    buf[:, :] = [0.045, 0.048, 0.055, 1.0]
    # Thin crisp raised white inner perimeter border
    m = 10
    t = 5
    buf[m : m + t, m : w - m] = [0.92, 0.94, 0.96, 1.0]
    buf[h - m - t : h - m, m : w - m] = [0.92, 0.94, 0.96, 1.0]
    buf[m : h - m, m : m + t] = [0.92, 0.94, 0.96, 1.0]
    buf[m : h - m, w - m - t : w - m] = [0.92, 0.94, 0.96, 1.0]
    # Horizontal subtle Indonesian plate bottom separator line
    buf[144:148, m + 10 : w - m - 10] = [0.76, 0.78, 0.82, 1.0]

    # Main bold white "SAGA HIKARI" text centered in upper zone
    scale = 7  # 11 chars * 6 * 7 = 462 px inside 512 px!
    tw = len(text) * 6 * scale - scale
    x0 = (w - tw) // 2
    y0 = 48
    draw_text(buf, text, x0, y0, scale, [0.96, 0.97, 0.99, 1.0], italic=False)

    # Clean smaller bottom strip "08 - 26" / "P200XE" authentic plate expiry style
    sub = "08 - 26   P200XE"
    s_scale = 3
    stw = len(sub) * 6 * s_scale - s_scale
    draw_text(buf, sub, (w - stw) // 2, 162, s_scale, [0.85, 0.88, 0.92, 1.0], italic=False)
    return buf


def generate_piaggio_hex_rgba(size=128):
    buf = np.zeros((size, size, 4), dtype=np.float32)
    buf[:, :] = [0.05, 0.11, 0.26, 1.0]
    yy, xx = np.mgrid[0:size, 0:size]
    cx, cy = size / 2.0, size / 2.0
    dx = np.abs(xx - cx)
    dy = np.abs(yy - cy)
    hdist = np.maximum(dy, dx * 0.866 + dy * 0.5)
    buf[(hdist > size * 0.39) & (hdist < size * 0.47)] = [0.86, 0.89, 0.93, 1.0]
    draw_text(buf, "P", int(cx - 18), int(cy - 24), 7, [0.92, 0.95, 0.98, 1.0])
    return buf


def generate_tire_tread_maps(w=512, h=256):
    """
    Generate realistic classic street Vespa 3.50-10 tire tread (albedo + bump height)
    with twin circumferential rain grooves and crisp chevron water-sipes on the tread crown,
    leaving sidewalls smooth satin vulcanized rubber!
    UV mapping on revolved tire: u = circumferential angle [0..1], v = cross-section [0..1]
    where tread crown is v in [0.22 .. 0.78].
    """
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)  # circumferential around wheel (tileable)
    v = yy / float(h)  # across tire profile (0.5 = exact road crown center)

    height = np.ones((h, w), dtype=np.float32) * 0.75
    tread_mask = (v > 0.22) & (v < 0.78)
    dv = np.abs(v - 0.5)

    # 3 crisp circumferential grooves (center + two shoulder channels)
    center_groove = dv < 0.018
    side_grooves = (np.abs(dv - 0.105) < 0.016)
    # Angled chevron diagonal sipes repeating 28 times around circumference
    phase = (u * 28.0 + dv * 2.6) % 1.0
    chevron_sipes = (phase < 0.17) & (dv > 0.024) & (dv < 0.25)

    grooves = tread_mask & (center_groove | side_grooves | chevron_sipes)
    height[grooves] = 0.18

    # Subtle sidewall molded rib rings
    sidewall_ring = (np.abs(dv - 0.31) < 0.010) | (np.abs(dv - 0.36) < 0.008)
    height[sidewall_ring] = 0.88

    # Slight darkening inside recessed grooves for crisp visual contrast
    albedo = np.zeros((h, w, 4), dtype=np.float32)
    lum = np.where(grooves, 0.032, np.where(tread_mask, 0.068, 0.058))
    albedo[:, :, 0] = lum
    albedo[:, :, 1] = lum * 1.01
    albedo[:, :, 2] = lum * 1.06
    albedo[:, :, 3] = 1.0

    bump = np.zeros((h, w, 4), dtype=np.float32)
    bump[:, :, 0] = height
    bump[:, :, 1] = height
    bump[:, :, 2] = height
    bump[:, :, 3] = 1.0
    return albedo, bump


def generate_headlight_glass_rgba(w=256, h=192):
    """Realistic clear halogen glass lens with optical vertical prism fluting and warm central bulb glint."""
    yy, xx = np.mgrid[0:h, 0:w]
    u = (xx / float(w)) * 2.0 - 1.0
    v = (yy / float(h)) * 2.0 - 1.0

    # Deep parabolic chrome reflector shading seen cleanly through fluted glass
    radial = np.sqrt(u * u * 0.72 + v * v * 1.05)
    flute = 0.5 + 0.5 * np.cos(xx * 0.72)
    horiz_band = 0.5 + 0.5 * np.cos(yy * 0.35)
    prism = 0.72 * flute + 0.28 * horiz_band

    # Bright central warm halogen cone fading naturally into deeper silver-grey reflector walls
    dish = np.clip(0.86 - 0.52 * (radial ** 1.3), 0.16, 0.92)
    bulb_core = np.exp(-(u * u * 12.0 + v * v * 14.0)) * 0.42
    val = np.clip(dish * (0.82 + 0.22 * prism) + bulb_core, 0.08, 0.98)

    # Dark outer glass seal edge
    edge = (np.abs(u) > 0.91) | (np.abs(v) > 0.88)
    val = np.where(edge, val * 0.45, val)

    buf = np.zeros((h, w, 4), dtype=np.float32)
    buf[:, :, 0] = np.clip(val * 1.01, 0, 1)
    buf[:, :, 1] = np.clip(val * 0.99, 0, 1)
    buf[:, :, 2] = np.clip(val * 0.94, 0, 1)
    buf[:, :, 3] = 1.0
    return buf


# =============================================================================
# MATERIAL LIBRARY (Biancospino White Vespa Spartan P200XE)
# =============================================================================
def build_materials():
    tire_albedo, tire_bump = generate_tire_tread_maps()
    mats = {
        "paint_white": make_pbr_mat(
            "Vespa_BiancospinoWhite", 0xF4F5F1, roughness=0.13, metallic=0.02, coat_weight=1.0, coat_roughness=0.04
        ),
        "rubber_black": make_pbr_mat(
            "Vespa_MatteRubber", 0x16171A, roughness=0.78, metallic=0.0, specular_ior=0.32
        ),
        "tire_rubber": make_image_mat(
            "Vespa_TireRubber", tire_albedo, roughness=0.80, metallic=0.0, coat_weight=0.0,
            bump_array=tire_bump, bump_strength=0.45
        ),
        "plastic_black": make_pbr_mat(
            "Vespa_SatinBlack", 0x181A1E, roughness=0.38, metallic=0.04, coat_weight=0.14, coat_roughness=0.25
        ),
        "seat_vinyl": make_pbr_mat(
            "Vespa_SeatVinyl", 0x17191D, roughness=0.46, metallic=0.02, coat_weight=0.18, coat_roughness=0.34
        ),
        "seat_piping": make_pbr_mat(
            "Vespa_SeatPiping", 0x121316, roughness=0.34, metallic=0.03, coat_weight=0.30, coat_roughness=0.22
        ),
        "chrome": make_pbr_mat(
            "Vespa_Chrome", 0xE8ECF1, roughness=0.08, metallic=0.98, coat_weight=0.2, coat_roughness=0.04
        ),
        "alloy_silver": make_pbr_mat(
            "Vespa_BrushedAlloy", 0xCBD1D9, roughness=0.22, metallic=0.88
        ),
        "dark_steel": make_pbr_mat(
            "Vespa_DarkSteel", 0x24272E, roughness=0.44, metallic=0.76
        ),
        "headlight_lens": make_image_mat(
            "Vespa_HeadlightOpticalLens", generate_headlight_glass_rgba(),
            roughness=0.05, metallic=0.42, coat_weight=1.0
        ),
        "amber_lens": make_pbr_mat(
            "Vespa_AmberTurnSignal", 0xE86E00, roughness=0.13, metallic=0.04,
            coat_weight=1.0, coat_roughness=0.05, emission_hex=0xFF7B00, emission_strength=0.14
        ),
        "red_lens": make_pbr_mat(
            "Vespa_RubyTailLight", 0xC2121C, roughness=0.13, metallic=0.04,
            coat_weight=1.0, coat_roughness=0.05, emission_hex=0xE11D28, emission_strength=0.16
        ),
        "clear_plate_lens": make_pbr_mat(
            "Vespa_ClearPlateLens", 0xE2E8F0, roughness=0.08, metallic=0.1, coat_weight=0.9
        ),
        "mirror_glass": make_pbr_mat(
            "Vespa_MirrorGlass", 0xDCE5EE, roughness=0.02, metallic=1.0
        ),
        "speedometer": make_image_mat(
            "Vespa_Speedometer", generate_speedometer_rgba(), roughness=0.16, metallic=0.05, coat_weight=0.9
        ),
        "badge_vespa": make_image_mat(
            "Vespa_BadgeVespa",
            generate_badge_rgba("VESPA", [0.10, 0.11, 0.13, 1.0], [0.92, 0.94, 0.96, 1.0], [0.76, 0.78, 0.82, 1.0], 256, 64, italic=True),
            roughness=0.20, metallic=0.68, coat_weight=0.5,
        ),
        "badge_p200xe": make_image_mat(
            "Vespa_BadgeP200XE",
            generate_badge_rgba("P200XE", [0.09, 0.10, 0.12, 1.0], [0.94, 0.95, 0.97, 1.0], [0.78, 0.80, 0.84, 1.0], 320, 72, italic=False),
            roughness=0.20, metallic=0.68, coat_weight=0.5,
        ),
        "badge_spartan": make_image_mat(
            "Vespa_BadgeSpartan",
            generate_badge_rgba("SPARTAN 200", [0.08, 0.09, 0.11, 1.0], [0.93, 0.95, 0.97, 1.0], [0.75, 0.78, 0.82, 1.0], 384, 72, italic=True),
            roughness=0.20, metallic=0.62, coat_weight=0.45,
        ),
        "badge_piaggio": make_image_mat(
            "Vespa_BadgePiaggio", generate_piaggio_hex_rgba(), roughness=0.18, metallic=0.52, coat_weight=0.85
        ),
        "license_plate": make_image_mat(
            "Vespa_LicensePlate_SagaHikari",
            generate_license_plate_rgba("SAGA HIKARI"),
            roughness=0.26,
            metallic=0.22,
            coat_weight=0.55,
        ),
    }
    return mats


# =============================================================================
# SMOOTH GEOMETRY BUILDERS (Pure Quad Loft, Tube Sweep, UV Lathe & SubSurf Helpers)
# =============================================================================
def link_mesh_obj(name, bm, mat, parent=None, smooth=True, subsurf=0, solidify=0.0, mirror_x=False, bevel=0.0):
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

    if mirror_x:
        m = obj.modifiers.new("MirrorX", "MIRROR")
        m.use_axis[0] = True
        m.use_clip = True
        m.merge_threshold = 0.002

    if solidify != 0.0:
        s = obj.modifiers.new("Solidify", "SOLIDIFY")
        s.thickness = abs(solidify)
        s.offset = -1.0 if solidify < 0 else 1.0
        s.use_even_offset = True

    if bevel > 0.0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width = bevel
        bv.segments = 2
        bv.limit_method = "ANGLE"
        bv.angle_limit = math.radians(34)

    if subsurf > 0:
        ss = obj.modifiers.new("Subsurf", "SUBSURF")
        ss.levels = subsurf
        ss.render_levels = subsurf
        ss.boundary_smooth = "PRESERVE_CORNERS"

    return obj


def build_loft_obj(
    name,
    rings,
    mat,
    parent=None,
    closed_u=False,
    cap_start=False,
    cap_end=False,
    subsurf=2,
    solidify=0.0,
    mirror_x=False,
    smooth=True,
):
    bm = bmesh.new()
    v_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    bm.verts.ensure_lookup_table()

    n_rings = len(v_rings)
    n_pts = len(v_rings[0])
    for r in range(n_rings - 1):
        r0 = v_rings[r]
        r1 = v_rings[r + 1]
        seg_count = n_pts if closed_u else n_pts - 1
        for i in range(seg_count):
            j = (i + 1) % n_pts
            try:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                pass

    if cap_start and n_pts >= 3:
        center = sum((v.co for v in v_rings[0]), Vector()) / n_pts
        cv = bm.verts.new(center)
        for i in range(n_pts):
            j = (i + 1) % n_pts
            try:
                bm.faces.new((v_rings[0][j], v_rings[0][i], cv))
            except ValueError:
                pass

    if cap_end and n_pts >= 3:
        center = sum((v.co for v in v_rings[-1]), Vector()) / n_pts
        cv = bm.verts.new(center)
        for i in range(n_pts):
            j = (i + 1) % n_pts
            try:
                bm.faces.new((v_rings[-1][i], v_rings[-1][j], cv))
            except ValueError:
                pass

    return link_mesh_obj(
        name, bm, mat, parent=parent, smooth=smooth, subsurf=subsurf, solidify=solidify, mirror_x=mirror_x
    )


def build_tube_along_points(
    name,
    points,
    radius,
    mat,
    parent=None,
    segments=10,
    closed=False,
    cap_ends=True,
    rx_scale=1.0,
    ry_scale=1.0,
    radii=None,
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
            offset = normal * (math.cos(th) * rad * rx_scale) + binormal * (math.sin(th) * rad * ry_scale)
            ring.append(pts[i] + offset)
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


def build_rounded_box_obj(name, size, center, mat, parent=None, rot=(0, 0, 0), bevel=0.008, segments=2, subsurf=0):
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
    obj = link_mesh_obj(name, bm, mat, parent=parent, smooth=True, subsurf=subsurf)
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


def build_curved_uv_strip(name, spine_pts, height, mat, parent=None, flip_u=False):
    """Build a smoothly curved vertical UV-mapped ribbon hugging a curved body surface (zero flat overhang!)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hh = height * 0.5
    n = len(spine_pts)
    bot_v = []
    top_v = []
    for p in spine_pts:
        pv = Vector(p)
        bot_v.append(bm.verts.new((pv.x, pv.y, pv.z - hh)))
        top_v.append(bm.verts.new((pv.x, pv.y, pv.z + hh)))
    for i in range(n - 1):
        u0 = i / float(n - 1)
        u1 = (i + 1) / float(n - 1)
        if flip_u:
            u0, u1 = 1.0 - u0, 1.0 - u1
        f = bm.faces.new((bot_v[i], bot_v[i + 1], top_v[i + 1], top_v[i]))
        f.loops[0][uv_layer].uv = (u0, 0.0)
        f.loops[1][uv_layer].uv = (u1, 0.0)
        f.loops[2][uv_layer].uv = (u1, 1.0)
        f.loops[3][uv_layer].uv = (u0, 1.0)
    return link_mesh_obj(name, bm, mat, parent=parent, smooth=True)


# =============================================================================
# 1. REALISTIC 3.50-10 STREET WHEELS (Smooth UV-Treaded Tire + Vented Black Rim + Fluted Silver Hubcap)
# =============================================================================
def build_vespa_wheel(name_prefix, center, mats, parent, show_left_hubcap=True):
    cx, cy, cz = center
    wheel_root = bpy.data.objects.new(f"{name_prefix}_Root", None)
    wheel_root.location = Vector((cx, cy, cz))
    wheel_root.parent = parent
    bpy.context.collection.objects.link(wheel_root)

    # Silky-smooth plump 3.50-10 street scooter tire (outer R = 0.222 m, rim R = 0.130 m, width = 0.100 m)
    # UV v spans 0..1 across the outer bead -> sidewall -> rounded road crown -> sidewall -> inner bead!
    tire_profile = []
    n_arc = 18
    for i in range(n_arc + 1):
        t = i / float(n_arc)
        ang = -math.pi * 0.64 + t * (math.pi * 1.28)
        ax = math.sin(ang) * 0.052
        crown = math.cos(ang)
        # Authentic slightly-flattened Vespa street tire crown with plump rounded sidewalls
        if crown >= 0.0:
            rad = 0.130 + 0.092 * (0.45 + 0.55 * (crown ** 0.82))
        else:
            rad = 0.130 + 0.041 * (1.0 + crown)
        tire_profile.append((rad, ax))
    build_revolved_mesh(
        f"{name_prefix}_Tire",
        tire_profile,
        axis="X",
        segments=36,
        mat=mats["tire_rubber"],
        parent=wheel_root,
        with_uv=True,
    )

    # Matte-black steel split-rim barrel + deep flange
    rim_profile = [
        (0.132, -0.040),
        (0.132, -0.030),
        (0.118, -0.026),
        (0.106, -0.014),
        (0.106, 0.015),
        (0.118, 0.026),
        (0.132, 0.030),
        (0.132, 0.040),
        (0.124, 0.040),
        (0.112, 0.028),
        (0.055, 0.024),
        (0.055, -0.024),
        (0.112, -0.028),
        (0.124, -0.040),
        (0.132, -0.040),
    ]
    build_revolved_mesh(f"{name_prefix}_RimBlack", rim_profile, axis="X", segments=32, mat=mats["plastic_black"], parent=wheel_root)

    if show_left_hubcap:
        # Bright brushed-silver domed Vespa wheel hubcap & ventilated rim ring (prominent on LEFT +X side!)
        hub_profile = [
            (0.002, 0.049),
            (0.022, 0.049),
            (0.030, 0.045),
            (0.070, 0.039),
            (0.102, 0.033),
            (0.108, 0.024),
            (0.100, 0.017),
            (0.002, 0.017),
        ]
        build_revolved_mesh(f"{name_prefix}_HubcapDish", hub_profile, axis="X", segments=36, mat=mats["alloy_silver"], parent=wheel_root)

        # 16 sleek beveled radial silver-chrome hubcap ribs + 5 lug bolts
        bm_flutes = bmesh.new()
        for i in range(16):
            ang = (2.0 * math.pi * i) / 16.0
            mat_rot = Matrix.Rotation(ang, 4, "X")
            mat_pos = Matrix.Translation(Vector((0.039, 0.0, 0.068)))
            mat_tilt = Matrix.Rotation(math.radians(8.5), 4, "Y")
            res = bmesh.ops.create_cube(bm_flutes, size=1.0)
            bmesh.ops.scale(bm_flutes, vec=Vector((0.009, 0.0075, 0.066)), verts=res["verts"])
            bmesh.ops.transform(bm_flutes, matrix=mat_rot @ mat_pos @ mat_tilt, verts=res["verts"])
        for i in range(5):
            ang = (2.0 * math.pi * i) / 5.0
            mat_rot = Matrix.Rotation(ang, 4, "X")
            mat_pos = Matrix.Translation(Vector((0.044, 0.0, 0.040)))
            res = bmesh.ops.create_icosphere(bm_flutes, subdivisions=1, radius=0.0065)
            bmesh.ops.transform(bm_flutes, matrix=mat_rot @ mat_pos, verts=res["verts"])
        link_mesh_obj(f"{name_prefix}_HubFlutes", bm_flutes, mats["chrome"], parent=wheel_root, smooth=True)
    else:
        drum_profile = [
            (0.002, 0.036),
            (0.088, 0.034),
            (0.095, 0.022),
            (0.095, -0.022),
            (0.088, -0.034),
            (0.002, -0.036),
        ]
        build_revolved_mesh(f"{name_prefix}_RearDrum", drum_profile, axis="X", segments=28, mat=mats["alloy_silver"], parent=wheel_root)

    return wheel_root


# =============================================================================
# 2. COMPOUND-CURVED MONOCOQUE CHASSIS (Rounded Legshield, Chrome Trim, Flush Glovebox, Rear Body)
# =============================================================================
def build_monocoque_chassis(mats, parent):
    # --- 2A. FRONT LEGSHIELD + CONTINUOUS CURVED TRANSITION INTO FLOORBOARD ---
    # Generously rounded parabolic top shoulders matching the exact white photo!
    shield_stations = [
        # (y_center, z_center, half_width, front_convexity_dy, edge_roll_dz, top_shoulder_drop)
        (-0.354, 0.896, 0.146, -0.026, 0.000, 0.056),  # Softly arched top crown under headset
        (-0.368, 0.858, 0.194, -0.038, 0.000, 0.024),  # Gracefully rounding upper shoulders
        (-0.400, 0.778, 0.220, -0.047, 0.000, 0.006),  # Upper badge panel
        (-0.440, 0.665, 0.230, -0.050, 0.000, 0.000),  # Mid-upper legshield
        (-0.482, 0.545, 0.234, -0.048, 0.000, 0.000),  # Turn signal level
        (-0.514, 0.418, 0.228, -0.042, 0.000, 0.000),  # Lower legshield
        (-0.506, 0.308, 0.220, -0.028, 0.004, 0.000),  # Footwell bend
        (-0.452, 0.234, 0.216, -0.014, 0.010, 0.000),  # Lower front deck curve
        (-0.355, 0.206, 0.216, -0.005, 0.010, 0.000),  # Front floorboard
        (-0.175, 0.203, 0.218, -0.002, 0.008, 0.000),  # Mid floorboard
        (0.045,  0.203, 0.214, -0.002, 0.008, 0.000),  # Mid-rear floorboard
        (0.220,  0.209, 0.198, -0.002, 0.008, 0.000),  # Rear floorboard taper
        (0.315,  0.236, 0.165,  0.000, 0.008, 0.000),  # Rear heel transition
    ]

    rings = []
    edge_left_pts = []
    edge_right_pts = []
    n_u = 14
    for yc, zc, hw, bulge_y, roll_z, top_drop in shield_stations:
        ring = []
        for i in range(n_u + 1):
            u = -1.0 + 2.0 * (i / float(n_u))
            x = u * hw
            c_factor = math.cos(u * math.pi * 0.5)
            y = yc + bulge_y * c_factor
            z = zc - top_drop * (u * u) + roll_z * (u * u)
            ring.append(Vector((x, y, z)))
        rings.append(ring)
        edge_right_pts.append(ring[0])
        edge_left_pts.append(ring[-1])

    build_loft_obj(
        "Chassis_Legshield_Floorboard",
        rings,
        mats["paint_white"],
        parent=parent,
        closed_u=False,
        subsurf=2,
        solidify=0.010,
    )

    # Sleek thin brushed-aluminum / chrome legshield perimeter edge beading ("lis sayap") matching the real photo!
    top_arc = list(reversed(rings[0]))
    perimeter_pts = list(reversed(edge_left_pts)) + top_arc[1:-1] + edge_right_pts
    build_tube_along_points(
        "Chassis_EdgeBeading", perimeter_pts, radius=0.0052, mat=mats["alloy_silver"], parent=parent, segments=8, cap_ends=True
    )

    # --- 2B. SCULPTED CENTER HORN CAST ("DASI DEPAN") — cleanly spaced above front mudguard! ---
    dasi_stations = [
        (-0.376, 0.896, 0.044, 0.032, 0.016),
        (-0.398, 0.858, 0.048, 0.036, 0.030),
        (-0.440, 0.762, 0.056, 0.042, 0.038),
        (-0.486, 0.654, 0.064, 0.048, 0.042),
        (-0.520, 0.562, 0.069, 0.054, 0.043),
        (-0.536, 0.506, 0.070, 0.055, 0.036),
        (-0.518, 0.488, 0.062, 0.046, 0.010),
    ]
    dasi_rings = []
    for yc, zc, hwb, hwt, prot in dasi_stations:
        ring = [
            Vector((-hwb, yc + 0.008, zc)),
            Vector((-hwt, yc - prot * 0.84, zc)),
            Vector((-hwt * 0.45, yc - prot, zc)),
            Vector((0.0, yc - prot * 1.03, zc)),
            Vector((hwt * 0.45, yc - prot, zc)),
            Vector((hwt, yc - prot * 0.84, zc)),
            Vector((hwb, yc + 0.008, zc)),
        ]
        dasi_rings.append(ring)
    build_loft_obj("Chassis_HornCast_Dasi", dasi_rings, mats["paint_white"], parent=parent, subsurf=2)

    # Dark charcoal slotted horn grille cleanly perched at Z = 0.530 (clear white gap above mudguard!)
    grille_z, grille_y = 0.532, -0.566
    build_rounded_box_obj(
        "HornGrille_Frame",
        size=(0.094, 0.020, 0.054),
        center=(0.0, grille_y, grille_z),
        rot=(math.radians(-21), 0, 0),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.005,
    )
    for gi in range(4):
        build_rounded_box_obj(
            f"HornGrille_Slot_{gi}",
            size=(0.078, 0.010, 0.0055),
            center=(0.0, grille_y - 0.009 - gi * 0.0038, grille_z - 0.017 + gi * 0.011),
            rot=(math.radians(-21), 0, 0),
            mat=mats["dark_steel"],
            parent=parent,
            bevel=0.002,
        )

    # Mid-dasi subtle dark horizontal trim slot
    build_rounded_box_obj(
        "Dasi_MidAccent",
        size=(0.084, 0.012, 0.013),
        center=(0.0, -0.525, 0.654),
        rot=(math.radians(-21), 0, 0),
        mat=mats["dark_steel"],
        parent=parent,
        bevel=0.003,
    )

    # Piaggio hexagonal emblem at top of horn cast
    build_rounded_box_obj(
        "Dasi_PiaggioBezel",
        size=(0.030, 0.008, 0.032),
        center=(0.0, -0.431, 0.860),
        rot=(math.radians(-18), 0, 0),
        mat=mats["chrome"],
        parent=parent,
        bevel=0.004,
    )
    build_uv_quad(
        "Dasi_PiaggioLogo",
        0.025,
        0.027,
        center=(0.0, -0.436, 0.860),
        rot_euler=(math.radians(-18), 0, 0),
        mat=mats["badge_piaggio"],
        parent=parent,
    )

    # --- 2C. FRONT LEGSHIELD BADGES ("VESPA" on right/-X & "P200XE" on left/+X) ---
    build_uv_quad(
        "Legshield_Badge_Vespa",
        0.076,
        0.019,
        center=(-0.130, -0.456, 0.742),
        rot_euler=(math.radians(-21), 0, math.radians(-11)),
        mat=mats["badge_vespa"],
        parent=parent,
    )
    build_uv_quad(
        "Legshield_Badge_P200XE",
        0.106,
        0.024,
        center=(0.132, -0.460, 0.732),
        rot_euler=(math.radians(-21), 0, math.radians(11)),
        mat=mats["badge_p200xe"],
        parent=parent,
    )

    # --- 2D. FLUSH VERTICAL AMBER FRONT TURN SIGNALS (strictly front-mounted — zero back poke-through!) ---
    for side, sname in ((-1.0, "Right"), (1.0, "Left")):
        tx = side * 0.175
        ty = -0.514
        tz = 0.556
        yaw = side * math.radians(14)
        pitch = math.radians(-20)
        build_rounded_box_obj(
            f"FrontTurn_Bezel_{sname}",
            size=(0.056, 0.015, 0.112),
            center=(tx, ty - 0.002, tz),
            rot=(pitch, 0, yaw),
            mat=mats["rubber_black"],
            parent=parent,
            bevel=0.004,
        )
        build_rounded_box_obj(
            f"FrontTurn_Lens_{sname}",
            size=(0.048, 0.020, 0.102),
            center=(tx, ty - 0.010, tz),
            rot=(pitch, 0, yaw),
            mat=mats["amber_lens"],
            parent=parent,
            bevel=0.007,
            segments=3,
        )

    # --- 2E. CENTER SPINE TUNNEL + RIBBED BLACK RUBBER CENTER FLOOR MAT ---
    tunnel_stations = [
        (-0.435, 0.228, 0.080, 0.060),
        (-0.315, 0.206, 0.088, 0.074),
        (-0.075, 0.204, 0.092, 0.076),
        (0.160,  0.207, 0.102, 0.082),
        (0.310,  0.240, 0.125, 0.095),
    ]
    tunnel_rings = []
    for ty, tz, hw, hh in tunnel_stations:
        ring = []
        for i in range(9):
            ang = math.pi * (1.0 - i / 8.0)
            ring.append(Vector((math.cos(ang) * hw, ty, tz + math.sin(ang) * hh)))
        tunnel_rings.append(ring)
    build_loft_obj("Chassis_CenterTunnel", tunnel_rings, mats["paint_white"], parent=parent, subsurf=1)

    mat_rings = []
    for ty, tz, hw, hh in tunnel_stations[:-1]:
        ring = []
        for i in range(7):
            ang = math.pi * (0.82 - 0.64 * (i / 6.0))
            ring.append(Vector((math.cos(ang) * (hw * 0.84), ty, tz + math.sin(ang) * (hh + 0.006))))
        mat_rings.append(ring)
    build_loft_obj("Floor_CenterRubberMat", mat_rings, mats["rubber_black"], parent=parent, subsurf=1, solidify=0.006)

    # --- 2F. 6 PARALLEL ALUMINUM + BLACK RUBBER FLOORBOARD RUNNER STRIPS ("LIS DEK") ---
    for side, sname in ((-1.0, "Right"), (1.0, "Left")):
        for ri, x_off in enumerate((0.112, 0.150, 0.186)):
            y_start = -0.352 + ri * 0.015
            y_end = 0.255 - ri * 0.025
            pts_strip = [
                (side * x_off, y_start, 0.214),
                (side * x_off, (y_start + y_end) * 0.5, 0.211),
                (side * x_off, y_end, 0.216),
            ]
            build_tube_along_points(
                f"FloorRail_Alu_{sname}_{ri}",
                pts_strip,
                radius=0.0085,
                mat=mats["alloy_silver"],
                parent=parent,
                segments=8,
                rx_scale=1.15,
                ry_scale=0.55,
            )
            pts_rub = [(p[0], p[1], p[2] + 0.004) for p in pts_strip]
            build_tube_along_points(
                f"FloorRail_Rub_{sname}_{ri}",
                pts_rub,
                radius=0.0055,
                mat=mats["rubber_black"],
                parent=parent,
                segments=6,
                rx_scale=1.0,
                ry_scale=0.55,
            )

    # Right-side rear foot brake pedal
    build_tube_along_points(
        "RearBrakePedal_Arm",
        [(-0.115, -0.055, 0.205), (-0.135, -0.115, 0.238), (-0.145, -0.145, 0.264)],
        radius=0.0075,
        mat=mats["alloy_silver"],
        parent=parent,
        segments=8,
    )
    build_rounded_box_obj(
        "RearBrakePedal_Pad",
        size=(0.042, 0.030, 0.015),
        center=(-0.148, -0.152, 0.270),
        rot=(math.radians(32), 0, 0),
        mat=mats["rubber_black"],
        parent=parent,
        bevel=0.004,
    )

    # --- 2G. FLUSH SLEEK INNER GLOVEBOX ("LACI DEPAN") SEATED TIGHTLY INTO LEGSHIELD ---
    gb_stations = [
        # (y_front_embedded_in_shield, y_back, z, half_w)
        (-0.392, -0.268, 0.808, 0.162),
        (-0.415, -0.276, 0.752, 0.178),
        (-0.456, -0.322, 0.630, 0.184),
        (-0.494, -0.368, 0.505, 0.176),
        (-0.512, -0.405, 0.418, 0.156),
    ]
    gb_rings = []
    for yf, yb, zc, hw in gb_stations:
        ring = [
            Vector((-hw, yf, zc)),
            Vector((-hw * 0.94, yb + 0.014, zc)),
            Vector((-hw * 0.58, yb, zc)),
            Vector((0.0, yb - 0.005, zc)),
            Vector((hw * 0.58, yb, zc)),
            Vector((hw * 0.94, yb + 0.014, zc)),
            Vector((hw, yf, zc)),
        ]
        gb_rings.append(ring)
    build_loft_obj("Chassis_Glovebox", gb_rings, mats["paint_white"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=1)
    build_rounded_box_obj(
        "Glovebox_LatchButton",
        size=(0.026, 0.020, 0.020),
        center=(0.0, -0.276, 0.774),
        mat=mats["chrome"],
        parent=parent,
        bevel=0.005,
    )
    build_rounded_box_obj(
        "Ignition_Switch",
        size=(0.024, 0.022, 0.024),
        center=(-0.088, -0.274, 0.778),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.005,
    )

    # --- 2H. MAIN REAR MONOCOQUE BODY SHELL & ROUNDED TAIL ---
    rear_stations = [
        (0.220, 0.210, 0.345, 0.152, 0.160, 0.132),
        (0.275, 0.238, 0.565, 0.150, 0.172, 0.145),
        (0.335, 0.295, 0.708, 0.148, 0.178, 0.148),
        (0.470, 0.375, 0.722, 0.146, 0.182, 0.150),
        (0.640, 0.425, 0.718, 0.142, 0.178, 0.146),
        (0.775, 0.430, 0.698, 0.132, 0.162, 0.130),
        (0.855, 0.428, 0.645, 0.114, 0.136, 0.106),
        (0.880, 0.448, 0.592, 0.085, 0.100, 0.078),
    ]
    rear_rings = []
    for y, zb, zt, hwb, hwm, hwt in rear_stations:
        zm = (zb + zt) * 0.52
        ring = [
            Vector((0.0, y, zb)),
            Vector((hwb, y, zb + 0.02)),
            Vector((hwm, y, zm)),
            Vector((hwt, y, zt - 0.02)),
            Vector((0.0, y, zt)),
            Vector((-hwt, y, zt - 0.02)),
            Vector((-hwm, y, zm)),
            Vector((-hwb, y, zb + 0.02)),
        ]
        rear_rings.append(ring)
    build_loft_obj(
        "Chassis_RearMonocoque",
        rear_rings,
        mats["paint_white"],
        parent=parent,
        closed_u=True,
        cap_start=True,
        cap_end=True,
        subsurf=2,
    )

    build_rounded_box_obj(
        "Choke_Knob",
        size=(0.017, 0.026, 0.017),
        center=(0.036, 0.266, 0.618),
        mat=mats["chrome"],
        parent=parent,
        bevel=0.004,
    )
    build_rounded_box_obj(
        "FuelTap_Lever",
        size=(0.020, 0.030, 0.013),
        center=(-0.036, 0.266, 0.608),
        mat=mats["alloy_silver"],
        parent=parent,
        bevel=0.003,
    )


# =============================================================================
# 3. SEAMLESS BULGING SIDE COWLS ("TEPONG") + SMOOTH C-GASKET + CURVED SPARTAN BADGE
# =============================================================================
def build_side_cowls_and_drivetrain(mats, parent):
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        # Inner edge xin = 0.118 sits deep inside rear monocoque -> ZERO dark gap from any angle!
        cowl_stations = [
            # (y, z_bot, z_mid_low, z_shoulder, z_top, x_in, x_bulge, x_shoulder)
            (0.252, 0.355, 0.435, 0.540, 0.612, 0.118, 0.178, 0.170),
            (0.288, 0.320, 0.425, 0.560, 0.655, 0.118, 0.248, 0.228),
            (0.355, 0.296, 0.425, 0.578, 0.684, 0.118, 0.302, 0.278),
            (0.445, 0.294, 0.425, 0.585, 0.692, 0.118, 0.326, 0.298),
            (0.555, 0.304, 0.428, 0.582, 0.685, 0.116, 0.326, 0.296),
            (0.665, 0.330, 0.432, 0.568, 0.662, 0.112, 0.302, 0.274),
            (0.762, 0.366, 0.438, 0.545, 0.620, 0.106, 0.252, 0.228),
            (0.835, 0.402, 0.448, 0.518, 0.568, 0.096, 0.185, 0.168),
            (0.870, 0.432, 0.460, 0.494, 0.522, 0.088, 0.120, 0.112),
        ]

        cowl_rings = []
        for y, zb, zml, zsh, zt, xin, xbg, xsh in cowl_stations:
            ring = [
                Vector((side * xin, y, zb + 0.012)),
                Vector((side * (xin + (xbg - xin) * 0.58), y, zb)),
                Vector((side * (xbg * 0.96), y, zb + (zml - zb) * 0.45)),
                Vector((side * xbg, y, zml)),
                Vector((side * (xbg * 0.99), y, (zml + zsh) * 0.52)),
                Vector((side * xsh, y, zsh)),
                Vector((side * (xin + (xsh - xin) * 0.62), y, zt - 0.014)),
                Vector((side * xin, y, zt)),
            ]
            if side < 0:
                ring.reverse()
            cowl_rings.append(ring)

        build_loft_obj(
            f"Cowl_{sname}",
            cowl_rings,
            mats["paint_white"],
            parent=parent,
            closed_u=False,
            cap_start=True,
            cap_end=True,
            subsurf=2,
            solidify=-0.006,
        )

        # Unbroken, silky-smooth bold black rubber cowl seam gasket ("karet tepong" — full continuous C-arc!)
        gasket_arc = [
            (side * 0.195, 0.348, 0.296),
            (side * 0.192, 0.290, 0.332),
            (side * 0.186, 0.252, 0.405),
            (side * 0.186, 0.248, 0.495),
            (side * 0.184, 0.270, 0.585),
            (side * 0.178, 0.324, 0.658),
            (side * 0.172, 0.410, 0.692),
            (side * 0.168, 0.515, 0.694),
            (side * 0.162, 0.625, 0.674),
            (side * 0.150, 0.728, 0.635),
            (side * 0.132, 0.808, 0.580),
        ]
        build_tube_along_points(
            f"Cowl_Gasket_{sname}",
            gasket_arc,
            radius=0.0118,
            mat=mats["rubber_black"],
            parent=parent,
            segments=10,
            cap_ends=True,
        )

        # Signature horizontal matte-black rubber rub-strip hugging lower-mid side of cowl
        rub_pts = [
            (side * 0.308, 0.388, 0.408),
            (side * 0.330, 0.495, 0.414),
            (side * 0.322, 0.610, 0.420),
            (side * 0.288, 0.720, 0.428),
            (side * 0.232, 0.804, 0.436),
        ]
        build_tube_along_points(
            f"Cowl_RubStrip_{sname}",
            rub_pts,
            radius=0.021,
            mat=mats["rubber_black"],
            parent=parent,
            segments=10,
            rx_scale=0.56,
            ry_scale=1.18,
            cap_ends=True,
        )

        # Smoothly CURVED "SPARTAN 200" badge strip sitting proud & flush on the outer face of the black rub-strip!
        # Left (+X): front(-Y)->rear(+Y) reads L->R; Right (-X): rear(+Y)->front(-Y) reads L->R (flip_u=False for both!)
        badge_spine = [
            (side * 0.335, 0.440, 0.411),
            (side * 0.347, 0.495, 0.414),
            (side * 0.346, 0.555, 0.417),
            (side * 0.337, 0.612, 0.421),
            (side * 0.320, 0.668, 0.425),
        ]
        build_curved_uv_strip(
            f"Cowl_Badge_{sname}",
            badge_spine if side > 0 else list(reversed(badge_spine)),
            height=0.029,
            mat=mats["badge_spartan"],
            parent=parent,
            flip_u=False,
        )

        # Flush integrated amber rear turn signals cleanly tucked into the rear cowl tail corner!
        build_rounded_box_obj(
            f"RearTurn_Bezel_{sname}",
            size=(0.020, 0.054, 0.040),
            center=(side * 0.156, 0.836, 0.450),
            rot=(0.0, 0.0, side * math.radians(-45)),
            mat=mats["rubber_black"],
            parent=parent,
            bevel=0.004,
        )
        build_rounded_box_obj(
            f"RearTurn_Lens_{sname}",
            size=(0.018, 0.046, 0.032),
            center=(side * 0.161, 0.841, 0.450),
            rot=(0.0, 0.0, side * math.radians(-45)),
            mat=mats["amber_lens"],
            parent=parent,
            bevel=0.006,
            segments=3,
        )

    # --- 3B. LEFT (+X) COMPACT MATTE-BLACK SPARE-WHEEL LOWER UNDER-SHROUD ---
    spare_shroud = build_revolved_mesh(
        "Left_SpareWheelShroud",
        [(0.05, -0.028), (0.145, -0.025), (0.164, 0.0), (0.155, 0.028), (0.10, 0.034), (0.05, 0.028)],
        axis="X",
        segments=28,
        mat=mats["rubber_black"],
        parent=parent,
        center=(0.156, 0.540, 0.348),
    )
    spare_shroud.scale = Vector((1.0, 1.04, 0.84))

    # --- 3C. RIGHT (-X) ENGINE COOLING LOUVERS, FAN SHROUD, KICKSTARTER & EXHAUST ---
    for li in range(5):
        build_rounded_box_obj(
            f"EngineLouver_{li}",
            size=(0.012, 0.090, 0.0085),
            center=(-0.308 + li * 0.004, 0.625, 0.342 + li * 0.016),
            rot=(0, 0, math.radians(-10)),
            mat=mats["dark_steel"],
            parent=parent,
            bevel=0.002,
        )

    build_revolved_mesh(
        "Engine_FanShroud",
        [(0.02, -0.042), (0.100, -0.038), (0.110, 0.0), (0.100, 0.038), (0.02, 0.042)],
        axis="X",
        segments=24,
        mat=mats["alloy_silver"],
        parent=parent,
        center=(-0.162, 0.495, 0.292),
    )

    build_tube_along_points(
        "Kickstarter_Arm",
        [(-0.152, 0.430, 0.248), (-0.232, 0.410, 0.235), (-0.254, 0.356, 0.254), (-0.238, 0.308, 0.266)],
        radius=0.009,
        mat=mats["chrome"],
        parent=parent,
        segments=10,
    )
    build_tube_along_points(
        "Kickstarter_Rubber",
        [(-0.240, 0.320, 0.264), (-0.224, 0.272, 0.270)],
        radius=0.0145,
        mat=mats["rubber_black"],
        parent=parent,
        segments=10,
    )

    build_rounded_box_obj(
        "Exhaust_Box",
        size=(0.140, 0.240, 0.084),
        center=(-0.095, 0.562, 0.168),
        rot=(math.radians(6), 0, math.radians(8)),
        mat=mats["dark_steel"],
        parent=parent,
        bevel=0.016,
        segments=2,
    )
    build_tube_along_points(
        "Exhaust_Tailpipe",
        [(-0.085, 0.665, 0.155), (-0.115, 0.770, 0.148), (-0.125, 0.842, 0.152)],
        radius=0.014,
        mat=mats["dark_steel"],
        parent=parent,
        segments=10,
    )


# =============================================================================
# 4. COMPACT DOMED FRONT MUDGUARD + HORIZONTAL RUBBER BUMPER + SINGLE-SIDED FORK
# =============================================================================
def build_front_mudguard_and_fork(mats, parent):
    wy, wz = -0.600, 0.222

    # --- 4A. FULL-BODIED SMOOTHLY DOMED WHITE PRESSED-STEEL FRONT MUDGUARD ---
    fender_rings = []
    crest_pts = []
    n_arc = 15
    n_cross = 12
    for i in range(n_arc + 1):
        t = i / float(n_arc)
        # Compact curved front nose (22 deg) over full crown (90 deg) down rear apron (168 deg)
        theta = math.radians(22.0 + t * 146.0)
        r_crown = 0.268 + 0.020 * math.exp(-((t - 0.16) ** 2) / 0.05) - 0.008 * t
        half_w = 0.092 + 0.032 * math.sin(t * math.pi * 0.86)
        skirt_depth = 0.084 + 0.026 * math.sin(t * math.pi * 0.90)

        dir_y = -math.cos(theta)
        dir_z = math.sin(theta)

        ring = []
        for j in range(n_cross + 1):
            u = -1.0 + 2.0 * (j / float(n_cross))
            x = u * half_w * (1.0 + 0.07 * (u ** 4))
            drop = skirt_depth * (u * u) ** 1.18
            r_local = r_crown - drop
            ring.append(Vector((x, wy + dir_y * r_local, wz + dir_z * r_local)))
        fender_rings.append(ring)

        if 0.06 <= t <= 0.42:
            c_pt = ring[n_cross // 2]
            crest_pts.append(c_pt + Vector((0, dir_y * 0.007, dir_z * 0.007)))

    build_loft_obj(
        "FrontMudguard_Body",
        fender_rings,
        mats["paint_white"],
        parent=parent,
        closed_u=False,
        subsurf=2,
        solidify=-0.006,
    )

    # Sleek black/dark-chrome front mudguard top dorsal crest fin ("jengger spakbor")
    build_tube_along_points(
        "FrontMudguard_CrestFin",
        crest_pts,
        radius=0.009,
        mat=mats["plastic_black"],
        parent=parent,
        segments=8,
        rx_scale=0.62,
        ry_scale=1.12,
        cap_ends=True,
    )

    # Authentic wrap-around black rubber mudguard bumper rail hugging tightly flush along the lower fender rim!
    bumper_pts = [
        (-0.114, wy + 0.145, wz + 0.128),
        (-0.122, wy + 0.048, wz + 0.120),
        (-0.120, wy - 0.068, wz + 0.114),
        (-0.104, wy - 0.176, wz + 0.107),
        (-0.068, wy - 0.242, wz + 0.102),
        (0.0,    wy - 0.262, wz + 0.100),
        (0.068,  wy - 0.242, wz + 0.102),
        (0.104,  wy - 0.176, wz + 0.107),
        (0.120,  wy - 0.068, wz + 0.114),
        (0.122,  wy + 0.048, wz + 0.120),
        (0.114,  wy + 0.145, wz + 0.128),
    ]
    build_tube_along_points(
        "FrontMudguard_RubberBumper",
        bumper_pts,
        radius=0.0115,
        mat=mats["rubber_black"],
        parent=parent,
        segments=10,
        rx_scale=1.12,
        ry_scale=0.86,
        cap_ends=True,
    )

    # Small amber side reflectors cleanly on outer lower mudguard flanks (zero legshield bleed-through!)
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_rounded_box_obj(
            f"Mudguard_Reflector_{sname}",
            size=(0.011, 0.052, 0.017),
            center=(side * 0.118, wy + 0.095, wz + 0.098),
            rot=(math.radians(8), 0, side * math.radians(-8)),
            mat=mats["amber_lens"],
            parent=parent,
            bevel=0.004,
        )

    # --- 4C. FRONT LICENSE PLATE ("SAGA HIKARI") ON CLASSIC FRONT MUDGUARD BRACKET ---
    # Mounted cleanly on twin black steel L-brackets right above the front bumper nose — iconic Indonesian Vespa look,
    # 100% readable from front, front-left 3/4, front-right 3/4 & side without obstructing badges or horn grille!
    fp_y, fp_z = wy - 0.276, wz + 0.162
    fp_pitch = math.radians(-22)
    # Twin matte-black mounting brackets tying plate neatly into front mudguard nose
    for sx in (-0.058, 0.058):
        build_tube_along_points(
            f"FrontPlate_Bracket_{'L' if sx > 0 else 'R'}",
            [(sx, fp_y + 0.088, fp_z - 0.012), (sx, fp_y + 0.042, fp_z - 0.014), (sx, fp_y + 0.008, fp_z - 0.004)],
            radius=0.0055,
            mat=mats["dark_steel"],
            parent=parent,
            segments=6,
        )
    # Beveled matte-black stamped steel plate backing
    build_rounded_box_obj(
        "FrontPlate_Backing",
        size=(0.228, 0.009, 0.094),
        center=(0.0, fp_y + 0.004, fp_z),
        rot=(fp_pitch, 0, 0),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.003,
    )
    # Crisp front UV face reading "SAGA HIKARI"
    build_uv_quad(
        "FrontPlate_SagaHikari",
        0.222,
        0.088,
        center=(0.0, fp_y - 0.0025, fp_z),
        rot_euler=(fp_pitch, 0, 0),
        mat=mats["license_plate"],
        parent=parent,
    )
    # Twin small chrome mounting bolt heads flanking plate
    for sx, bname in ((-0.090, "R"), (0.090, "L")):
        bm_bolt = bmesh.new()
        bmesh.ops.create_uvsphere(bm_bolt, u_segments=8, v_segments=6, radius=0.0042)
        bo = link_mesh_obj(f"FrontPlate_Bolt_{bname}", bm_bolt, mats["chrome"], parent=parent)
        bo.location = Vector((sx, fp_y - 0.007, fp_z + 0.022))

    # --- 4B. SINGLE-SIDED TRAILING-LINK FRONT FORK + HELICAL COIL SHOCK (ON RIGHT -X SIDE) ---
    build_tube_along_points(
        "FrontFork_Column",
        [(0.0, -0.355, 0.900), (-0.015, -0.455, 0.675), (-0.068, -0.545, 0.440), (-0.072, -0.625, 0.245)],
        radius=0.021,
        mat=mats["alloy_silver"],
        parent=parent,
        segments=12,
    )
    build_tube_along_points(
        "FrontFork_SwingArm",
        [(-0.072, -0.625, 0.245), (-0.068, -0.600, 0.222), (-0.032, -0.600, 0.222)],
        radius=0.017,
        mat=mats["alloy_silver"],
        parent=parent,
        segments=10,
    )
    build_tube_along_points(
        "FrontShock_Damper",
        [(-0.078, -0.535, 0.435), (-0.078, -0.578, 0.255)],
        radius=0.013,
        mat=mats["dark_steel"],
        parent=parent,
        segments=10,
    )
    spring_pts = []
    for k in range(32):
        f = k / 31.0
        ang = f * 6.0 * 2.0 * math.pi
        spring_pts.append((-0.078 + math.cos(ang) * 0.021, -0.538 - f * 0.038 + math.sin(ang) * 0.021, 0.415 - f * 0.145))
    build_tube_along_points("FrontShock_Spring", spring_pts, radius=0.0042, mat=mats["chrome"], parent=parent, segments=6)

    # Subtle front brake cable loop tucked beneath front mudguard nose
    build_tube_along_points(
        "FrontBrake_CableLoop",
        [(0.022, -0.525, 0.430), (0.044, -0.768, 0.285), (0.038, -0.752, 0.232), (0.012, -0.640, 0.215)],
        radius=0.004,
        mat=mats["rubber_black"],
        parent=parent,
        segments=6,
    )


# =============================================================================
# 5. HEADSET ("BATOK STANG"), PHOTOREALISTIC RECTANGULAR HEADLIGHT, SPEEDOMETER & V-MIRRORS
# =============================================================================
def build_headset_and_controls(mats, parent):
    hs_stations = [
        (-0.466, 0.916, 1.016, 0.088),
        (-0.446, 0.908, 1.028, 0.118),
        (-0.404, 0.905, 1.036, 0.155),
        (-0.350, 0.914, 1.032, 0.168),
        (-0.298, 0.930, 1.014, 0.132),
        (-0.275, 0.945, 0.990, 0.078),
    ]
    hs_rings = []
    for y, zb, zt, hw in hs_stations:
        zm = (zb + zt) * 0.5
        hs_rings.append([
            Vector((0.0, y, zb)),
            Vector((hw * 0.72, y, zb + 0.008)),
            Vector((hw, y, zm)),
            Vector((hw * 0.78, y, zt - 0.008)),
            Vector((0.0, y, zt)),
            Vector((-hw * 0.78, y, zt - 0.008)),
            Vector((-hw, y, zm)),
            Vector((-hw * 0.72, y, zb + 0.008)),
        ])
    build_loft_obj(
        "Headset_Body", hs_rings, mats["paint_white"], parent=parent, closed_u=True, cap_start=True, cap_end=True, subsurf=2
    )

    build_revolved_mesh(
        "Headset_NeckCollar",
        [(0.045, 0.878), (0.055, 0.896), (0.055, 0.922), (0.045, 0.928)],
        axis="Z",
        segments=24,
        mat=mats["paint_white"],
        parent=parent,
        center=(0.0, -0.365, 0.0),
    )

    # --- 5B. REALISTIC SPARTAN RECTANGULAR HEADLIGHT WITH FLUTED OPTICAL LENS (ZERO BEZEL CLIPPING!) ---
    hl_y, hl_z = -0.470, 0.966
    build_rounded_box_obj(
        "Headlight_ChromeBezel",
        size=(0.174, 0.036, 0.108),
        center=(0.0, hl_y + 0.008, hl_z),
        rot=(0.0, 0.0, 0.0),
        mat=mats["chrome"],
        parent=parent,
        bevel=0.014,
        segments=3,
    )
    # Slightly convex UV-mapped fluted optical glass lens sitting cleanly proud inside the chrome bezel frame
    lens_spine = [
        (-0.075, hl_y - 0.011, hl_z),
        (-0.042, hl_y - 0.017, hl_z),
        (0.0,    hl_y - 0.020, hl_z),
        (0.042,  hl_y - 0.017, hl_z),
        (0.075,  hl_y - 0.011, hl_z),
    ]
    build_curved_uv_strip(
        "Headlight_OpticalLens", lens_spine, height=0.086, mat=mats["headlight_lens"], parent=parent
    )

    # --- 5C. RECESSED TOP SPEEDOMETER INSTRUMENT CLUSTER ---
    build_rounded_box_obj(
        "Speedometer_Bezel",
        size=(0.130, 0.094, 0.015),
        center=(0.0, -0.362, 1.032),
        rot=(math.radians(10), 0, 0),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.005,
    )
    build_uv_quad(
        "Speedometer_Dial",
        0.114,
        0.080,
        center=(0.0, -0.362, 1.040),
        rot_euler=(math.radians(-80), 0, 0),
        mat=mats["speedometer"],
        parent=parent,
    )

    # --- 5D. HANDLEBAR WINGS, RIBBED GRIPS, SWITCH PODS & CURVED CHROME LEVERS ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_tube_along_points(
            f"Handlebar_WhiteSleeve_{sname}",
            [(side * 0.135, -0.370, 0.964), (side * 0.214, -0.348, 0.954)],
            radius=0.025,
            mat=mats["paint_white"],
            parent=parent,
            segments=12,
            radii=[0.027, 0.020],
        )
        build_rounded_box_obj(
            f"SwitchPod_{sname}",
            size=(0.034, 0.042, 0.044),
            center=(side * 0.205, -0.352, 0.954),
            rot=(0, side * math.radians(6), side * math.radians(-14)),
            mat=mats["plastic_black"],
            parent=parent,
            bevel=0.006,
        )
        build_tube_along_points(
            f"Handlebar_Grip_{sname}",
            [(side * 0.216, -0.346, 0.953), (side * 0.338, -0.312, 0.940)],
            radius=0.017,
            mat=mats["rubber_black"],
            parent=parent,
            segments=12,
        )
        lever_pts = [
            (side * 0.195, -0.382, 0.952),
            (side * 0.244, -0.396, 0.948),
            (side * 0.294, -0.384, 0.943),
            (side * 0.334, -0.364, 0.938),
        ]
        build_tube_along_points(
            f"Handlebar_Lever_{sname}",
            lever_pts,
            radius=0.0055,
            mat=mats["chrome"],
            parent=parent,
            segments=8,
            rx_scale=0.65,
            ry_scale=1.35,
        )
        bm_ball = bmesh.new()
        bmesh.ops.create_uvsphere(bm_ball, u_segments=10, v_segments=8, radius=0.009)
        b_obj = link_mesh_obj(f"Handlebar_LeverBall_{sname}", bm_ball, mats["chrome"], parent=parent)
        b_obj.location = Vector(lever_pts[-1])

    # --- 5E. EXACT PHOTO-MATCHED V-ANGLED MATTE-BLACK RECTANGULAR MIRRORS ("SPION") ---
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        build_tube_along_points(
            f"Mirror_Boot_{sname}",
            [(side * 0.118, -0.388, 0.916), (side * 0.130, -0.394, 0.955)],
            radius=0.010,
            mat=mats["rubber_black"],
            parent=parent,
            segments=8,
            radii=[0.011, 0.0075],
        )
        # Authentic shorter V-stance matching the user's photo!
        stalk_pts = [
            (side * 0.128, -0.393, 0.952),
            (side * 0.184, -0.399, 1.052),
            (side * 0.238, -0.399, 1.148),
            (side * 0.250, -0.396, 1.168),
        ]
        build_tube_along_points(
            f"Mirror_Stalk_{sname}", stalk_pts, radius=0.006, mat=mats["plastic_black"], parent=parent, segments=8
        )
        # Classic slightly taller rounded-rectangle black mirror head matching the exact photo proportions!
        m_pos = (side * 0.268, -0.394, 1.196)
        m_rot = (math.radians(-5), side * math.radians(-5), side * math.radians(-16))
        build_rounded_box_obj(
            f"Mirror_Housing_{sname}",
            size=(0.098, 0.028, 0.106),
            center=m_pos,
            rot=m_rot,
            mat=mats["plastic_black"],
            parent=parent,
            bevel=0.016,
            segments=3,
        )
        build_rounded_box_obj(
            f"Mirror_Glass_{sname}",
            size=(0.084, 0.005, 0.090),
            center=(m_pos[0] - side * 0.003, m_pos[1] + 0.013, m_pos[2]),
            rot=m_rot,
            mat=mats["mirror_glass"],
            parent=parent,
            bevel=0.008,
            segments=2,
        )


# =============================================================================
# 6. TAILORED RIBBED BLACK VINYL BENCH SEAT ("JOK SPARTAN" — snug, crisp, ZERO wavy piping!)
# =============================================================================
def build_bench_seat(mats, parent):
    n_len = 16
    n_prof = 14
    seat_rings = []
    piping_left = []
    piping_right = []

    for i in range(n_len + 1):
        t = i / float(n_len)
        y = 0.212 + t * 0.638
        if t < 0.14:
            hw = 0.096 + 0.048 * math.sin((t / 0.14) * math.pi * 0.5)
        elif t > 0.86:
            hw = 0.148 * math.cos(((t - 0.86) / 0.14) * math.pi * 0.42) + 0.022
        else:
            hw = 0.144 + 0.012 * math.sin(((t - 0.14) / 0.72) * math.pi)

        # Lowered slightly so black vinyl skirt hugs white chassis with ZERO air gap!
        z_bot = 0.696 - 0.010 * t
        # Smooth tailored top contour (gentle crown, NO wavy edge bumps!)
        z_top_smooth = 0.834 + 0.010 * math.sin(t * math.pi) + 0.008 * t - 0.020 * max(0.0, 0.10 - t) * 5.0
        # Subtle pleated rib waves ONLY across inner top seating zone (|x| < 0.70 hw)
        pleat_amp = 0.0022 * math.sin(t * 10.0 * math.pi) if (0.12 < t < 0.82) else 0.0

        ring = []
        for j in range(n_prof):
            ang = (2.0 * math.pi * j) / n_prof
            ca = math.cos(ang)
            sa = math.sin(ang)
            sx = math.copysign(abs(ca) ** 0.68, ca) * hw
            sz_norm = math.copysign(abs(sa) ** 0.72, sa)
            sz = (z_bot + z_top_smooth) * 0.5 + sz_norm * ((z_top_smooth - z_bot) * 0.5)
            # Apply subtle quilted ribs strictly to top center cushion surface
            if sa > 0.55 and abs(ca) < 0.72:
                sz += pleat_amp * (1.0 - (abs(ca) / 0.72) ** 2)
            ring.append(Vector((sx, y, sz)))
        seat_rings.append(ring)

        if 0.05 <= t <= 0.93:
            # Smooth crisp piping seated flush right along the tailored upper shoulder seam!
            piping_left.append(Vector((hw * 0.88, y, z_top_smooth - 0.014)))
            piping_right.append(Vector((-hw * 0.88, y, z_top_smooth - 0.014)))

    build_loft_obj(
        "Seat_MainCushion",
        seat_rings,
        mats["seat_vinyl"],
        parent=parent,
        closed_u=True,
        cap_start=True,
        cap_end=True,
        subsurf=2,
    )

    # Dead-smooth tailored perimeter piping cord hugging the upper bevel seam
    front_pipe = [
        piping_right[0],
        Vector((-0.054, 0.218, 0.808)),
        Vector((0.0, 0.215, 0.810)),
        Vector((0.054, 0.218, 0.808)),
        piping_left[0],
    ]
    rear_pipe = [
        piping_left[-1],
        Vector((0.062, 0.844, 0.826)),
        Vector((0.0, 0.848, 0.828)),
        Vector((-0.062, 0.844, 0.826)),
        piping_right[-1],
    ]
    full_pipe = front_pipe + piping_left[1:-1] + rear_pipe + list(reversed(piping_right[1:-1]))
    build_tube_along_points(
        "Seat_PerimeterPiping", full_pipe, radius=0.0052, mat=mats["seat_piping"], parent=parent, segments=8, closed=True
    )

    # Flush passenger grab strap tightly conforming to seat waist (t = 0.50 -> y = 0.531, z_top = 0.844)
    strap_pts = []
    for k in range(13):
        u = -1.0 + 2.0 * (k / 12.0)
        ang = (1.0 - u) * math.pi * 0.5
        ca = math.cos(ang)
        sa = math.sin(ang)
        sx = math.copysign(abs(ca) ** 0.68, ca) * 0.156
        sz = 0.770 + (abs(sa) ** 0.72) * 0.073
        strap_pts.append((sx, 0.531, sz))
    build_tube_along_points(
        "Seat_GrabStrap",
        strap_pts,
        radius=0.011,
        mat=mats["seat_piping"],
        parent=parent,
        segments=8,
        rx_scale=0.32,
        ry_scale=1.22,
    )
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        bm_riv = bmesh.new()
        bmesh.ops.create_uvsphere(bm_riv, u_segments=10, v_segments=8, radius=0.0075)
        r_obj = link_mesh_obj(f"Seat_StrapRivet_{sname}", bm_riv, mats["chrome"], parent=parent)
        r_obj.location = Vector((side * 0.158, 0.531, 0.768))

    build_rounded_box_obj(
        "Seat_RearLatch",
        size=(0.030, 0.020, 0.020),
        center=(0.0, 0.854, 0.758),
        mat=mats["chrome"],
        parent=parent,
        bevel=0.005,
    )


# =============================================================================
# 7. REAR TAIL LIGHT, LICENSE PLATE & RUBBER MUDFLAP
# =============================================================================
def build_rear_tail_assembly(mats, parent):
    build_rounded_box_obj(
        "TailLight_Housing",
        size=(0.136, 0.064, 0.104),
        center=(0.0, 0.880, 0.560),
        rot=(math.radians(10), 0, 0),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.012,
        segments=3,
    )
    build_rounded_box_obj(
        "TailLight_RubyLens",
        size=(0.116, 0.026, 0.072),
        center=(0.0, 0.906, 0.566),
        rot=(math.radians(10), 0, 0),
        mat=mats["red_lens"],
        parent=parent,
        bevel=0.007,
        segments=3,
    )
    build_rounded_box_obj(
        "TailLight_PlateLamp",
        size=(0.086, 0.014, 0.013),
        center=(0.0, 0.898, 0.513),
        rot=(math.radians(10), 0, 0),
        mat=mats["clear_plate_lens"],
        parent=parent,
        bevel=0.003,
    )
    build_rounded_box_obj(
        "RearPlate_Holder",
        size=(0.228, 0.011, 0.094),
        center=(0.0, 0.872, 0.405),
        rot=(math.radians(14), 0, 0),
        mat=mats["plastic_black"],
        parent=parent,
        bevel=0.003,
    )
    build_uv_quad(
        "RearPlate_SagaHikari",
        0.222,
        0.088,
        center=(0.0, 0.880, 0.405),
        rot_euler=(math.radians(-14), 0, math.pi),
        mat=mats["license_plate"],
        parent=parent,
    )
    flap_rings = [
        [Vector((-0.090, 0.835, 0.345)), Vector((0.0, 0.842, 0.345)), Vector((0.090, 0.835, 0.345))],
        [Vector((-0.100, 0.858, 0.235)), Vector((0.0, 0.868, 0.235)), Vector((0.100, 0.858, 0.235))],
        [Vector((-0.106, 0.880, 0.125)), Vector((0.0, 0.892, 0.125)), Vector((0.106, 0.880, 0.125))],
    ]
    build_loft_obj("Rear_RubberMudflap", flap_rings, mats["rubber_black"], parent=parent, subsurf=1, solidify=0.008)


# =============================================================================
# 8. TWIN BRUSHED-SILVER CENTER KICKSTAND ("STANDAR TENGAH")
# =============================================================================
def build_center_stand(mats, parent):
    build_tube_along_points(
        "CenterStand_Crossbar",
        [(-0.145, 0.140, 0.192), (0.145, 0.140, 0.192)],
        radius=0.011,
        mat=mats["alloy_silver"],
        parent=parent,
        segments=10,
    )
    for side, sname in ((1.0, "Left"), (-1.0, "Right")):
        leg_pts = [
            (side * 0.125, 0.140, 0.192),
            (side * 0.156, 0.118, 0.105),
            (side * 0.180, 0.102, 0.022),
        ]
        build_tube_along_points(
            f"CenterStand_Leg_{sname}", leg_pts, radius=0.0115, mat=mats["alloy_silver"], parent=parent, segments=12
        )
        build_rounded_box_obj(
            f"CenterStand_Foot_{sname}",
            size=(0.034, 0.046, 0.026),
            center=(side * 0.182, 0.100, 0.013),
            mat=mats["rubber_black"],
            parent=parent,
            bevel=0.006,
        )
    build_tube_along_points(
        "CenterStand_Tang",
        [(0.166, 0.110, 0.068), (0.214, 0.122, 0.078)],
        radius=0.007,
        mat=mats["alloy_silver"],
        parent=parent,
        segments=8,
    )


# =============================================================================
# FULL ASSEMBLY + FAST STUDIO RENDER PREVIEW + LIGHTWEIGHT GLB EXPORT
# =============================================================================
def build_vespa_spartan_p200xe():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)

    mats = build_materials()
    root = bpy.data.objects.new("Vespa_Spartan_P200XE_White", None)
    bpy.context.collection.objects.link(root)

    build_vespa_wheel("Wheel_Front", (0.0, -0.600, 0.222), mats, root, show_left_hubcap=True)
    build_vespa_wheel("Wheel_Rear", (0.0, 0.635, 0.222), mats, root, show_left_hubcap=False)
    build_monocoque_chassis(mats, root)
    build_side_cowls_and_drivetrain(mats, root)
    build_front_mudguard_and_fork(mats, root)
    build_headset_and_controls(mats, root)
    build_bench_seat(mats, root)
    build_rear_tail_assembly(mats, root)
    build_center_stand(mats, root)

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

    print(f"[VESPA] Built {total_objs} smooth mesh parts, evaluated total = {total_tris:,} triangles.")
    return root


def render_studio_previews(render_dir):
    os.makedirs(render_dir, exist_ok=True)
    scene = bpy.context.scene

    bpy.ops.preferences.addon_enable(module="cycles")
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = 760
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.34, 0.35, 0.37, 1.0)
    bg.inputs["Strength"].default_value = 0.92

    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "_StudioFloor"
    floor_mat = make_pbr_mat("_StudioFloorMat", 0x9C9FA4, roughness=0.72, metallic=0.0)
    floor.data.materials.append(floor_mat)

    def add_area_light(name, loc, target, energy, size, color=(1.0, 0.99, 0.97)):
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
        add_area_light("_KeyLight", (2.6, -2.8, 3.2), (0, 0, 0.58), energy=265, size=2.4),
        add_area_light("_FillLight", (-3.0, -1.8, 2.2), (0, 0, 0.58), energy=145, size=2.8, color=(0.94, 0.97, 1.0)),
        add_area_light("_RimLight", (-0.8, 3.0, 2.6), (0, 0, 0.58), energy=165, size=2.0),
    ]

    cam_data = bpy.data.cameras.new("_StudioCam")
    cam_data.lens = 52.0
    cam_obj = bpy.data.objects.new("_StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    studio_objs.append(cam_obj)

    # Full-frame studio photography views showing complete scooter from tires to mirrors
    views = [
        ("01_front_left_3q.png", (1.95, -2.55, 0.88), (0.02, 0.04, 0.62)),
        ("02_side_right.png",    (-3.05, 0.04, 0.66), (0.0, 0.04, 0.60)),
        ("03_rear_left_3q.png",  (1.90, 2.55, 0.90),  (0.0, 0.08, 0.60)),
        ("04_front_elev.png",    (0.0, -2.95, 0.72),  (0.0, 0.0, 0.62)),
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


def export_vespa_files(glb_path, blend_path):
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[BLEND] Saved {blend_path}")

    # Export clean, lightweight universal GLB (100% compatible everywhere + compact WebP textures)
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
    glb_path = os.path.join(repo_root, "exports", "vespa-spartan-p200xe.glb")
    blend_path = os.path.join(repo_root, "exports", "vespa-spartan-p200xe.blend")

    build_vespa_spartan_p200xe()
    export_vespa_files(glb_path, blend_path)

    if render_dir:
        render_studio_previews(render_dir)


if __name__ == "__main__":
    main()
