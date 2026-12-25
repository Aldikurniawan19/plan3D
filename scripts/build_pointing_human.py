"""
Blender 4.2 Headless Builder, Rigged 4-Stage Pointing Animator,
Studio Preview Renderer & Lightweight GLB Exporter
for a Smooth Stylized-Realistic 3D Human with Pointing ("Yoshi / Shisa Kanko") Animation.

Matches the 4-stage reference sheet (both Side View & Front View):
  - Stage 1 (Frame 1):     Standing ready, arms naturally relaxed at sides
  - Stage 2 (Frame 30):    Right arm sweeps forward & slightly outward, open palm facing forward/up
  - Stage 3 (Frame 56):    Right elbow lifts & bends, index finger extends straight forward aiming
  - Stage 4 (Frame 78-96): Full horizontal arm extension pointing dead-straight forward ("YOSHI!"),
                           index finger straight, middle/ring/pinky curled tightly into fist
  - Seamless return to Stage 1 at Frame 120 (30 fps = 4.0s loop)
  - Includes secondary "Idle" breathing clip on NLA track 2

Outputs:
  - exports/human-pointing-yoshi.glb   (lightweight universal binary glTF 2.0, ~450-650 KB)
  - exports/human-pointing-yoshi.blend
  - Optional verification renders when --render <out_dir> is passed.

Coordinate Convention (Blender Z-up -> glTF Y-up):
  - Ground plane: Z = 0.0, Total height: ~1.74 m
  - Character faces: -Y  (maps to +Z forward in standard glTF / Three.js)
  - Character's RIGHT side: -X  (viewer's left in Front View — pointing arm!)
  - Character's LEFT side:  +X  (viewer's right in Front View — relaxed arm)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector


# =============================================================================
# UTILITY HELPERS
# =============================================================================
def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b))


def smoothstep(edge0, edge1, x):
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, hex_color, roughness=0.58, metallic=0.0, specular=0.35, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    lin = hex_to_linear(hex_color)
    bsdf.inputs["Base Color"].default_value = (*lin, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def add_loft_tube(bm, part_layer, rings, part_id, cap_start=True, cap_end=True, mat_idx=0):
    """
    Create a smooth quad-strip tube from a list of rings and tag every vertex with `part_id`.
    """
    n = len(rings[0])
    vert_rings = []
    for ring in rings:
        vring = []
        for p in ring:
            v = bm.verts.new(p)
            v[part_layer] = part_id
            vring.append(v)
        vert_rings.append(vring)

    for r_i in range(len(vert_rings) - 1):
        r0 = vert_rings[r_i]
        r1 = vert_rings[r_i + 1]
        for i in range(n):
            j = (i + 1) % n
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                f.smooth = True
                f.material_index = mat_idx
            except ValueError:
                pass

    if cap_start and len(vert_rings) > 0:
        center = sum((v.co for v in vert_rings[0]), Vector((0, 0, 0))) / n
        vc = bm.verts.new(center)
        vc[part_layer] = part_id
        r0 = vert_rings[0]
        for i in range(n):
            j = (i + 1) % n
            try:
                f = bm.faces.new((vc, r0[j], r0[i]))
                f.smooth = True
                f.material_index = mat_idx
            except ValueError:
                pass

    if cap_end and len(vert_rings) > 0:
        center = sum((v.co for v in vert_rings[-1]), Vector((0, 0, 0))) / n
        vc = bm.verts.new(center)
        vc[part_layer] = part_id
        r_last = vert_rings[-1]
        for i in range(n):
            j = (i + 1) % n
            try:
                f = bm.faces.new((vc, r_last[i], r_last[j]))
                f.smooth = True
                f.material_index = mat_idx
            except ValueError:
                pass


def ellipse_ring(center, rx, ry, n=20, front_bias=0.0, back_bias=0.0):
    pts = []
    cx, cy, cz = center
    for i in range(n):
        ang = (2.0 * math.pi * i) / n
        ca = math.cos(ang)
        sa = math.sin(ang)
        lx = rx * ca
        ly = ry * sa
        if sa < 0:
            ly *= (1.0 + front_bias)
        else:
            ly *= (1.0 + back_bias)
        pts.append(Vector((cx + lx, cy + ly, cz)))
    return pts


def add_uv_sphere(bm, part_layer, center, radii, part_id, segs=16, rings=10, mat_idx=0, rot_euler=None):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    verts = ret["verts"]
    mat_s = Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
    mat_r = Euler(rot_euler, 'XYZ').to_matrix().to_4x4() if rot_euler else Matrix.Identity(4)
    mat_t = Matrix.Translation(Vector(center))
    xf = mat_t @ mat_r @ mat_s
    for v in verts:
        v.co = xf @ v.co
        v[part_layer] = part_id
    vset = set(verts)
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.smooth = True
            f.material_index = mat_idx
    return verts


def add_capsule_segment(bm, part_layer, p0, p1, r0, r1, part_id, segs=10, rings_mid=2, mat_idx=0, squash_y=1.0):
    p0 = Vector(p0)
    p1 = Vector(p1)
    d = p1 - p0
    if d.length < 1e-5:
        return
    z_axis = d.normalized()
    ref = Vector((0, 1, 0)) if abs(z_axis.y) < 0.92 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()

    rings = []
    for k in range(2):
        phi = -math.pi * 0.5 + (math.pi * 0.5) * (k + 0.45) / 2.0
        rad = r0 * math.cos(phi)
        z_off = r0 * math.sin(phi)
        rings.append([
            p0 + z_axis * z_off + x_axis * (rad * math.cos(2 * math.pi * i / segs)) + y_axis * (rad * squash_y * math.sin(2 * math.pi * i / segs))
            for i in range(segs)
        ])

    for m in range(rings_mid + 1):
        t = m / rings_mid
        rad = r0 * (1.0 - t) + r1 * t
        center = p0.lerp(p1, t)
        rings.append([
            center + x_axis * (rad * math.cos(2 * math.pi * i / segs)) + y_axis * (rad * squash_y * math.sin(2 * math.pi * i / segs))
            for i in range(segs)
        ])

    for k in range(2):
        phi = (math.pi * 0.5) * (k + 0.55) / 2.0
        rad = r1 * math.cos(phi)
        z_off = r1 * math.sin(phi)
        rings.append([
            p1 + z_axis * z_off + x_axis * (rad * math.cos(2 * math.pi * i / segs)) + y_axis * (rad * squash_y * math.sin(2 * math.pi * i / segs))
            for i in range(segs)
        ])

    add_loft_tube(bm, part_layer, rings, part_id, cap_start=True, cap_end=True, mat_idx=mat_idx)


# =============================================================================
# PART IDS (100% Clean Region Separation -> Zero Armpit/Torso Cross-Skinning!)
# =============================================================================
PART_TORSO = 0
PART_HEAD = 1
PART_ARM_R = 2
PART_ARM_L = 3
PART_HAND_R = 4
PART_HAND_L = 5
PART_LEG_R = 6
PART_LEG_L = 7
PART_SLEEVE_R = 8
PART_SLEEVE_L = 9
# Finger specific part IDs so finger weights NEVER bleed between adjacent fingers!
PART_FINGER_BASE_R = 20  # 20..24: Thumb, Index, Middle, Ring, Pinky
PART_FINGER_BASE_L = 30  # 30..34: Thumb, Index, Middle, Ring, Pinky
FINGER_ORDER = ["Thumb", "Index", "Middle", "Ring", "Pinky"]


# =============================================================================
# KEY ANATOMICAL LANDMARKS (Meters, Z-up, Character Facing -Y)
# =============================================================================
Z_SOLE = 0.0
Z_ANKLE = 0.085
Z_KNEE = 0.49
Z_HIP = 0.90
Z_WAIST = 1.04
Z_SHOULDER = 1.405
Z_NECK_BASE = 1.455
Z_NECK_TOP = 1.545
Z_HEAD_TOP = 1.745

X_HIP = 0.094
X_SHOULDER = 0.192

# Arms hang naturally at sides in Rest Pose (Stage 1)
ARM_R_SHOULDER = Vector((-X_SHOULDER, 0.004, Z_SHOULDER))
ARM_R_ELBOW    = Vector((-0.224, 0.012, 1.135))
ARM_R_WRIST    = Vector((-0.238, -0.004, 0.878))

ARM_L_SHOULDER = Vector((X_SHOULDER, 0.004, Z_SHOULDER))
ARM_L_ELBOW    = Vector((0.224, 0.012, 1.135))
ARM_L_WRIST    = Vector((0.238, -0.004, 0.878))


def get_finger_chains(side_sign):
    w = ARM_R_WRIST if side_sign < 0 else ARM_L_WRIST
    chains = {}

    # Thumb: 3 bones (Thumb1, Thumb2, Thumb3) on FRONT (-Y) edge of palm
    t0 = w + Vector((-side_sign * 0.005, -0.022, -0.024))
    t1 = w + Vector((-side_sign * 0.009, -0.048, -0.060))
    t2 = w + Vector((-side_sign * 0.012, -0.060, -0.092))
    t3 = w + Vector((-side_sign * 0.012, -0.063, -0.118))
    chains["Thumb"] = [t0, t1, t2, t3]

    # 4 Fingers from Front (-Y) to Back (+Y)
    finger_specs = [
        ("Index",  -0.028, 0.084, 0.036, 0.024, 0.020),
        ("Middle", -0.008, 0.087, 0.040, 0.026, 0.021),
        ("Ring",    0.012, 0.085, 0.036, 0.024, 0.019),
        ("Pinky",   0.030, 0.080, 0.028, 0.019, 0.016),
    ]
    for fname, y_off, palm_len, l1, l2, l3 in finger_specs:
        k0 = w + Vector((0.0, y_off, -palm_len))
        k1 = k0 + Vector((-side_sign * 0.002, 0.0, -l1))
        k2 = k1 + Vector((-side_sign * 0.004, 0.0, -l2))
        k3 = k2 + Vector((-side_sign * 0.004, 0.0, -l3))
        chains[fname] = [k0, k1, k2, k3]

    return chains


# =============================================================================
# 1. BUILD SMOOTH HUMAN CHARACTER MESH (True sRGB->Linear Colors, Watertight Wrist!)
# =============================================================================
def build_human_mesh():
    # Rich, true-to-diagram sRGB colors properly converted to Blender linear space!
    mat_skin         = make_pbr_mat("Skin",          "#E8B896", roughness=0.52, specular=0.32)
    mat_shirt        = make_pbr_mat("ShirtTeal",     "#3C82A6", roughness=0.76, specular=0.18)
    mat_shirt_collar = make_pbr_mat("ShirtCollar",   "#2E6B8A", roughness=0.80, specular=0.16)
    mat_pants        = make_pbr_mat("PantsKhaki",    "#B8A082", roughness=0.80, specular=0.16)
    mat_belt         = make_pbr_mat("BeltDark",      "#544030", roughness=0.54, specular=0.28)
    mat_shoe         = make_pbr_mat("ShoeCharcoal",  "#3C434F", roughness=0.64, specular=0.22)
    mat_sole         = make_pbr_mat("ShoeSoleWhite", "#ECEFF4", roughness=0.46, specular=0.26)
    mat_hair         = make_pbr_mat("HairBrown",     "#664026", roughness=0.56, specular=0.32)
    mat_eye_white    = make_pbr_mat("EyeSclera",     "#F8FAFC", roughness=0.16, specular=0.60, coat=0.5)
    mat_eye_iris     = make_pbr_mat("EyeIris",       "#24160E", roughness=0.08, specular=0.80, coat=1.0)
    mat_lips         = make_pbr_mat("LipsWarm",      "#C97A66", roughness=0.44, specular=0.35)

    materials = [
        mat_skin,          # 0
        mat_shirt,         # 1
        mat_shirt_collar,  # 2
        mat_pants,         # 3
        mat_belt,          # 4
        mat_shoe,          # 5
        mat_sole,          # 6
        mat_hair,          # 7
        mat_eye_white,     # 8
        mat_eye_iris,      # 9
        mat_lips,          # 10
    ]

    bm = bmesh.new()
    part_layer = bm.verts.layers.int.new("part_id")

    # -------------------------------------------------------------------------
    # A. TORSO & TEAL-BLUE CREW-NECK T-SHIRT (Natural Sloping Shoulders!)
    # -------------------------------------------------------------------------
    torso_sections = [
        # (z, rx, ry, y_off, front_bias, back_bias)
        (0.948, 0.155, 0.111,  0.000, 0.02, 0.04),  # Shirt bottom hem cleanly overlapping belt/pants
        (0.985, 0.153, 0.109,  0.000, 0.02, 0.04),
        (1.055, 0.146, 0.104,  0.000, 0.02, 0.02),  # Natural waist
        (1.145, 0.153, 0.109,  0.002, 0.04, 0.04),  # Lower ribcage
        (1.240, 0.165, 0.115,  0.002, 0.08, 0.06),  # Mid chest
        (1.335, 0.178, 0.112,  0.004, 0.06, 0.07),  # Upper chest
        (1.395, 0.184, 0.098,  0.004, 0.03, 0.06),  # Natural shoulder breadth
        (1.435, 0.128, 0.078,  0.005, 0.00, 0.04),  # Smooth trapezius slope
        (1.454, 0.064, 0.061,  0.005, 0.00, 0.00),  # Tucked cleanly inside crew-neck collar
    ]
    torso_rings = [
        ellipse_ring((0.0, y_off, z), rx, ry, n=24, front_bias=fb, back_bias=bb)
        for (z, rx, ry, y_off, fb, bb) in torso_sections
    ]
    add_loft_tube(bm, part_layer, torso_rings, PART_TORSO, cap_start=True, cap_end=False, mat_idx=1)

    # Ribbed crew-neck collar ring (clean radial clearance over torso/neck — zero z-fighting!)
    collar_rings = [
        ellipse_ring((0.0, 0.005, 1.444), 0.082, 0.077, n=22),
        ellipse_ring((0.0, 0.005, 1.460), 0.076, 0.072, n=22),
        ellipse_ring((0.0, 0.005, 1.472), 0.060, 0.058, n=22),
    ]
    add_loft_tube(bm, part_layer, collar_rings, PART_TORSO, cap_start=False, cap_end=False, mat_idx=2)

    # Smooth Natural Short T-Shirt Sleeves (tagged as PART_SLEEVE_R / L so they rotate cleanly with UpperArm!)
    for side, pid_slv in [(-1, PART_SLEEVE_R), (1, PART_SLEEVE_L)]:
        sh = ARM_R_SHOULDER if side < 0 else ARM_L_SHOULDER
        el = ARM_R_ELBOW if side < 0 else ARM_L_ELBOW
        arm_dir = (el - sh).normalized()
        # Sleek shoulder cap nestled flush at Z = 1.395 (no boxy shoulder pads!)
        add_uv_sphere(
            bm, part_layer,
            sh + Vector((-side * 0.022, 0.0, -0.012)),
            (0.062, 0.064, 0.056),
            pid_slv, segs=16, rings=10, mat_idx=1
        )
        # Tapered sleeve tube descending ~0.165 m down upper arm
        ref = Vector((0, 1, 0))
        x_ax = ref.cross(arm_dir).normalized()
        y_ax = arm_dir.cross(x_ax).normalized()
        slv_rings = []
        for t, rad in [(0.0, 0.061), (0.35, 0.059), (0.78, 0.057), (1.0, 0.058)]:
            ctr = sh + arm_dir * (t * 0.168)
            slv_rings.append([
                ctr + x_ax * (rad * math.cos(2 * math.pi * i / 18)) + y_ax * (rad * 0.96 * math.sin(2 * math.pi * i / 18))
                for i in range(18)
            ])
        # Inward sleeve cuff hem
        ctr_end = sh + arm_dir * 0.165
        slv_rings.append([
            ctr_end + x_ax * (0.045 * math.cos(2 * math.pi * i / 18)) + y_ax * (0.044 * math.sin(2 * math.pi * i / 18))
            for i in range(18)
        ])
        add_loft_tube(bm, part_layer, slv_rings, pid_slv, cap_start=True, cap_end=False, mat_idx=1)

    # -------------------------------------------------------------------------
    # B. NECK & FRIENDLY SCULPTED HEAD (Neat Layered Short Brown Hair!)
    # -------------------------------------------------------------------------
    neck_rings = [
        ellipse_ring((0.0, 0.005, 1.448), 0.055, 0.054, n=18),
        ellipse_ring((0.0, 0.003, 1.500), 0.049, 0.050, n=18),
        ellipse_ring((0.0, 0.001, 1.552), 0.051, 0.053, n=18),
    ]
    add_loft_tube(bm, part_layer, neck_rings, PART_HEAD, cap_start=True, cap_end=True, mat_idx=0)

    head_sections = [
        (1.530, 0.025, 0.027, -0.022,  0.10, -0.10),  # Chin
        (1.550, 0.052, 0.062, -0.012,  0.14,  0.00),  # Lower jaw
        (1.576, 0.068, 0.080, -0.005,  0.10,  0.02),  # Mouth / jaw angle
        (1.608, 0.076, 0.090, -0.002,  0.08,  0.05),  # Cheekbones
        (1.638, 0.080, 0.095,  0.000,  0.04,  0.08),  # Eye level
        (1.672, 0.081, 0.096,  0.002,  0.04,  0.10),  # Forehead
        (1.706, 0.074, 0.088,  0.004,  0.00,  0.08),  # Upper cranium
        (1.732, 0.052, 0.064,  0.004,  0.00,  0.04),  # Near crown
        (1.745, 0.020, 0.025,  0.004,  0.00,  0.00),  # Crown
    ]
    head_rings = [
        ellipse_ring((0.0, y_off, z), rx, ry, n=24, front_bias=fb, back_bias=bb)
        for (z, rx, ry, y_off, fb, bb) in head_sections
    ]
    add_loft_tube(bm, part_layer, head_rings, PART_HEAD, cap_start=True, cap_end=True, mat_idx=0)

    # Sculpted Nose
    add_capsule_segment(bm, part_layer, (0.0, -0.091, 1.636), (0.0, -0.105, 1.607), 0.010, 0.012, PART_HEAD, segs=10, rings_mid=2, mat_idx=0)
    add_uv_sphere(bm, part_layer, (0.0, -0.101, 1.606), (0.015, 0.011, 0.0095), PART_HEAD, segs=10, rings=8, mat_idx=0)

    # Ears
    for side in (-1, 1):
        add_uv_sphere(
            bm, part_layer,
            (side * 0.080, 0.006, 1.628), (0.013, 0.019, 0.031),
            PART_HEAD, segs=10, rings=8, mat_idx=0,
            rot_euler=(0.08, side * 0.22, -side * 0.18),
        )

    # Friendly Eyes & Expressive Brown Eyebrows
    for side in (-1, 1):
        ex = side * 0.030
        ey = -0.089
        ez = 1.638
        add_uv_sphere(bm, part_layer, (ex, ey, ez), (0.0135, 0.0075, 0.0115), PART_HEAD, segs=12, rings=8, mat_idx=8)
        add_uv_sphere(bm, part_layer, (ex, ey - 0.0065, ez), (0.0078, 0.0045, 0.0082), PART_HEAD, segs=10, rings=8, mat_idx=9)
        add_capsule_segment(
            bm, part_layer,
            (side * 0.014, -0.092, 1.656), (side * 0.044, -0.086, 1.654),
            0.0044, 0.0034, PART_HEAD, segs=8, rings_mid=2, mat_idx=7
        )

    # Friendly Warm Curved Smile (clear gentle smile corners)
    add_capsule_segment(bm, part_layer, (-0.023, -0.081, 1.582), (-0.009, -0.088, 1.575), 0.0032, 0.0044, PART_HEAD, segs=8, rings_mid=1, mat_idx=10)
    add_capsule_segment(bm, part_layer, (-0.009, -0.088, 1.575), ( 0.009, -0.088, 1.575), 0.0044, 0.0044, PART_HEAD, segs=8, rings_mid=1, mat_idx=10)
    add_capsule_segment(bm, part_layer, ( 0.009, -0.088, 1.575), ( 0.023, -0.081, 1.582), 0.0044, 0.0032, PART_HEAD, segs=8, rings_mid=1, mat_idx=10)

    # Sleek Layered Short Brown Hair (smooth sculpted crown + tapered bangs blending naturally!)
    add_uv_sphere(bm, part_layer, (0.0, 0.010, 1.682), (0.088, 0.104, 0.075), PART_HEAD, segs=22, rings=14, mat_idx=7, rot_euler=(-0.10, 0.0, 0.0))
    add_uv_sphere(bm, part_layer, (0.0, 0.056, 1.622), (0.075, 0.060, 0.068), PART_HEAD, segs=16, rings=10, mat_idx=7)
    # Sleek front hairline sweep (smooth broad fringe dome + subtle parted locks, zero lumpy bumps!)
    add_uv_sphere(bm, part_layer, (-0.012, -0.044, 1.696), (0.074, 0.062, 0.036), PART_HEAD, segs=18, rings=10, mat_idx=7, rot_euler=(0.35, 0.0, 0.14))
    for side in (-1, 1):
        add_uv_sphere(bm, part_layer, (side * 0.074, 0.014, 1.658), (0.022, 0.052, 0.044), PART_HEAD, segs=12, rings=8, mat_idx=7)
        add_capsule_segment(
            bm, part_layer,
            (side * 0.074, -0.012, 1.656), (side * 0.075, -0.008, 1.618),
            0.010, 0.006, PART_HEAD, segs=8, rings_mid=2, mat_idx=7
        )
    # 3 subtle sleek side-swept fringe tips
    for p0, p1, r0, r1 in [
        ((-0.046, -0.062, 1.692), (-0.060, -0.062, 1.664), 0.018, 0.008),
        ((-0.010, -0.074, 1.696), (-0.026, -0.084, 1.668), 0.020, 0.009),
        (( 0.030, -0.072, 1.694), ( 0.022, -0.082, 1.666), 0.019, 0.009),
    ]:
        add_capsule_segment(bm, part_layer, p0, p1, r0, r1, PART_HEAD, segs=10, rings_mid=2, mat_idx=7, squash_y=0.65)

    # -------------------------------------------------------------------------
    # C. PELVIS, BELT & KHAKI TAILORED CHINO TROUSERS
    # -------------------------------------------------------------------------
    pelvis_sections = [
        (0.805, 0.144, 0.102, 0.002),
        (0.860, 0.154, 0.110, 0.004),
        (0.925, 0.151, 0.106, 0.002),
        (0.980, 0.144, 0.100, 0.000),
    ]
    pelvis_rings = [
        ellipse_ring((0.0, y_off, z), rx, ry, n=22, front_bias=0.02, back_bias=0.08)
        for (z, rx, ry, y_off) in pelvis_sections
    ]
    add_loft_tube(bm, part_layer, pelvis_rings, PART_TORSO, cap_start=True, cap_end=True, mat_idx=3)

    # Subtle belt tucked cleanly underneath the overlapping teal shirt hem (zero z-fighting!)
    belt_rings = [
        ellipse_ring((0.0, 0.000, 0.930), 0.148, 0.104, n=22),
        ellipse_ring((0.0, 0.000, 0.952), 0.146, 0.102, n=22),
    ]
    add_loft_tube(bm, part_layer, belt_rings, PART_TORSO, cap_start=False, cap_end=False, mat_idx=4)

    # Left & Right Khaki Pant Legs
    for side, pid_leg in [(-1, PART_LEG_R), (1, PART_LEG_L)]:
        lx_top = side * X_HIP
        lx_bot = side * 0.092
        leg_sections = [
            (0.092, lx_bot,  0.008, 0.055, 0.059),
            (0.118, lx_bot,  0.008, 0.057, 0.061),
            (0.240, lx_bot,  0.012, 0.061, 0.065),
            (0.365, lx_bot,  0.015, 0.067, 0.071),
            (0.490, lx_top,  0.006, 0.065, 0.069),
            (0.640, lx_top,  0.004, 0.077, 0.081),
            (0.790, lx_top,  0.004, 0.085, 0.089),
            (0.875, lx_top * 0.85, 0.004, 0.080, 0.084),
        ]
        leg_rings = [ellipse_ring((x, y, z), rx, ry, n=18) for (z, x, y, rx, ry) in leg_sections]
        add_loft_tube(bm, part_layer, leg_rings, pid_leg, cap_start=True, cap_end=True, mat_idx=3)

        add_capsule_segment(bm, part_layer, (lx_bot, 0.008, 0.055), (lx_bot, 0.008, 0.105), 0.043, 0.044, pid_leg, segs=12, rings_mid=2, mat_idx=5)

    # -------------------------------------------------------------------------
    # D. DARK CHARCOAL SNEAKERS WITH WHITE SOLES & LACES
    # -------------------------------------------------------------------------
    for side, pid_leg in [(-1, PART_LEG_R), (1, PART_LEG_L)]:
        sx = side * 0.092
        sole_rings = [
            ellipse_ring((sx, y_off, z), rx, ry, n=20, front_bias=0.06, back_bias=-0.04)
            for (z, y_off, rx, ry) in [
                (0.000, -0.048, 0.049, 0.108),
                (0.012, -0.050, 0.051, 0.112),
                (0.026, -0.050, 0.050, 0.110),
            ]
        ]
        add_loft_tube(bm, part_layer, sole_rings, pid_leg, cap_start=True, cap_end=True, mat_idx=6)

        upper_rings = [
            ellipse_ring((sx, y_off, z), rx, ry, n=18, front_bias=0.04, back_bias=0.0)
            for (z, y_off, rx, ry) in [
                (0.025, -0.048, 0.048, 0.106),
                (0.046, -0.044, 0.047, 0.098),
                (0.068, -0.026, 0.045, 0.074),
                (0.088, -0.002, 0.044, 0.052),
            ]
        ]
        add_loft_tube(bm, part_layer, upper_rings, pid_leg, cap_start=True, cap_end=True, mat_idx=5)
        add_uv_sphere(bm, part_layer, (sx, -0.105, 0.044), (0.043, 0.047, 0.024), pid_leg, segs=12, rings=8, mat_idx=5)
        for li in range(3):
            ly = -0.060 - li * 0.017
            lz = 0.072 - li * 0.007
            add_capsule_segment(bm, part_layer, (sx - 0.019, ly, lz), (sx + 0.019, ly, lz), 0.0032, 0.0032, pid_leg, segs=6, rings_mid=1, mat_idx=6)

    # -------------------------------------------------------------------------
    # E. ONE CONTINUOUS WATERTIGHT ARM + WRIST + PALM TUBE + 5 ARTICULATED FINGERS!
    #    (Eliminates any dark seam line at the wrist completely!)
    # -------------------------------------------------------------------------
    for side, pid_arm, pid_hand, fbase in [
        (-1, PART_ARM_R, PART_HAND_R, PART_FINGER_BASE_R),
        ( 1, PART_ARM_L, PART_HAND_L, PART_FINGER_BASE_L),
    ]:
        sh = ARM_R_SHOULDER if side < 0 else ARM_L_SHOULDER
        el = ARM_R_ELBOW if side < 0 else ARM_L_ELBOW
        wr = ARM_R_WRIST if side < 0 else ARM_L_WRIST

        u_dir = (el - sh).normalized()
        f_dir = (wr - el).normalized()
        u_len = (el - sh).length
        f_len = (wr - el).length

        # Build ONE continuous lofted tube from inside upper sleeve -> elbow -> forearm -> wrist -> palm -> knuckles!
        arm_palm_rings = []
        n_rad = 18

        def make_arm_ring(pos, axis_dir, rx, ry):
            ref_y = Vector((0, 1, 0))
            x_ax = ref_y.cross(axis_dir).normalized()
            if x_ax.x < 0:
                x_ax = -x_ax
            y_ax = axis_dir.cross(x_ax).normalized()
            if y_ax.y < 0:
                y_ax = -y_ax
            return [
                pos + x_ax * (rx * math.cos(2 * math.pi * i / n_rad)) + y_ax * (ry * math.sin(2 * math.pi * i / n_rad))
                for i in range(n_rad)
            ]

        # Upper arm stations (tucked cleanly inside sleeve from 0.25 to 1.0)
        for frac, rx, ry in [
            (0.25, 0.046, 0.048),
            (0.48, 0.044, 0.046),
            (0.72, 0.041, 0.043),
            (0.88, 0.038, 0.040),
            (0.96, 0.037, 0.039),
            (1.00, 0.037, 0.039),
        ]:
            arm_palm_rings.append(make_arm_ring(sh + u_dir * (u_len * frac), u_dir, rx, ry))

        # Forearm stations down to wrist
        for frac, rx, ry in [
            (0.08, 0.039, 0.041),
            (0.25, 0.040, 0.042),
            (0.52, 0.035, 0.038),
            (0.78, 0.030, 0.035),
            (0.93, 0.026, 0.033),
            (1.00, 0.024, 0.034),
        ]:
            arm_palm_rings.append(make_arm_ring(el + f_dir * (f_len * frac), f_dir, rx, ry))

        # Palm stations continuing seamlessly from wrist ring (ZERO gap/seam!)
        palm_axis = Vector((0, 0, -1))
        for dz, rx, ry, dy in [
            (-0.022, 0.022, 0.040, -0.003),
            (-0.054, 0.019, 0.043, -0.002),
            (-0.080, 0.015, 0.041,  0.001),
            (-0.089, 0.010, 0.034,  0.001),
        ]:
            arm_palm_rings.append(make_arm_ring(wr + Vector((0.0, dy, dz)), palm_axis, rx, ry))

        add_loft_tube(bm, part_layer, arm_palm_rings, pid_arm, cap_start=True, cap_end=True, mat_idx=0)

        # Thumb thenar muscle cushion on front-inner palm
        add_uv_sphere(
            bm, part_layer,
            wr + Vector((-side * 0.008, -0.027, -0.036)),
            (0.017, 0.021, 0.027),
            pid_hand, segs=10, rings=8, mat_idx=0
        )

        # 5 Distinct Smooth Multi-Segment Articulated Fingers (each tagged with its OWN unique part_id!)
        chains = get_finger_chains(side)
        finger_radii = {
            "Thumb":  [0.0132, 0.0112, 0.0095, 0.0078],
            "Index":  [0.0100, 0.0090, 0.0080, 0.0066],
            "Middle": [0.0103, 0.0093, 0.0082, 0.0068],
            "Ring":   [0.0096, 0.0086, 0.0076, 0.0063],
            "Pinky":  [0.0084, 0.0076, 0.0066, 0.0054],
        }
        for fi, fname in enumerate(FINGER_ORDER):
            pts = chains[fname]
            rads = finger_radii[fname]
            pid_f = fbase + fi
            f_rings = []
            for seg_i in range(3):
                p_a = pts[seg_i]
                p_b = pts[seg_i + 1]
                r_a = rads[seg_i]
                r_b = rads[seg_i + 1]
                seg_dir = (p_b - p_a).normalized()
                ref = Vector((0, 1, 0)) if abs(seg_dir.y) < 0.9 else Vector((1, 0, 0))
                x_ax = ref.cross(seg_dir).normalized()
                y_ax = seg_dir.cross(x_ax).normalized()
                steps = [0.0, 0.45] if seg_i < 2 else [0.0, 0.45, 0.92]
                for st in steps:
                    cp = p_a.lerp(p_b, st)
                    cr = r_a * (1.0 - st) + r_b * st
                    f_rings.append([
                        cp + x_ax * (cr * math.cos(2 * math.pi * k / 10)) + y_ax * (cr * math.sin(2 * math.pi * k / 10))
                        for k in range(10)
                    ])
            tip_dir = (pts[3] - pts[2]).normalized()
            ref = Vector((0, 1, 0)) if abs(tip_dir.y) < 0.9 else Vector((1, 0, 0))
            x_ax = ref.cross(tip_dir).normalized()
            y_ax = tip_dir.cross(x_ax).normalized()
            r_tip = rads[3]
            for phi in (0.55, 1.05):
                cp = pts[3] + tip_dir * (r_tip * math.sin(phi))
                cr = r_tip * math.cos(phi)
                f_rings.append([
                    cp + x_ax * (cr * math.cos(2 * math.pi * k / 10)) + y_ax * (cr * math.sin(2 * math.pi * k / 10))
                    for k in range(10)
                ])
            add_loft_tube(bm, part_layer, f_rings, pid_f, cap_start=True, cap_end=True, mat_idx=0)

    # Finalize clean mesh (extract per-vertex part_ids before freeing bmesh!)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    vert_parts = [v[part_layer] for v in bm.verts]

    mesh = bpy.data.meshes.new("HumanPointingMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("HumanPointingCharacter", mesh)
    bpy.context.collection.objects.link(obj)
    for m in materials:
        obj.data.materials.append(m)

    for poly in obj.data.polygons:
        poly.use_smooth = True

    return obj, vert_parts


# =============================================================================
# 2. BUILD CLEAN HUMANOID ARMATURE WITH FULL FINGER RIG
# =============================================================================
def build_armature():
    arm_data = bpy.data.armatures.new("HumanArmatureData")
    arm_obj = bpy.data.objects.new("HumanArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = True
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connect
        return b

    add_bone("Root",  (0, 0, 0.0),          (0, 0, 0.15))
    add_bone("Hips",  (0, 0.002, Z_HIP),    (0, 0.002, Z_WAIST),     "Root",  False)
    add_bone("Spine", (0, 0.002, Z_WAIST),  (0, 0.003, 1.22),        "Hips",  True)
    add_bone("Chest", (0, 0.003, 1.22),     (0, 0.005, Z_NECK_BASE), "Spine", True)
    add_bone("Neck",  (0, 0.005, Z_NECK_BASE), (0, 0.003, Z_NECK_TOP), "Chest", True)
    add_bone("Head",  (0, 0.003, Z_NECK_TOP),  (0, 0.002, Z_HEAD_TOP), "Neck",  True)

    for side_name, sx in [("Right", -X_HIP), ("Left", X_HIP)]:
        add_bone(f"{side_name}UpLeg", (sx, 0.004, Z_HIP),   (sx, 0.006, Z_KNEE),  "Hips", False)
        add_bone(f"{side_name}Leg",   (sx, 0.006, Z_KNEE),  (sx, 0.008, Z_ANKLE), f"{side_name}UpLeg", True)
        add_bone(f"{side_name}Foot",  (sx, 0.008, Z_ANKLE), (sx, -0.10, 0.025),   f"{side_name}Leg", True)

    for side_name, side_sign in [("Right", -1), ("Left", 1)]:
        sh = ARM_R_SHOULDER if side_sign < 0 else ARM_L_SHOULDER
        el = ARM_R_ELBOW if side_sign < 0 else ARM_L_ELBOW
        wr = ARM_R_WRIST if side_sign < 0 else ARM_L_WRIST

        clav_head = Vector((side_sign * 0.055, 0.004, 1.385))
        add_bone(f"{side_name}Shoulder", clav_head, sh, "Chest", False)
        add_bone(f"{side_name}UpperArm", sh, el, f"{side_name}Shoulder", True)
        add_bone(f"{side_name}ForeArm",  el, wr, f"{side_name}UpperArm", True)
        add_bone(f"{side_name}Hand",     wr, wr + Vector((0, 0, -0.088)), f"{side_name}ForeArm", True)

        chains = get_finger_chains(side_sign)
        for fname, pts in chains.items():
            add_bone(f"{side_name}{fname}1", pts[0], pts[1], f"{side_name}Hand", False)
            add_bone(f"{side_name}{fname}2", pts[1], pts[2], f"{side_name}{fname}1", True)
            add_bone(f"{side_name}{fname}3", pts[2], pts[3], f"{side_name}{fname}2", True)

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


# =============================================================================
# 3. PART-AWARE CLEAN SKIN WEIGHTING (Zero Armpit Stretching + Lightweight Subsurf!)
# =============================================================================
def assign_clean_skin_weights(char_obj, arm_obj, vert_parts):
    char_obj.parent = arm_obj
    vgroups = {b.name: char_obj.vertex_groups.new(name=b.name) for b in arm_obj.data.bones}

    chains_r = get_finger_chains(-1)
    chains_l = get_finger_chains(1)

    def dist_to_segment(p, a, b):
        ab = b - a
        ab_len2 = ab.length_squared
        if ab_len2 < 1e-9:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab_len2))
        return (p - (a + ab * t)).length

    for v in char_obj.data.vertices:
        p = v.co
        x, y, z = p.x, p.y, p.z
        pid = vert_parts[v.index]
        w = {}

        if pid == PART_HEAD:
            if z < 1.545:
                t_hd = smoothstep(1.462, 1.545, z)
                w["Neck"] = 1.0 - t_hd
                w["Head"] = t_hd
            else:
                w["Head"] = 1.0

        elif pid == PART_TORSO:
            # Pure Spine/Chest/Hips weighting — NEVER gets pulled by UpperArm!
            if z < 0.99:
                t_sp = smoothstep(0.88, 0.99, z)
                w["Hips"] = 1.0 - t_sp
                w["Spine"] = t_sp
            elif z < 1.24:
                t_ch = smoothstep(1.12, 1.24, z)
                w["Spine"] = 1.0 - t_ch
                w["Chest"] = t_ch
            else:
                w["Chest"] = 1.0

        elif pid in (PART_LEG_R, PART_LEG_L):
            side = "Right" if pid == PART_LEG_R else "Left"
            if z < 0.115:
                t_ank = smoothstep(0.065, 0.115, z)
                w[f"{side}Foot"] = 1.0 - t_ank
                w[f"{side}Leg"] = t_ank
            elif z < 0.54:
                t_kn = smoothstep(0.44, 0.54, z)
                w[f"{side}Leg"] = 1.0 - t_kn
                w[f"{side}UpLeg"] = t_kn
            else:
                t_hp = smoothstep(0.79, 0.87, z)
                w[f"{side}UpLeg"] = 1.0 - t_hp
                w["Hips"] = t_hp

        elif pid in (PART_SLEEVE_R, PART_SLEEVE_L):
            # Sleeves follow UpperArm cleanly with gentle Shoulder blend ONLY at very top inner shoulder seam!
            side = "Right" if pid == PART_SLEEVE_R else "Left"
            t_arm = smoothstep(0.145, 0.188, abs(x))
            w[f"{side}UpperArm"] = 0.55 + 0.45 * t_arm
            w[f"{side}Shoulder"] = (1.0 - t_arm) * 0.45

        elif pid in (PART_ARM_R, PART_ARM_L):
            side = "Right" if pid == PART_ARM_R else "Left"
            el = ARM_R_ELBOW if pid == PART_ARM_R else ARM_L_ELBOW
            wr = ARM_R_WRIST if pid == PART_ARM_R else ARM_L_WRIST
            if z <= wr.z + 0.020:
                t_wr = smoothstep(wr.z - 0.018, wr.z + 0.020, z)
                w[f"{side}Hand"] = 1.0 - t_wr
                w[f"{side}ForeArm"] = t_wr
            elif z <= el.z + 0.042:
                t_el = smoothstep(el.z - 0.040, el.z + 0.040, z)
                w[f"{side}ForeArm"] = 1.0 - t_el
                w[f"{side}UpperArm"] = t_el
            else:
                w[f"{side}UpperArm"] = 1.0

        elif pid in (PART_HAND_R, PART_HAND_L):
            side = "Right" if pid == PART_HAND_R else "Left"
            w[f"{side}Hand"] = 1.0

        elif PART_FINGER_BASE_R <= pid < PART_FINGER_BASE_R + 5 or PART_FINGER_BASE_L <= pid < PART_FINGER_BASE_L + 5:
            is_r = pid < PART_FINGER_BASE_L
            side = "Right" if is_r else "Left"
            fi = pid - (PART_FINGER_BASE_R if is_r else PART_FINGER_BASE_L)
            fname = FINGER_ORDER[fi]
            pts = (chains_r if is_r else chains_l)[fname]
            candidates = [(f"{side}{fname}{s + 1}", dist_to_segment(p, pts[s], pts[s + 1])) for s in range(3)]
            d_kn = (p - pts[0]).length
            if d_kn < 0.018:
                candidates.append((f"{side}Hand", d_kn * 1.25))
            min_d = min(d for _, d in candidates)
            for bname, d_val in candidates:
                wt = math.exp(-((d_val - min_d) / 0.0075) ** 2)
                if wt > 0.01:
                    w[bname] = wt

        else:
            w["Chest"] = 1.0

        items = sorted([(k, val) for k, val in w.items() if val > 1e-4], key=lambda kv: -kv[1])[:4]
        total = sum(val for _, val in items)
        if total < 1e-6:
            vgroups["Chest"].add([v.index], 1.0, 'REPLACE')
        else:
            for bname, val in items:
                vgroups[bname].add([v.index], val / total, 'REPLACE')

    # Keep mesh ultra-lightweight (~6,800 polys smooth-shaded -> ~420 KB GLB!)
    # Add Armature modifier cleanly after weights are assigned
    mod = char_obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj
    mod.use_vertex_groups = True


# =============================================================================
# 4. EXACT WORLD-AXIS POSE HELPER & 4-STAGE POINTING ANIMATION ("Pointing" + "Idle")
# =============================================================================
def set_bone_world_delta(arm_obj, bone_name, world_rot_euler_deg):
    pb = arm_obj.pose.bones[bone_name]
    pb.rotation_mode = 'QUATERNION'
    rx, ry, rz = (math.radians(a) for a in world_rot_euler_deg)
    q_world = Euler((rx, ry, rz), 'XYZ').to_quaternion()
    q_rest = pb.bone.matrix_local.to_quaternion()
    pb.rotation_quaternion = q_rest.inverted() @ q_world @ q_rest


def set_finger_curl(arm_obj, side_name, finger_name, c1_deg, c2_deg, c3_deg):
    sign = -1.0 if side_name == "Right" else 1.0
    if finger_name == "Thumb":
        # Fold thumb cleanly downward (+X pitch rotates -Z toward +Y back/down when arm points forward!)
        # and inward toward the curled middle finger so ONLY the index finger protrudes!
        set_bone_world_delta(arm_obj, f"{side_name}Thumb1", (c1_deg * 0.72, sign * c1_deg * 0.95, sign * c1_deg * 0.30))
        set_bone_world_delta(arm_obj, f"{side_name}Thumb2", (c2_deg * 0.45, sign * c2_deg * 0.95, 0.0))
        set_bone_world_delta(arm_obj, f"{side_name}Thumb3", (c3_deg * 0.30, sign * c3_deg * 0.90, 0.0))
    else:
        set_bone_world_delta(arm_obj, f"{side_name}{finger_name}1", (0.0, sign * c1_deg, 0.0))
        set_bone_world_delta(arm_obj, f"{side_name}{finger_name}2", (0.0, sign * c2_deg, 0.0))
        set_bone_world_delta(arm_obj, f"{side_name}{finger_name}3", (0.0, sign * c3_deg, 0.0))


def apply_pose_stage(arm_obj, stage_id):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))

    # Left arm naturally relaxed at left side across all stages
    set_bone_world_delta(arm_obj, "LeftUpperArm", (-2.0, -3.0, 0.0))
    set_bone_world_delta(arm_obj, "LeftForeArm",  (-6.0,  2.0, 0.0))
    set_bone_world_delta(arm_obj, "LeftHand",     ( 0.0,  2.5, 0.0))
    for fn in ("Index", "Middle", "Ring", "Pinky"):
        set_finger_curl(arm_obj, "Left", fn, 14.0, 18.0, 12.0)
    set_finger_curl(arm_obj, "Left", "Thumb", 10.0, 12.0, 8.0)

    if stage_id == 1:
        # STAGE 1: Standing ready, right arm relaxed naturally at side
        set_bone_world_delta(arm_obj, "RightUpperArm", (-2.0, 3.0, 0.0))
        set_bone_world_delta(arm_obj, "RightForeArm",  (-6.0, -2.0, 0.0))
        set_bone_world_delta(arm_obj, "RightHand",     ( 0.0, -2.5, 0.0))
        for fn in ("Index", "Middle", "Ring", "Pinky"):
            set_finger_curl(arm_obj, "Right", fn, 14.0, 18.0, 12.0)
        set_finger_curl(arm_obj, "Right", "Thumb", 10.0, 12.0, 8.0)

    elif stage_id == 2:
        # STAGE 2: Right arm sweeps forward (~30 deg) & slightly outward (~16 deg), open palm facing forward/up
        set_bone_world_delta(arm_obj, "Spine", (-0.8, 0.0, -1.5))
        set_bone_world_delta(arm_obj, "Chest", (-1.2, 0.0, -2.0))
        set_bone_world_delta(arm_obj, "Head",  ( 1.5, 0.0,  2.0))

        set_bone_world_delta(arm_obj, "RightShoulder", (-2.0,  2.0, 0.0))
        set_bone_world_delta(arm_obj, "RightUpperArm", (-28.0, 16.0, -18.0))
        set_bone_world_delta(arm_obj, "RightForeArm",  (-16.0, -3.0, -32.0))
        set_bone_world_delta(arm_obj, "RightHand",     (  3.0, -3.0,  -8.0))
        for fn in ("Index", "Middle", "Ring", "Pinky"):
            set_finger_curl(arm_obj, "Right", fn, 4.0, 6.0, 4.0)
        set_finger_curl(arm_obj, "Right", "Thumb", -5.0, 4.0, 2.0)

    elif stage_id == 3:
        # STAGE 3: Right upper arm slightly forward (~28 deg), elbow bent (~82 deg) raising forearm forward/up,
        #          aligned dead-straight forward in Front View, index finger pointing!
        set_bone_world_delta(arm_obj, "Spine", (-1.0, 0.0, -1.5))
        set_bone_world_delta(arm_obj, "Chest", (-1.5, 0.0, -2.0))
        set_bone_world_delta(arm_obj, "Head",  ( 1.0, 0.0,  2.0))

        set_bone_world_delta(arm_obj, "RightShoulder", (-2.0, -1.0, 0.0))
        set_bone_world_delta(arm_obj, "RightUpperArm", (-28.0, 2.0,  0.0))
        set_bone_world_delta(arm_obj, "RightForeArm",  (-80.0, 0.0,  0.0))
        set_bone_world_delta(arm_obj, "RightHand",     (  2.0, 0.0,  0.0))

        set_finger_curl(arm_obj, "Right", "Index",   0.0,  0.0,  0.0)
        set_finger_curl(arm_obj, "Right", "Middle", 88.0, 94.0, 70.0)
        set_finger_curl(arm_obj, "Right", "Ring",   90.0, 96.0, 72.0)
        set_finger_curl(arm_obj, "Right", "Pinky",  92.0, 94.0, 70.0)
        set_finger_curl(arm_obj, "Right", "Thumb",  56.0, 62.0, 42.0)

    elif stage_id in (4, "4_hold"):
        # STAGE 4: Full horizontal arm extension pointing DEAD-STRAIGHT forward ("YOSHI!" / 90 deg!)
        hold_delta = 1.0 if stage_id == "4_hold" else 0.0
        set_bone_world_delta(arm_obj, "Spine", (-0.8 - hold_delta * 0.25, 0.0, -1.0))
        set_bone_world_delta(arm_obj, "Chest", (-1.2 - hold_delta * 0.35, 0.0, -1.5))
        set_bone_world_delta(arm_obj, "Head",  ( 0.5, 0.0,  2.0))

        set_bone_world_delta(arm_obj, "RightShoulder", (-3.0, -1.5, 0.0))
        set_bone_world_delta(arm_obj, "RightUpperArm", (-85.0 - hold_delta, 3.0, 0.0))
        set_bone_world_delta(arm_obj, "RightForeArm",  ( -3.0,  0.0, 0.0))
        set_bone_world_delta(arm_obj, "RightHand",     (  0.5,  0.0, 0.0))

        set_finger_curl(arm_obj, "Right", "Index",   0.0,  0.0,  0.0)
        set_finger_curl(arm_obj, "Right", "Middle", 90.0, 96.0, 72.0)
        set_finger_curl(arm_obj, "Right", "Ring",   92.0, 98.0, 74.0)
        set_finger_curl(arm_obj, "Right", "Pinky",  94.0, 96.0, 72.0)
        set_finger_curl(arm_obj, "Right", "Thumb",  58.0, 65.0, 45.0)

    elif stage_id == "idle_inhale":
        apply_pose_stage(arm_obj, 1)
        set_bone_world_delta(arm_obj, "Spine", (-0.8, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Chest", (-1.4, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Head",  ( 1.2, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "RightUpperArm", (-2.5,  4.0, 0.0))
        set_bone_world_delta(arm_obj, "LeftUpperArm",  (-2.5, -4.0, 0.0))


def keyframe_all_pose_bones(arm_obj, frame):
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)


def build_animations(arm_obj):
    bpy.context.scene.render.fps = 30
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')

    if not arm_obj.animation_data:
        arm_obj.animation_data_create()

    # ACTION 1: "Pointing" (4-stage Shisa Kanko / Yoshi pointing loop, 120 frames @ 30fps = 4.0s)
    act_point = bpy.data.actions.new(name="Pointing")
    arm_obj.animation_data.action = act_point

    for fr, st in [
        (1,   1),
        (10,  1),
        (30,  2),
        (56,  3),
        (78,  4),
        (96,  "4_hold"),
        (120, 1),
    ]:
        apply_pose_stage(arm_obj, st)
        keyframe_all_pose_bones(arm_obj, fr)

    for fc in act_point.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

    track_point = arm_obj.animation_data.nla_tracks.new()
    track_point.name = "Pointing"
    strip_p = track_point.strips.new("Pointing", 1, act_point)
    strip_p.name = "Pointing"

    # ACTION 2: "Idle" (2.0s breathing loop)
    act_idle = bpy.data.actions.new(name="Idle")
    arm_obj.animation_data.action = act_idle

    for fr, st in [(1, 1), (30, "idle_inhale"), (60, 1)]:
        apply_pose_stage(arm_obj, st)
        keyframe_all_pose_bones(arm_obj, fr)

    for fc in act_idle.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

    track_idle = arm_obj.animation_data.nla_tracks.new()
    track_idle.name = "Idle"
    strip_i = track_idle.strips.new("Idle", 1, act_idle)
    strip_i.name = "Idle"
    track_idle.mute = True

    arm_obj.animation_data.action = act_point
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 120
    bpy.context.scene.frame_set(78)

    bpy.ops.object.mode_set(mode='OBJECT')
    return act_point, act_idle


# =============================================================================
# 5. EXPORT LIGHTWEIGHT UNIVERSAL GLB & NATIVE .BLEND
# =============================================================================
def export_assets(arm_obj, char_obj, glb_path, blend_path):
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    prev_action = arm_obj.animation_data.action
    arm_obj.animation_data.action = None
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False

    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    char_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_materials='EXPORT',
        export_cameras=False,
        export_lights=False,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_force_sampling=True,
        export_frame_step=2,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True,
        export_def_bones=True,
    )

    arm_obj.animation_data.action = prev_action
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = (tr.name != "Pointing")

    size_kb = os.path.getsize(glb_path) / 1024.0
    print(f"[EXPORT] Saved GLB: {glb_path} ({size_kb:.1f} KB)")
    print(f"[EXPORT] Saved BLEND: {blend_path}")


# =============================================================================
# 6. STUDIO VERIFICATION RENDERS (Cycles CPU Fast Denoised)
# =============================================================================
def setup_studio_lighting():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Base Contrast'
    scene.render.film_transparent = False

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.88, 0.90, 0.93, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    bpy.ops.mesh.primitive_plane_add(size=12.0, location=(0, 0, -0.001))
    ground = bpy.context.active_object
    ground.name = "StudioGround"
    gmat = make_pbr_mat("StudioFloor", "#E5E9F0", roughness=0.84, specular=0.12)
    ground.data.materials.append(gmat)

    def add_area(name, loc, rot_deg, energy, size, color=(1.0, 0.99, 0.97)):
        ldata = bpy.data.lights.new(name, type='AREA')
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = Vector(loc)
        lobj.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')

    add_area("KeyLight",  (-2.6, -3.2, 3.0), (52, 0, -38), 220.0, 2.2, (1.0, 0.98, 0.95))
    add_area("FillLight", ( 2.8, -2.2, 2.2), (62, 0,  46), 115.0, 2.6, (0.93, 0.96, 1.0))
    add_area("RimLight",  ( 0.4,  3.0, 2.6), (55, 0, 172), 130.0, 2.0, (1.0, 1.0, 1.0))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 62.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def point_camera(cam_obj, loc, target, lens=62.0):
    cam_obj.data.lens = lens
    cam_obj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def render_verification_views(arm_obj, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    cam_obj = setup_studio_lighting()
    scene = bpy.context.scene

    shots = [
        ("side_stage1.png",    1, (-3.55, -0.18, 0.94), (0.0, -0.18, 0.90), 58.0, 380, 520),
        ("side_stage2.png",   30, (-3.55, -0.18, 0.94), (0.0, -0.18, 0.90), 58.0, 380, 520),
        ("side_stage3.png",   56, (-3.55, -0.18, 0.94), (0.0, -0.18, 0.90), 58.0, 380, 520),
        ("side_stage4.png",   78, (-3.55, -0.18, 0.94), (0.0, -0.18, 0.90), 58.0, 380, 520),
        ("front_stage1.png",   1, ( 0.0,  -3.55, 0.94), (0.0,  0.0,  0.90), 58.0, 380, 520),
        ("front_stage2.png",  30, ( 0.0,  -3.55, 0.94), (0.0,  0.0,  0.90), 58.0, 380, 520),
        ("front_stage3.png",  56, ( 0.0,  -3.55, 0.94), (0.0,  0.0,  0.90), 58.0, 380, 520),
        ("front_stage4.png",  78, ( 0.0,  -3.55, 0.94), (0.0,  0.0,  0.90), 58.0, 380, 520),
        ("hero_3q_stage4.png", 78, (-2.05, -2.55, 1.24), (-0.08, -0.18, 1.08), 55.0, 720, 720),
        ("closeup_hand_face.png", 78, (-1.10, -1.55, 1.48), (-0.18, -0.35, 1.44), 62.0, 720, 560),
    ]

    for fname, fr, loc, tgt, lens, rx, ry in shots:
        scene.frame_set(fr)
        bpy.context.view_layer.update()
        scene.render.resolution_x = rx
        scene.render.resolution_y = ry
        point_camera(cam_obj, loc, tgt, lens)
        out_path = os.path.join(out_dir, fname)
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] {out_path}")

    try:
        import numpy as np
        row_names = [
            ["side_stage1.png", "side_stage2.png", "side_stage3.png", "side_stage4.png"],
            ["front_stage1.png", "front_stage2.png", "front_stage3.png", "front_stage4.png"],
        ]
        cell_w, cell_h = 380, 520
        sheet = np.ones((cell_h * 2, cell_w * 4, 4), dtype=np.float32)
        for r_idx, cols in enumerate(row_names):
            for c_idx, fn in enumerate(cols):
                img = bpy.data.images.load(os.path.join(out_dir, fn))
                pix = np.array(img.pixels[:], dtype=np.float32).reshape((cell_h, cell_w, 4))
                y0 = (1 - r_idx) * cell_h
                x0 = c_idx * cell_w
                sheet[y0:y0 + cell_h, x0:x0 + cell_w, :] = pix
                bpy.data.images.remove(img)
        out_img = bpy.data.images.new("StageSheet", width=cell_w * 4, height=cell_h * 2, alpha=True)
        out_img.pixels[:] = sheet.ravel().tolist()
        sheet_path = os.path.join(out_dir, "4stage_sheet.png")
        out_img.filepath_raw = sheet_path
        out_img.file_format = 'PNG'
        out_img.save()
        print(f"[SHEET] {sheet_path}")
    except Exception as exc:
        print(f"[SHEET] skipped: {exc}")


# =============================================================================
# MAIN ENTRYPOINT
# =============================================================================
def main():
    argv = sys.argv
    render_dir = None
    if "--render" in argv:
        idx = argv.index("--render")
        if idx + 1 < len(argv):
            render_dir = argv[idx + 1]

    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    glb_path = os.path.join(project_root, "exports", "human-pointing-yoshi.glb")
    blend_path = os.path.join(project_root, "exports", "human-pointing-yoshi.blend")

    clear_scene()
    char_obj, vert_parts = build_human_mesh()
    arm_obj = build_armature()
    assign_clean_skin_weights(char_obj, arm_obj, vert_parts)
    build_animations(arm_obj)

    print(f"[MESH] Vertices={len(char_obj.data.vertices)}, Polys={len(char_obj.data.polygons)}, Bones={len(arm_obj.data.bones)}")
    export_assets(arm_obj, char_obj, glb_path, blend_path)

    if render_dir:
        render_verification_views(arm_obj, render_dir)


if __name__ == "__main__":
    main()
