"""
Blender 4.2 Headless Builder & GLB Exporter for PT Saga Hikari Tekindo Sejati — Plan 2
Flat-Die Thread Rolling Machine (Mesin Rolling).

Faithfully reproduces the complete 3D Thread Rolling Machine from:
  - src/three/machinePrefabs.ts
  - src/components/scene/ThreadRollingMachine.tsx
  - src/three/materials.ts
  - src/three/geometryUtils.ts
  - src/three/textures.ts

Outputs:
  - exports/mesin-rolling-shts.glb   (glTF 2.0 binary, Y-up, PBR materials + smooth loop animation)
  - exports/mesin-rolling-shts.blend (native Blender 4.2 editable scene)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector


# =====================================================================
# COORDINATE CONVERSION: Three.js (Y-up, +Z front) -> Blender (Z-up, -Y front)
# Blender glTF export with export_yup=True maps (bx, by, bz) -> (bx, bz, -by) = (tx, ty, tz)
# =====================================================================
M_THREE_TO_BLENDER = Matrix((
    (1.0,  0.0,  0.0, 0.0),
    (0.0,  0.0, -1.0, 0.0),
    (0.0,  1.0,  0.0, 0.0),
    (0.0,  0.0,  0.0, 1.0),
))
M_BLENDER_TO_THREE = M_THREE_TO_BLENDER.inverted()


def three_to_blender_pos(pos):
    return Vector((pos[0], -pos[2], pos[1]))


def three_transform_to_blender_matrix(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Exact similarity transform M * T_three * M^-1 for Three.js XYZ Euler transforms."""
    t_mat = Matrix.Translation(Vector(pos))
    r_mat = Euler((rot[0], rot[1], rot[2]), 'XYZ').to_matrix().to_4x4()
    s_mat = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    t_three = t_mat @ r_mat @ s_mat
    return M_THREE_TO_BLENDER @ t_three @ M_BLENDER_TO_THREE


def srgb_hex_to_linear(hex_int):
    """Convert 0xRRGGBB sRGB color to Blender scene-linear RGBA tuple."""
    r = ((hex_int >> 16) & 0xFF) / 255.0
    g = ((hex_int >> 8) & 0xFF) / 255.0
    b = (hex_int & 0xFF) / 255.0

    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


# =====================================================================
# PBR MATERIAL LIBRARY (Exact Pixar-styled materials from materials.ts)
# =====================================================================
def make_pbr_mat(
    name,
    hex_color,
    roughness=0.35,
    metallic=0.1,
    coat_weight=0.0,
    coat_roughness=0.2,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb_hex_to_linear(hex_color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if emission_hex is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = srgb_hex_to_linear(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
    return mat


def build_materials():
    return {
        "rl_green": make_pbr_mat("RL_MeadowGreen", 0x4B943E, roughness=0.34, metallic=0.14, coat_weight=0.62, coat_roughness=0.22),
        "dark_steel": make_pbr_mat("RL_DarkSteel", 0x262E3A, roughness=0.42, metallic=0.48, coat_weight=0.28, coat_roughness=0.32),
        "chrome": make_pbr_mat("RL_ChromeMetal", 0xEEF3F9, roughness=0.16, metallic=0.88),
        "silver": make_pbr_mat("RL_SilverMetal", 0xDCE4EE, roughness=0.24, metallic=0.76),
        "flywheel_orange": make_pbr_mat("RL_FlywheelOrange", 0xF06D14, roughness=0.30, metallic=0.18, coat_weight=0.58, coat_roughness=0.20),
        "coolant_blue": make_pbr_mat("RL_CoolantBlue", 0x1D4ED8, roughness=0.28, metallic=0.08, coat_weight=0.68, coat_roughness=0.18),
        "safety_yellow": make_pbr_mat("RL_SafetyYellow", 0xFACC15, roughness=0.34, metallic=0.08, coat_weight=0.45, coat_roughness=0.25),
        "tote_blue": make_pbr_mat("RL_ToteBlue", 0x3B82F6, roughness=0.34, metallic=0.10, coat_weight=0.55, coat_roughness=0.24),
        "cutting_oil": make_pbr_mat(
            "RL_CuttingOil",
            0xF59E0B,
            roughness=0.06,
            metallic=0.05,
            coat_weight=1.0,
            coat_roughness=0.05,
            emission_hex=0xD97706,
            emission_strength=0.28,
            alpha=0.86,
        ),
        "cutting_oil_pool": make_pbr_mat(
            "RL_CuttingOilPool",
            0xD97706,
            roughness=0.05,
            metallic=0.12,
            coat_weight=1.0,
            coat_roughness=0.04,
            emission_hex=0x92400E,
            emission_strength=0.16,
            alpha=0.68,
        ),
        "panel_white": make_pbr_mat("RL_PanelWhite", 0xF3F6FA, roughness=0.26, metallic=0.05, coat_weight=0.35, coat_roughness=0.22),
        "panel_slate": make_pbr_mat("RL_PanelSlate", 0x1E293B, roughness=0.35, metallic=0.20),
        "panel_label": make_pbr_mat("RL_PanelLabelGrey", 0x94A3B8, roughness=0.42, metallic=0.12),
        # Button & Andon materials
        "btn_red": make_pbr_mat("RL_BtnRed", 0xDC2626, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_red_bright": make_pbr_mat("RL_BtnRedBright", 0xEF4444, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_green": make_pbr_mat("RL_BtnGreen", 0x16A34A, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_teal": make_pbr_mat("RL_BtnTeal", 0x0D9488, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_sky": make_pbr_mat("RL_BtnSky", 0x0EA5E9, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_blue": make_pbr_mat("RL_BtnBlue", 0x2563EB, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "btn_amber": make_pbr_mat("RL_BtnAmber", 0xF59E0B, roughness=0.24, metallic=0.08, coat_weight=0.7, coat_roughness=0.15),
        "andon_green_on": make_pbr_mat(
            "RL_AndonGreenOn",
            0x22C55E,
            roughness=0.20,
            metallic=0.0,
            emission_hex=0x22C55E,
            emission_strength=1.4,
        ),
        "andon_off": make_pbr_mat("RL_AndonOff", 0x374151, roughness=0.30, metallic=0.08),
    }


# =====================================================================
# BMESH PRIMITIVE BUILDERS (All local geometry built in Blender Z-up
# space corresponding to Three.js (x, y, z) -> Blender (x, -z, y))
# =====================================================================
def append_bmesh(dst_bm, src_bm, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_index=0):
    """Transform src_bm by Three.js-style (pos, rot_xyz, scale) and append into dst_bm."""
    mat = three_transform_to_blender_matrix(pos, rot, scale)
    src_bm.transform(mat)

    vert_map = {}
    for v in src_bm.verts:
        vert_map[v] = dst_bm.verts.new(v.co)
    dst_bm.verts.ensure_lookup_table()

    for f in src_bm.faces:
        try:
            nf = dst_bm.faces.new([vert_map[v] for v in f.verts])
            nf.material_index = mat_index
            nf.smooth = True
        except ValueError:
            pass
    src_bm.free()


def make_rounded_box_bm(w, h, d, radius=0.08, segments=3):
    """Replicates Three.js RoundedBoxGeometry(w, h, d, segments, radius) in Blender space (X=w, Y=d, Z=h)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    safe_r = min(radius, w * 0.42, h * 0.42, d * 0.42)
    segs = max(1, min(segments, 3))
    if safe_r > 0.0005:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=safe_r,
            offset_type="OFFSET",
            segments=segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_cylinder_bm(r_top, r_bot, height, segments=16):
    """Cylinder centered at origin along Blender Z (= Three.js Y)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_cone_bm(radius, height, segments=12):
    """Cone centered at origin, apex at +Z (= Three.js +Y)."""
    return make_cylinder_bm(0.0, radius, height, segments=segments)


def make_sphere_bm(radius, u_segs=14, v_segs=10, hemi=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    if hemi:
        # Keep top hemisphere z >= -0.001 (matches Three.js thetaLength = PI * 0.5)
        to_del = [v for v in bm.verts if v.co.z < -0.001]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
        # Cap open bottom boundary loop
        boundary_edges = [e for e in bm.edges if e.is_boundary]
        if boundary_edges:
            bmesh.ops.contextual_create(bm, geom=boundary_edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_capsule_bm(radius, length, segs=14, ring_segs=5):
    """Vertical capsule along Blender Z (= Three.js Y), total height = length + 2*radius."""
    bm = bmesh.new()
    half = length * 0.5
    rings = []
    # Bottom pole to top pole
    total_lat = ring_segs * 2 + 1
    for i in range(total_lat + 1):
        if i <= ring_segs:
            phi = -math.pi * 0.5 + (i / ring_segs) * (math.pi * 0.5)
            r = radius * math.cos(phi)
            z = -half + radius * math.sin(phi)
        else:
            j = i - ring_segs - 1
            phi = (j / ring_segs) * (math.pi * 0.5)
            r = radius * math.cos(phi)
            z = half + radius * math.sin(phi)
        if i == 0:
            rings.append([bm.verts.new((0.0, 0.0, -half - radius))])
        elif i == total_lat:
            rings.append([bm.verts.new((0.0, 0.0, half + radius))])
        else:
            ring = []
            for s in range(segs):
                a = (2.0 * math.pi * s) / segs
                ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append(ring)

    # Bottom cap
    bot = rings[0][0]
    for s in range(segs):
        bm.faces.new((bot, rings[1][(s + 1) % segs], rings[1][s]))
    # Body quads
    for r_idx in range(1, len(rings) - 2):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    # Top cap
    top = rings[-1][0]
    last = rings[-2]
    for s in range(segs):
        bm.faces.new((last[s], last[(s + 1) % segs], top))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_torus_bm(major_r, minor_r, major_segs=28, minor_segs=12):
    """Matches Three.js TorusGeometry (ring in Three.js XY plane, hole along Three.js Z -> Blender -Y)."""
    bm = bmesh.new()
    rings = []
    for i in range(major_segs):
        u = (2.0 * math.pi * i) / major_segs
        cu, su = math.cos(u), math.sin(u)
        ring = []
        for j in range(minor_segs):
            v = (2.0 * math.pi * j) / minor_segs
            cv, sv = math.cos(v), math.sin(v)
            # Three.js coords: x = (R + r*cos(v))*cos(u), y = (R + r*cos(v))*sin(u), z = r*sin(v)
            tx = (major_r + minor_r * cv) * cu
            ty = (major_r + minor_r * cv) * su
            tz = minor_r * sv
            ring.append(bm.verts.new((tx, -tz, ty)))
        rings.append(ring)

    for i in range(major_segs):
        inext = (i + 1) % major_segs
        for j in range(minor_segs):
            jnext = (j + 1) % minor_segs
            bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jnext], rings[i][jnext]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_lathe_bm(profile_pts, segments=32):
    """Matches Three.js LatheGeometry([(r, y), ...], segments) around Blender Z (= Three.js Y)."""
    bm = bmesh.new()
    rings = []
    for r, y in profile_pts:
        ring = []
        for s in range(segments):
            a = (2.0 * math.pi * s) / segments
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), y)))
        rings.append(ring)

    for p in range(len(rings) - 1):
        r0 = rings[p]
        r1 = rings[p + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    # Close ends if near axis
    if profile_pts[0][0] <= 0.02:
        bm.faces.new(list(reversed(rings[0])))
    if profile_pts[-1][0] <= 0.02:
        bm.faces.new(rings[-1])

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_flywheel_guard_bm():
    """Curved green sheet-metal guard wrapping around outer-West arc of the orange flywheel."""
    outer_r = 0.56
    inner_r = 0.495
    start_a = 1.25
    end_a = 4.78
    segs = 28
    half_d = 0.12

    bm = bmesh.new()
    front_out, front_in = [], []
    back_out, back_in = [], []
    for i in range(segs + 1):
        a = start_a + (end_a - start_a) * (i / segs)
        ca, sa = math.cos(a), math.sin(a)
        # Three.js (x, y, z) -> Blender (x, -z, y)
        front_out.append(bm.verts.new((outer_r * ca, -half_d, outer_r * sa)))
        front_in.append(bm.verts.new((inner_r * ca, -half_d, inner_r * sa)))
        back_out.append(bm.verts.new((outer_r * ca, half_d, outer_r * sa)))
        back_in.append(bm.verts.new((inner_r * ca, half_d, inner_r * sa)))

    for i in range(segs):
        # Front face (Three.js +Z -> Blender -Y)
        bm.faces.new((front_in[i], front_out[i], front_out[i + 1], front_in[i + 1]))
        # Back face
        bm.faces.new((back_out[i], back_in[i], back_in[i + 1], back_out[i + 1]))
        # Outer curved rim
        bm.faces.new((front_out[i], back_out[i], back_out[i + 1], front_out[i + 1]))
        # Inner curved rim
        bm.faces.new((back_in[i], front_in[i], front_in[i + 1], back_in[i + 1]))

    # End caps
    bm.faces.new((front_in[0], back_in[0], back_out[0], front_out[0]))
    bm.faces.new((front_out[-1], back_out[-1], back_in[-1], front_in[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Soft bevel on edges for Pixar sheet-metal feel
    sharp_edges = [e for e in bm.edges if e.calc_face_angle(0.0) > math.radians(45.0)]
    if sharp_edges:
        bmesh.ops.bevel(
            bm,
            geom=sharp_edges,
            offset=0.014,
            offset_type="OFFSET",
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def catmull_rom_centripetal_eval(pts, t):
    """Evaluate Catmull-Rom spline matching Three.js CatmullRomCurve3 (centripetal/uniform smooth)."""
    n = len(pts) - 1
    u = max(0.0, min(1.0, t)) * n
    idx = min(int(math.floor(u)), n - 1)
    lt = u - idx

    p0 = pts[max(0, idx - 1)]
    p1 = pts[idx]
    p2 = pts[min(n, idx + 1)]
    p3 = pts[min(n, idx + 2)]

    t2 = lt * lt
    t3 = t2 * lt
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * lt
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def make_single_hex_bolt_bm():
    """Matches geometryUtils.ts getSingleHexBoltGeo()."""
    bm = bmesh.new()
    append_bmesh(bm, make_cylinder_bm(0.036, 0.036, 0.026, segments=6), pos=(0, 0.048, 0))
    append_bmesh(bm, make_cylinder_bm(0.02, 0.02, 0.095, segments=6), pos=(0, -0.012, 0))
    append_bmesh(bm, make_cone_bm(0.02, 0.016, segments=6), pos=(0, -0.068, 0), rot=(math.pi, 0, 0))
    return bm


def make_process_bolt_bm(threaded=False):
    """Matches ThreadRollingMachine.tsx blankBolt / polishedBolt."""
    bm = bmesh.new()
    append_bmesh(bm, make_cylinder_bm(0.042, 0.042, 0.034, segments=6), pos=(0, 0.018, 0))
    append_bmesh(bm, make_cylinder_bm(0.023, 0.023, 0.135, segments=12), pos=(0, -0.066, 0))
    append_bmesh(bm, make_cone_bm(0.023, 0.022, segments=12), pos=(0, -0.144, 0), rot=(math.pi, 0, 0))
    if threaded:
        for t in range(5):
            append_bmesh(
                bm,
                make_torus_bm(0.024, 0.0068, major_segs=16, minor_segs=6),
                pos=(0, -0.026 - t * 0.024, 0),
                rot=(math.pi * 0.5 + 0.11, 0, 0),
            )
    return bm


def det_rand(seed):
    x = math.sin(seed * 127.1 + 311.7) * 43758.5453123
    return x - math.floor(x)


def append_bolt_mound(bm, chrome_idx, silver_idx, cx, base_y, cz, w, d, mound_h, bolt_count, seed, peak_off_x=0.0, peak_off_z=0.0, bolt_scale=1.0):
    """Exact port of geometryUtils.ts pushBoltMoundParts()."""
    # Inner metallic fill dome
    append_bmesh(
        bm,
        make_sphere_bm(1.0, u_segs=14, v_segs=8, hemi=True),
        pos=(cx + peak_off_x * 0.35, base_y - 0.025, cz + peak_off_z * 0.35),
        scale=(w * 0.48, max(0.05, mound_h * 0.72), d * 0.48),
        mat_index=silver_idx,
    )

    half_w = w * 0.42
    half_d = d * 0.42
    for i in range(bolt_count):
        s = seed * 97.0 + i * 13.37
        ring_t = math.sqrt((i + 0.5) / bolt_count)
        angle = i * 2.399963 + det_rand(s + 1.0) * 0.6
        nx = math.cos(angle) * ring_t
        nz = math.sin(angle) * ring_t

        jx = (det_rand(s + 2.0) - 0.5) * 0.14
        jz = (det_rand(s + 3.0) - 0.5) * 0.14
        lx = max(-0.96, min(0.96, nx + jx)) * half_w
        lz = max(-0.96, min(0.96, nz + jz)) * half_d

        dx_norm = (lx - peak_off_x) / max(0.12, half_w)
        dz_norm = (lz - peak_off_z) / max(0.12, half_d)
        r2 = min(1.0, (dx_norm * dx_norm + dz_norm * dz_norm) * 0.62)
        dome_factor = max(0.08, math.cos(r2 * math.pi * 0.48))
        ly = base_y + dome_factor * mound_h + (det_rand(s + 4.0) - 0.35) * 0.032

        rx = math.pi * 0.5 + (det_rand(s + 5.0) - 0.5) * 0.95
        ry = det_rand(s + 6.0) * math.pi * 2.0
        rz = (det_rand(s + 7.0) - 0.5) * 1.1
        sc = bolt_scale * (0.88 + det_rand(s + 8.0) * 0.24)

        m_idx = chrome_idx if (i % 5 in (0, 2, 4)) else silver_idx
        append_bmesh(
            bm,
            make_single_hex_bolt_bm(),
            pos=(cx + lx, ly, cz + lz),
            rot=(rx, ry, rz),
            scale=(sc, sc, sc),
            mat_index=m_idx,
        )


def append_yellow_floor_frame(bm, mat_idx, cx, cz, w, d, thick=0.085):
    y = 0.018
    append_bmesh(bm, make_rounded_box_bm(w, 0.032, thick, 0.012, 2), pos=(cx, y, cz - d / 2 + thick / 2), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(w, 0.032, thick, 0.012, 2), pos=(cx, y, cz + d / 2 - thick / 2), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(thick, 0.032, d - thick * 2, 0.012, 2), pos=(cx - w / 2 + thick / 2, y, cz), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(thick, 0.032, d - thick * 2, 0.012, 2), pos=(cx + w / 2 - thick / 2, y, cz), mat_index=mat_idx)


def finalize_mesh_object(name, bm, materials_list, parent, collection, location=(0, 0, 0), rotation_euler=(0, 0, 0)):
    """Convert BMesh into a smooth, clean-normal Blender Object linked to collection & parent."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    # Mark hard edges (> 48 deg) sharp so beveled flat panels stay crisp with zero shading pillowing
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(48.0):
            e.smooth = False
        else:
            e.smooth = True
    bm.to_mesh(mesh)
    bm.free()

    for mat in materials_list:
        mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation_euler, 'XYZ')
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent

    # Apply WeightedNormal for studio-grade Pixar smooth shading across beveled industrial blocks
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
    wn.keep_sharp = True
    wn.weight = 50
    try:
        bpy.ops.object.modifier_apply(modifier=wn.name)
    except Exception:
        obj.modifiers.remove(wn)
    obj.select_set(False)
    return obj


# =====================================================================
# MAIN MACHINE BUILDER
# =====================================================================
def build_rolling_machine():
    # Reset scene completely
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.render.fps = 30

    col = bpy.data.collections.new("Mesin_Rolling_SHTS")
    scene.collection.children.link(col)

    mats = build_materials()

    # Root Empty at floor origin
    root = bpy.data.objects.new("Mesin_Rolling_SHTS_Root", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.5
    col.objects.link(root)

    # -----------------------------------------------------------------
    # 1. MAIN PEDESTAL, SPLASH GUARDS, CRANK HEAD & DIE BED
    # -----------------------------------------------------------------
    bm_body = bmesh.new()
    body_mats = [mats["rl_green"], mats["dark_steel"], mats["chrome"]]
    G, D, C = 0, 1, 2

    # Heavy green pedestal + 4 floor mounting lugs + anchor bolts
    append_bmesh(bm_body, make_rounded_box_bm(2.38, 0.96, 1.56, 0.08, 3), pos=(-0.22, 0.54, 0), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(2.44, 0.10, 1.62, 0.04, 2), pos=(-0.22, 0.05, 0), mat_index=D)
    for lx, lz in [(-1.42, -0.76), (-1.42, 0.76), (0.98, -0.76), (0.98, 0.76)]:
        append_bmesh(bm_body, make_rounded_box_bm(0.24, 0.14, 0.24, 0.035, 2), pos=(lx, 0.07, lz), mat_index=G)
        append_bmesh(bm_body, make_cylinder_bm(0.028, 0.028, 0.06, 6), pos=(lx, 0.16, lz), mat_index=C)

    # Left auxiliary pump/coolant box & electrical terminal box
    append_bmesh(bm_body, make_rounded_box_bm(0.32, 0.56, 0.62, 0.05, 2), pos=(-1.52, 0.44, -0.34), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.20, 0.18, 0.22, 0.03, 2), pos=(-1.54, 0.80, -0.42), mat_index=D)

    # Stepped upper splash guards & auxiliary oil lubricator gauge
    append_bmesh(bm_body, make_rounded_box_bm(0.62, 0.46, 0.56, 0.045, 2), pos=(-1.10, 1.18, -0.50), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.62, 0.42, 0.48, 0.045, 2), pos=(-1.10, 1.16, 0.52), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.38, 0.34, 0.28, 0.04, 2), pos=(-1.22, 1.12, 0.02), mat_index=G)
    append_bmesh(bm_body, make_cylinder_bm(0.06, 0.06, 0.18, 16), pos=(-1.18, 1.46, -0.56), mat_index=C)

    # Central flat-die bed, stationary die housing, rear gib rail & stationary chrome flat die
    append_bmesh(bm_body, make_rounded_box_bm(1.82, 0.14, 0.96, 0.035, 2), pos=(-0.12, 1.07, 0.0), mat_index=D)
    append_bmesh(bm_body, make_rounded_box_bm(0.92, 0.36, 0.34, 0.05, 2), pos=(0.12, 1.28, 0.34), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(1.12, 0.34, 0.24, 0.045, 2), pos=(-0.18, 1.28, -0.24), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.74, 0.20, 0.10, 0.02, 2), pos=(0.12, 1.32, 0.13), mat_index=C)
    # 6 stationary flat-die thread-rolling serration ribs
    for r in range(6):
        append_bmesh(bm_body, make_rounded_box_bm(0.70, 0.014, 0.018, 0.004, 1), pos=(0.12, 1.245 + r * 0.03, 0.078), mat_index=D)
    # 4 black horizontal die-clamping bolts + hex adjusting knobs
    for bx in (-0.18, 0.02, 0.22, 0.42):
        append_bmesh(bm_body, make_cylinder_bm(0.034, 0.034, 0.24, 10), pos=(bx, 1.30, 0.54), rot=(math.pi * 0.5, 0, 0), mat_index=D)
        append_bmesh(bm_body, make_cylinder_bm(0.052, 0.052, 0.06, 6), pos=(bx, 1.30, 0.66), rot=(math.pi * 0.5, 0, 0), mat_index=D)

    # Eccentric crank drive head, top service cover, bearing collar & lube post
    append_bmesh(bm_body, make_rounded_box_bm(0.86, 0.68, 0.64, 0.08, 3), pos=(-0.46, 1.48, -0.44), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.82, 0.08, 0.58, 0.03, 2), pos=(-0.46, 1.86, -0.44), mat_index=G)
    append_bmesh(bm_body, make_cylinder_bm(0.12, 0.12, 0.36, 16), pos=(-0.98, 1.66, -0.62), rot=(math.pi * 0.5, 0, 0), mat_index=G)
    append_bmesh(bm_body, make_cylinder_bm(0.046, 0.046, 0.58, 12), pos=(-0.66, 1.64, -0.34), mat_index=G)

    finalize_mesh_object("01_Main_Pedestal_And_DieBed", bm_body, body_mats, root, col)

    # -----------------------------------------------------------------
    # 2. CURVED GREEN FLYWHEEL BELT GUARD
    # -----------------------------------------------------------------
    bm_guard = bmesh.new()
    append_bmesh(bm_guard, make_flywheel_guard_bm(), pos=(-0.98, 1.66, -0.46), mat_index=0)
    append_bmesh(bm_guard, make_cylinder_bm(0.54, 0.54, 0.045, 28), pos=(-0.98, 1.66, -0.59), rot=(math.pi * 0.5, 0, 0), mat_index=0)
    append_bmesh(bm_guard, make_rounded_box_bm(0.46, 0.68, 0.24, 0.06, 2), pos=(-1.12, 1.16, -0.46), rot=(0, 0, -0.24), mat_index=0)
    finalize_mesh_object("02_Flywheel_Guard_Green", bm_guard, [mats["rl_green"]], root, col)

    # -----------------------------------------------------------------
    # 3. SPINNING BRIGHT-ORANGE 5-SPOKED FLYWHEEL (Own Pivot at Axle)
    # -----------------------------------------------------------------
    bm_fw = bmesh.new()
    append_bmesh(bm_fw, make_torus_bm(0.425, 0.062, major_segs=32, minor_segs=14), mat_index=0)
    append_bmesh(bm_fw, make_cylinder_bm(0.145, 0.145, 0.135, 20), rot=(math.pi * 0.5, 0, 0), mat_index=0)
    for i in range(5):
        ang = (i * math.pi * 2.0) / 5.0
        append_bmesh(
            bm_fw,
            make_rounded_box_bm(0.30, 0.09, 0.072, 0.026, 2),
            pos=(math.cos(ang) * 0.25, math.sin(ang) * 0.25, 0.0),
            rot=(0.0, 0.0, ang),
            mat_index=0,
        )
    append_bmesh(bm_fw, make_cylinder_bm(0.068, 0.068, 0.18, 16), rot=(math.pi * 0.5, 0, 0), mat_index=1)
    fw_obj = finalize_mesh_object(
        "03_Flywheel_Orange_5Spoke",
        bm_fw,
        [mats["flywheel_orange"], mats["chrome"]],
        root,
        col,
        location=three_to_blender_pos((-0.98, 1.66, -0.44)),
    )

    # -----------------------------------------------------------------
    # 4. RECIPROCATING CHROME FLAT-DIE SLIDE CARRIAGE (Own Pivot)
    # -----------------------------------------------------------------
    bm_slide = bmesh.new()
    append_bmesh(bm_slide, make_rounded_box_bm(0.64, 0.22, 0.14, 0.025, 2), mat_index=0)
    for r in range(6):
        append_bmesh(bm_slide, make_rounded_box_bm(0.60, 0.014, 0.016, 0.004, 1), pos=(0.0, -0.075 + r * 0.03, 0.072), mat_index=1)
    slide_obj = finalize_mesh_object(
        "04_Moving_FlatDie_Slide",
        bm_slide,
        [mats["chrome"], mats["dark_steel"]],
        root,
        col,
        location=three_to_blender_pos((-0.04, 1.33, -0.06)),
    )

    # -----------------------------------------------------------------
    # 5. ARTICULATED ROYAL-BLUE LOC-LINE COOLANT HOSE & ORANGE NOZZLE
    # -----------------------------------------------------------------
    hose_ctrl = [
        Vector((-0.42, 1.50, -0.18)),
        Vector((-0.32, 1.84, -0.14)),
        Vector((-0.08, 2.02, -0.04)),
        Vector((0.16, 1.94, 0.02)),
        Vector((0.18, 1.66, 0.04)),
    ]
    bm_hose = bmesh.new()
    up_three = Vector((0.0, 1.0, 0.0))
    steps = 16
    for i in range(steps + 1):
        t = i / steps
        pt = catmull_rom_centripetal_eval(hose_ctrl, t)
        t_prev = max(0.0, t - 0.01)
        t_next = min(1.0, t + 0.01)
        tan = (catmull_rom_centripetal_eval(hose_ctrl, t_next) - catmull_rom_centripetal_eval(hose_ctrl, t_prev)).normalized()
        q = up_three.rotation_difference(tan)
        eul = q.to_euler('XYZ')
        append_bmesh(
            bm_hose,
            make_sphere_bm(0.036, u_segs=12, v_segs=10),
            pos=(pt.x, pt.y, pt.z),
            rot=(eul.x, eul.y, eul.z),
            scale=(0.92, 1.28, 0.92),
            mat_index=0,
        )

    end_pt = catmull_rom_centripetal_eval(hose_ctrl, 1.0)
    end_tan = (end_pt - catmull_rom_centripetal_eval(hose_ctrl, 0.985)).normalized()
    q_end = up_three.rotation_difference(end_tan)
    e_end = q_end.to_euler('XYZ')
    append_bmesh(
        bm_hose,
        make_cylinder_bm(0.016, 0.032, 0.11, 12),
        pos=(end_pt.x + end_tan.x * 0.06, end_pt.y + end_tan.y * 0.06, end_pt.z + end_tan.z * 0.06),
        rot=(e_end.x, e_end.y, e_end.z),
        mat_index=1,
    )
    finalize_mesh_object("05_Coolant_Hose_And_Nozzle", bm_hose, [mats["coolant_blue"], mats["flywheel_orange"]], root, col)

    # -----------------------------------------------------------------
    # 6. GOLDEN CUTTING OIL STREAM, SPLASH DROPLETS & WET OIL POOL
    # -----------------------------------------------------------------
    bm_oil = bmesh.new()
    # Stream + flare
    append_bmesh(bm_oil, make_cylinder_bm(0.011, 0.022, 0.25, 12), pos=(0.194, 1.43, 0.048), mat_index=0)
    append_bmesh(bm_oil, make_cone_bm(0.048, 0.055, 12), pos=(0.194, 1.31, 0.048), mat_index=0)
    # 3 splash droplets around die impact
    for dx, dy, dz in [(0.15, 1.34, 0.08), (0.23, 1.32, 0.01), (0.19, 1.28, 0.09)]:
        append_bmesh(bm_oil, make_sphere_bm(0.016, 10, 8), pos=(dx, dy, dz), mat_index=0)
    # Shimmering oil pool on die bed
    append_bmesh(bm_oil, make_cylinder_bm(0.24, 0.26, 0.014, 20), pos=(0.04, 1.148, 0.045), scale=(1.45, 1.0, 0.72), mat_index=1)
    finalize_mesh_object("06_Cutting_Oil_Flow", bm_oil, [mats["cutting_oil"], mats["cutting_oil_pool"]], root, col)

    # -----------------------------------------------------------------
    # 7. VIBRATORY HOPPER SUPPORT, CATCH PAN & INCLINED FEED RAILS
    # -----------------------------------------------------------------
    bm_feed = bmesh.new()
    feed_mats = [mats["rl_green"], mats["dark_steel"], mats["chrome"]]
    append_bmesh(bm_feed, make_rounded_box_bm(0.86, 0.095, 0.11, 0.025, 2), pos=(1.14, 1.12, -0.06), rot=(0, 0, 0.62), mat_index=0)
    append_bmesh(bm_feed, make_rounded_box_bm(0.76, 0.075, 0.72, 0.025, 2), pos=(1.44, 1.40, -0.06), mat_index=0)
    for sx, sz in [(1.18, -0.30), (1.70, -0.30), (1.18, 0.18), (1.70, 0.18)]:
        append_bmesh(bm_feed, make_cylinder_bm(0.022, 0.022, 0.24, 10), pos=(sx, 1.38, sz), mat_index=1)

    catch_pan_pts = [
        (0.01, -0.05), (0.45, -0.05), (0.65, 0.08), (0.69, 0.13),
        (0.65, 0.15), (0.60, 0.10), (0.42, 0.0), (0.01, 0.0),
    ]
    append_bmesh(bm_feed, make_lathe_bm(catch_pan_pts, segments=32), pos=(1.44, 1.54, -0.06), mat_index=0)
    append_bmesh(bm_feed, make_cylinder_bm(0.38, 0.40, 0.18, 24), pos=(1.44, 1.60, -0.06), mat_index=0)

    # Inclined twin chrome feed rails + bed + clamps + input lift ramp
    append_bmesh(bm_feed, make_rounded_box_bm(1.06, 0.10, 0.24, 0.03, 2), pos=(0.76, 1.72, 0.0), rot=(0, 0, 0.56), mat_index=0)
    append_bmesh(bm_feed, make_rounded_box_bm(0.08, 0.11, 0.28, 0.02, 2), pos=(0.56, 1.62, 0.0), rot=(0, 0, 0.56), mat_index=1)
    append_bmesh(bm_feed, make_rounded_box_bm(0.08, 0.11, 0.28, 0.02, 2), pos=(0.96, 1.88, 0.0), rot=(0, 0, 0.56), mat_index=1)
    append_bmesh(bm_feed, make_rounded_box_bm(1.14, 0.052, 0.044, 0.015, 2), pos=(0.76, 1.79, -0.065), rot=(0, 0, 0.56), mat_index=2)
    append_bmesh(bm_feed, make_rounded_box_bm(1.14, 0.052, 0.044, 0.015, 2), pos=(0.76, 1.79, 0.065), rot=(0, 0, 0.56), mat_index=2)
    append_bmesh(bm_feed, make_rounded_box_bm(0.84, 0.12, 0.32, 0.035, 2), pos=(2.04, 1.34, -0.08), rot=(0, 0, -0.48), mat_index=2)

    finalize_mesh_object("07_Hopper_Support_And_FeedRails", bm_feed, feed_mats, root, col)

    # -----------------------------------------------------------------
    # 8. STAINLESS VIBRATORY HOPPER BOWL + 4 RIM CLAMP BOLTS (Own Pivot)
    # -----------------------------------------------------------------
    bm_bowl = bmesh.new()
    bowl_pts = [
        (0.01, -0.22), (0.39, -0.22), (0.41, -0.18), (0.41, 0.12),
        (0.49, 0.14), (0.51, 0.21), (0.48, 0.25), (0.42, 0.25),
        (0.37, 0.14), (0.35, -0.08), (0.15, -0.10), (0.01, -0.04),
    ]
    append_bmesh(bm_bowl, make_lathe_bm(bowl_pts, segments=36), mat_index=0)
    append_bmesh(bm_bowl, make_cylinder_bm(0.33, 0.28, 0.08, 20), pos=(0, -0.05, 0), mat_index=0)
    append_bmesh(bm_bowl, make_sphere_bm(0.12, 14, 10), pos=(0, 0.02, 0), mat_index=0)
    for i in range(4):
        ang = (i * math.pi) / 2.0 + math.pi / 4.0
        rx = math.cos(ang) * 0.45
        rz = math.sin(ang) * 0.45
        append_bmesh(bm_bowl, make_cylinder_bm(0.018, 0.018, 0.13, 10), pos=(rx, 0.28, rz), mat_index=0)
        append_bmesh(bm_bowl, make_rounded_box_bm(0.085, 0.025, 0.028, 0.008, 2), pos=(rx, 0.34, rz), rot=(0, -ang, 0), mat_index=0)
    finalize_mesh_object(
        "08_Vibratory_Hopper_Bowl",
        bm_bowl,
        [mats["chrome"]],
        root,
        col,
        location=three_to_blender_pos((1.44, 1.90, -0.06)),
    )

    # -----------------------------------------------------------------
    # 9. TALL REAR 4x3 PUSH-BUTTON CONTROL PANEL (Full 3D Sculpted Buttons) + ANDON
    # -----------------------------------------------------------------
    bm_ctrl_base = bmesh.new()
    ctrl_base_mats = [mats["rl_green"], mats["dark_steel"], mats["chrome"], mats["andon_green_on"], mats["andon_off"]]
    append_bmesh(bm_ctrl_base, make_cylinder_bm(0.062, 0.072, 0.88, 16), pos=(-0.36, 1.98, -0.78), mat_index=0)
    # Andon tower beside control panel + sturdy mounting bracket into control panel side
    append_bmesh(bm_ctrl_base, make_rounded_box_bm(0.24, 0.06, 0.06, 0.015, 2), pos=(0.18, 2.34, -0.78), mat_index=1)
    append_bmesh(bm_ctrl_base, make_cylinder_bm(0.032, 0.032, 0.52, 12), pos=(0.28, 2.34, -0.78), mat_index=2)
    append_bmesh(bm_ctrl_base, make_capsule_bm(0.085, 0.06, 16, 5), pos=(0.28, 2.63, -0.78), mat_index=3)  # Green ON
    append_bmesh(bm_ctrl_base, make_capsule_bm(0.085, 0.06, 16, 5), pos=(0.28, 2.79, -0.78), mat_index=4)  # Amber OFF
    append_bmesh(bm_ctrl_base, make_capsule_bm(0.085, 0.06, 16, 5), pos=(0.28, 2.95, -0.78), mat_index=4)  # Red OFF
    append_bmesh(bm_ctrl_base, make_sphere_bm(0.095, 14, 10), pos=(0.28, 3.06, -0.78), mat_index=1)        # Top cap
    finalize_mesh_object("09_ControlMast_And_Andon", bm_ctrl_base, ctrl_base_mats, root, col)

    # Control Panel Head (local transform matching panelPos & panelRot so 3D buttons align cleanly!)
    panel_pos = (-0.36, 2.62, -0.78)
    panel_rot = (0.08, -0.12, 0.0)
    bm_panel = bmesh.new()
    panel_mats = [
        mats["dark_steel"],    # 0
        mats["panel_white"],   # 1
        mats["panel_slate"],   # 2
        mats["chrome"],        # 3
        mats["panel_label"],   # 4
        mats["btn_red"],       # 5
        mats["btn_green"],     # 6
        mats["btn_teal"],      # 7
        mats["btn_sky"],       # 8
        mats["btn_blue"],      # 9
        mats["btn_amber"],     # 10
        mats["btn_red_bright"],# 11
    ]
    # Dark outer housing bezel + white faceplate + dark top nameplate strip
    append_bmesh(bm_panel, make_rounded_box_bm(0.98, 0.74, 0.15, 0.055, 3), mat_index=0)
    append_bmesh(bm_panel, make_rounded_box_bm(0.86, 0.62, 0.024, 0.025, 2), pos=(0.0, 0.0, 0.072), mat_index=1)
    append_bmesh(bm_panel, make_rounded_box_bm(0.42, 0.05, 0.012, 0.008, 2), pos=(0.0, 0.235, 0.085), mat_index=2)

    # 4 x 3 colorful 3D industrial push buttons matching getRlControlPanelTexture()
    btn_grid = [
        [5, 6, 6, 7],
        [8, 6, 9, 6],
        [10, 5, 11, 5],
    ]
    col_xs = [-0.265, -0.088, 0.088, 0.265]
    row_ys = [0.115, -0.04, -0.195]
    for r_idx, cy in enumerate(row_ys):
        for c_idx, cx in enumerate(col_xs):
            bmat = btn_grid[r_idx][c_idx]
            # Dark bezel ring + chrome collar + raised colored dome button + tiny label plate
            append_bmesh(bm_panel, make_cylinder_bm(0.044, 0.046, 0.014, 16), pos=(cx, cy, 0.086), rot=(math.pi * 0.5, 0, 0), mat_index=2)
            append_bmesh(bm_panel, make_cylinder_bm(0.036, 0.038, 0.016, 16), pos=(cx, cy, 0.092), rot=(math.pi * 0.5, 0, 0), mat_index=3)
            append_bmesh(bm_panel, make_sphere_bm(0.030, 14, 10), pos=(cx, cy, 0.097), scale=(1.0, 1.0, 0.55), mat_index=bmat)
            append_bmesh(bm_panel, make_rounded_box_bm(0.074, 0.018, 0.006, 0.003, 1), pos=(cx, cy - 0.056, 0.085), mat_index=4)

    panel_mat_b = three_transform_to_blender_matrix(panel_pos, panel_rot)
    panel_loc, panel_q, _ = panel_mat_b.decompose()
    finalize_mesh_object(
        "10_Control_Panel_4x3",
        bm_panel,
        panel_mats,
        root,
        col,
        location=panel_loc,
        rotation_euler=panel_q.to_euler('XYZ'),
    )

    # -----------------------------------------------------------------
    # 10. BOLTS IN PROCESS (Feed Rails + Flat-Die Gap + Output Chute)
    # -----------------------------------------------------------------
    bm_bolts = bmesh.new()
    # Stage 1: 4 blank bolts gliding down inclined twin chrome rails (hanging upright by hex head)
    for b_idx in range(4):
        bt = (0.12 + b_idx * 0.25) % 1.0
        bx = 1.16 - bt * 0.80
        by = 2.05 - bt * 0.51
        append_bmesh(bm_bolts, make_process_bolt_bm(threaded=False), pos=(bx, by, 0.0), rot=(0.0, bt * 2.4, 0.12), mat_index=1)
    # Stage 2/3: Active blank & polished threaded bolt inside the flat-die channel
    append_bmesh(bm_bolts, make_process_bolt_bm(threaded=False), pos=(0.24, 1.39, 0.045), mat_index=1)
    append_bmesh(bm_bolts, make_process_bolt_bm(threaded=True), pos=(-0.06, 1.39, 0.045), mat_index=0)
    # Stage 4: 2 freshly polished threaded bolts sliding down West output chute
    for c_idx in range(2):
        ct = 0.28 + c_idx * 0.45
        cx = -1.32 - ct * 1.10
        cy = 1.10 - ct * 0.38 - ct * ct * 0.08
        cz = (-0.06 if c_idx == 0 else 0.06) + math.sin(ct * 8.0) * 0.03
        append_bmesh(bm_bolts, make_process_bolt_bm(threaded=True), pos=(cx, cy, cz), rot=(ct * 5.2, ct * 3.1, math.pi * 0.5 - 0.34), mat_index=0)
    finalize_mesh_object("11_Bolts_In_Process", bm_bolts, [mats["chrome"], mats["silver"]], root, col)

    # -----------------------------------------------------------------
    # 11. OUTPUT CHUTE, OUTPUT GREEN BOX, INPUT BLUE TOTE & BOLT MOUNDS
    # -----------------------------------------------------------------
    bm_io = bmesh.new()
    io_mats = [mats["rl_green"], mats["dark_steel"], mats["tote_blue"], mats["chrome"], mats["silver"], mats["safety_yellow"]]
    # Output chute (-1.82) + output finished-bolt green box (-2.65)
    append_bmesh(bm_io, make_rounded_box_bm(1.04, 0.085, 0.48, 0.03, 2), pos=(-1.82, 0.88, 0.0), rot=(0, 0, 0.34), mat_index=0)
    append_bmesh(bm_io, make_rounded_box_bm(1.04, 0.20, 0.048, 0.016, 2), pos=(-1.82, 0.96, -0.24), rot=(0, 0, 0.34), mat_index=0)
    append_bmesh(bm_io, make_rounded_box_bm(1.04, 0.20, 0.048, 0.016, 2), pos=(-1.82, 0.96, 0.24), rot=(0, 0, 0.34), mat_index=0)
    append_bmesh(bm_io, make_rounded_box_bm(0.96, 0.52, 0.96, 0.10, 3), pos=(-2.65, 0.27, 0.0), mat_index=0)
    append_bmesh(bm_io, make_rounded_box_bm(1.02, 0.06, 1.02, 0.025, 2), pos=(-2.65, 0.53, 0.0), mat_index=1)
    # Input stand + blue blank-bolt tote (+2.65)
    append_bmesh(bm_io, make_rounded_box_bm(1.12, 0.28, 1.12, 0.08, 3), pos=(2.65, 0.14, 0.0), mat_index=1)
    append_bmesh(bm_io, make_rounded_box_bm(1.00, 0.70, 1.00, 0.12, 3), pos=(2.65, 0.62, 0.0), mat_index=2)
    # Heaped 3D bolt mounds inside both boxes
    append_bolt_mound(bm_io, chrome_idx=3, silver_idx=4, cx=-2.65, base_y=0.51, cz=0.0, w=0.84, d=0.84, mound_h=0.20, bolt_count=52, seed=109, peak_off_x=0.09, bolt_scale=1.0)
    append_bolt_mound(bm_io, chrome_idx=3, silver_idx=4, cx=2.65, base_y=0.94, cz=0.0, w=0.84, d=0.84, mound_h=0.16, bolt_count=44, seed=137, bolt_scale=0.96)
    # Yellow floor safety frames around Input (+2.65) and Output (-2.65)
    append_yellow_floor_frame(bm_io, 5, 2.65, 0.0, 1.38, 1.38, 0.085)
    append_yellow_floor_frame(bm_io, 5, -2.65, 0.0, 1.32, 1.32, 0.085)
    finalize_mesh_object("12_Input_Output_Boxes_And_BoltMounds", bm_io, io_mats, root, col)

    # -----------------------------------------------------------------
    # 12. OPERATOR LOADING PLATFORM STAIRS & YELLOW SAFETY HANDRAILS
    # -----------------------------------------------------------------
    bm_stairs = bmesh.new()
    st_z = -1.16
    st_z_n = -1.48
    st_z_s = -0.84
    # Dark steel deck, steps, stringers, legs & foot pads
    append_bmesh(bm_stairs, make_rounded_box_bm(0.72, 0.06, 0.68, 0.02, 2), pos=(1.48, 0.66, st_z), mat_index=0)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.28, 0.05, 0.64, 0.015, 2), pos=(2.01, 0.44, st_z), mat_index=0)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.28, 0.05, 0.64, 0.015, 2), pos=(2.27, 0.22, st_z), mat_index=0)
    for zs in (st_z_n, st_z_s):
        append_bmesh(bm_stairs, make_rounded_box_bm(0.86, 0.07, 0.042, 0.015, 2), pos=(2.12, 0.36, zs), rot=(0, 0, -0.76), mat_index=0)
        for lx in (1.15, 1.81):
            append_bmesh(bm_stairs, make_rounded_box_bm(0.062, 0.66, 0.062, 0.018, 2), pos=(lx, 0.33, zs), mat_index=0)
            append_bmesh(bm_stairs, make_rounded_box_bm(0.11, 0.024, 0.11, 0.008, 1), pos=(lx, 0.012, zs), mat_index=0)
        append_bmesh(bm_stairs, make_rounded_box_bm(0.062, 0.22, 0.062, 0.018, 2), pos=(2.44, 0.11, zs), mat_index=0)
        append_bmesh(bm_stairs, make_rounded_box_bm(0.11, 0.024, 0.11, 0.008, 1), pos=(2.44, 0.012, zs), mat_index=0)

    # Yellow safety trim, step noses & handrails
    append_bmesh(bm_stairs, make_rounded_box_bm(0.74, 0.066, 0.045, 0.014, 2), pos=(1.48, 0.66, st_z_n), mat_index=1)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.74, 0.066, 0.045, 0.014, 2), pos=(1.48, 0.66, st_z_s), mat_index=1)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.045, 0.066, 0.68, 0.014, 2), pos=(1.14, 0.66, st_z), mat_index=1)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.04, 0.054, 0.64, 0.012, 2), pos=(2.15, 0.44, st_z), mat_index=1)
    append_bmesh(bm_stairs, make_rounded_box_bm(0.04, 0.054, 0.64, 0.012, 2), pos=(2.41, 0.22, st_z), mat_index=1)
    for px, pz in [(1.15, st_z_n), (1.81, st_z_n), (1.15, st_z_s), (1.81, st_z_s)]:
        append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.90, 12), pos=(px, 1.11, pz), mat_index=1)
        append_bmesh(bm_stairs, make_sphere_bm(0.028, 10, 8), pos=(px, 1.56, pz), mat_index=1)
    for pz in (st_z_n, st_z_s):
        append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.72, 12), pos=(2.44, 0.56, pz), mat_index=1)
        append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.92, 12), pos=(2.125, 1.24, pz), rot=(0, 0, 0.78), mat_index=1)
        append_bmesh(bm_stairs, make_sphere_bm(0.028, 10, 8), pos=(2.44, 0.92, pz), mat_index=1)
    append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.68, 12), pos=(1.48, 1.56, st_z_n), rot=(0, 0, math.pi * 0.5), mat_index=1)
    append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.68, 12), pos=(1.48, 1.14, st_z_n), rot=(0, 0, math.pi * 0.5), mat_index=1)
    append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.68, 12), pos=(1.15, 1.56, st_z), rot=(math.pi * 0.5, 0, 0), mat_index=1)
    append_bmesh(bm_stairs, make_cylinder_bm(0.022, 0.022, 0.68, 12), pos=(1.15, 1.14, st_z), rot=(math.pi * 0.5, 0, 0), mat_index=1)
    finalize_mesh_object("13_Operator_Loading_Stairs", bm_stairs, [mats["dark_steel"], mats["safety_yellow"]], root, col)

    # -----------------------------------------------------------------
    # 13. EMBEDDED SEAMLESS LOOP ANIMATION (Flywheel Spin + Flat-Die Stroke)
    # -----------------------------------------------------------------
    scene.frame_start = 1
    scene.frame_end = 60

    # Flywheel spins smoothly 360 deg around Blender Y axis (= Three.js -Z axle)
    fw_obj.rotation_mode = "XYZ"
    fw_obj.rotation_euler = (0.0, 0.0, 0.0)
    fw_obj.keyframe_insert(data_path="rotation_euler", frame=1)
    fw_obj.rotation_euler = (0.0, math.pi * 2.0, 0.0)
    fw_obj.keyframe_insert(data_path="rotation_euler", frame=61)
    if fw_obj.animation_data and fw_obj.animation_data.action:
        fw_obj.animation_data.action.name = "Rolling_Operation_Flywheel"
        for fcu in fw_obj.animation_data.action.fcurves:
            for kp in fcu.keyframe_points:
                kp.interpolation = "LINEAR"

    # Moving Flat-Die Slide reciprocates smoothly along X (+/- 0.20 m)
    base_sx, base_sy, base_sz = slide_obj.location
    for frame, offset_x in [(1, 0.0), (16, 0.20), (31, 0.0), (46, -0.20), (61, 0.0)]:
        slide_obj.location = (base_sx + offset_x, base_sy, base_sz)
        slide_obj.keyframe_insert(data_path="location", frame=frame)
    if slide_obj.animation_data and slide_obj.animation_data.action:
        slide_obj.animation_data.action.name = "Rolling_Operation_DieSlide"

    scene.frame_set(1)
    return root, col


def render_preview(preview_path):
    """Render a clean 3/4 studio preview PNG with EEVEE Next so we can visually inspect the exported model."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = preview_path

    # Bright neutral studio world
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14, 0.17, 0.22, 1.0)
        bg.inputs["Strength"].default_value = 1.2

    # Key + Fill + Rim lights
    preview_objs = []
    for name, loc, rot, energy, color in [
        ("KeyLight", (4.5, -5.5, 6.2), (0.85, 0.1, 0.65), 1400.0, (1.0, 0.97, 0.92)),
        ("FillLight", (-5.5, -3.5, 4.0), (1.0, -0.1, -0.9), 650.0, (0.78, 0.88, 1.0)),
        ("RimLight", (-1.0, 6.0, 4.5), (-0.9, 0.0, 0.0), 800.0, (0.92, 0.96, 1.0)),
    ]:
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = 3.2
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        scene.collection.objects.link(lobj)
        preview_objs.append(lobj)

    # 3/4 Hero Camera framing full station including output box, machine, hopper, input tote & loading stairs
    cdata = bpy.data.cameras.new("PreviewCamera")
    cdata.lens = 40.0
    cam = bpy.data.objects.new("PreviewCamera", cdata)
    cam.location = Vector((-4.2, -7.2, 3.6))
    direction = Vector((0.0, 0.0, 1.2)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    preview_objs.append(cam)

    bpy.ops.render.render(write_still=True)

    # Clean up temporary preview lighting/camera so .blend stays pure asset-only
    for obj in preview_objs:
        bpy.data.objects.remove(obj, do_unlink=True)
    scene.camera = None


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    export_dir = os.path.join(project_root, "exports")
    os.makedirs(export_dir, exist_ok=True)

    glb_path = os.path.join(export_dir, "mesin-rolling-shts.glb")
    blend_path = os.path.join(export_dir, "mesin-rolling-shts.blend")

    # Optional preview path passed after "--"
    preview_path = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        if extra:
            preview_path = extra[0]

    build_rolling_machine()

    # Export clean glTF 2.0 binary (.glb)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_animations=True,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
    )

    # Save native editable Blender 4.2 scene (.blend)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # Render preview PNG if requested
    if preview_path:
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        render_preview(preview_path)

    print(f"EXPORT_OK_GLB: {glb_path}")
    print(f"EXPORT_OK_BLEND: {blend_path}")
    if preview_path:
        print(f"PREVIEW_OK: {preview_path}")


if __name__ == "__main__":
    main()
