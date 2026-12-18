"""
Blender 4.2 Headless Builder & GLB Exporter for PT Saga Hikari Tekindo Sejati — Plan 2
Cold Heading Machine (Mesin Heading).

Faithfully reproduces the complete 3D Cold Heading station from:
  - src/three/machinePrefabs.ts (getColdHeadingPrefab)
  - src/components/scene/ColdHeadingMachine.tsx
  - src/three/materials.ts (hdGreen, hdRollGreen, hdWireCoilBundle, hdWireArc, etc.)
  - src/three/geometryUtils.ts (pushBoltMoundParts)
  - src/three/textures.ts (getHmiScreenTexture, getBoxTagTexture)

Outputs:
  - exports/mesin-heading-shts.glb   (glTF 2.0 binary, Y-up, PBR materials + loop animations)
  - exports/mesin-heading-shts.blend (native Blender 4.2 editable scene)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


# =====================================================================
# COORDINATE CONVERSION: Three.js (Y-up, +Z front) -> Blender (Z-up, -Y front)
# Station X is centered around X=0 by shifting local Three.js X by +2.15 m
# =====================================================================
STATION_OFFSET_X = 2.15

M_THREE_TO_BLENDER = Matrix((
    (1.0,  0.0,  0.0, 0.0),
    (0.0,  0.0, -1.0, 0.0),
    (0.0,  1.0,  0.0, 0.0),
    (0.0,  0.0,  0.0, 1.0),
))
M_BLENDER_TO_THREE = M_THREE_TO_BLENDER.inverted()


def shift_pos(pos):
    return (pos[0] + STATION_OFFSET_X, pos[1], pos[2])


def three_to_blender_pos(pos, centered=True):
    p = shift_pos(pos) if centered else pos
    return Vector((p[0], -p[2], p[1]))


def three_transform_to_blender_matrix(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Exact similarity transform M * T_three * M^-1 for Three.js XYZ Euler transforms."""
    t_mat = Matrix.Translation(Vector(pos))
    r_mat = Euler((rot[0], rot[1], rot[2]), "XYZ").to_matrix().to_4x4()
    s_mat = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    t_three = t_mat @ r_mat @ s_mat
    return M_THREE_TO_BLENDER @ t_three @ M_BLENDER_TO_THREE


def srgb_hex_to_linear(hex_int):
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
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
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
    return mat


def build_materials():
    return {
        "hd_green": make_pbr_mat("HD_EmeraldGreen", 0x26A662, roughness=0.32, metallic=0.12, coat_weight=0.68, coat_roughness=0.20),
        "hd_roll_green": make_pbr_mat("HD_RollStandGreen", 0x3BC97D, roughness=0.34, metallic=0.14, coat_weight=0.58, coat_roughness=0.24),
        "cast_iron": make_pbr_mat("HD_CastIron", 0x303A49, roughness=0.52, metallic=0.38, coat_weight=0.25, coat_roughness=0.36),
        "dark_steel": make_pbr_mat("HD_DarkSteel", 0x262E3A, roughness=0.42, metallic=0.48, coat_weight=0.28, coat_roughness=0.32),
        "chrome": make_pbr_mat("HD_ChromeMetal", 0xEEF3F9, roughness=0.16, metallic=0.88),
        "silver": make_pbr_mat("HD_SilverMetal", 0xDCE4EE, roughness=0.24, metallic=0.76),
        "wire_coil_45k": make_pbr_mat("HD_WireCoil45K", 0x8B99AB, roughness=0.28, metallic=0.82),
        "accent_red": make_pbr_mat("HD_AccentRed", 0xE84142, roughness=0.30, metallic=0.14, coat_weight=0.62, coat_roughness=0.20),
        "panel_white": make_pbr_mat("HD_PanelWhite", 0xF6F8FB, roughness=0.30, metallic=0.06, coat_weight=0.50, coat_roughness=0.24),
        "safety_yellow": make_pbr_mat("HD_SafetyYellow", 0xFACC15, roughness=0.34, metallic=0.08, coat_weight=0.45, coat_roughness=0.25),
        "tote_blue": make_pbr_mat("HD_ToteBlue", 0x3B82F6, roughness=0.34, metallic=0.10, coat_weight=0.55, coat_roughness=0.24),
        "tag_good_bg": make_pbr_mat("HD_TagGoodBlue", 0x1D4ED8, roughness=0.35, metallic=0.04),
        "tag_ng_bg": make_pbr_mat("HD_TagNGRed", 0xDC2626, roughness=0.35, metallic=0.04),
        "hmi_bg": make_pbr_mat("HD_HmiNavyScreen", 0x0F1B2D, roughness=0.18, metallic=0.10, coat_weight=0.65, coat_roughness=0.10),
        "hmi_header": make_pbr_mat("HD_HmiEmeraldBar", 0x22C55E, roughness=0.22, metallic=0.0, emission_hex=0x22C55E, emission_strength=0.9),
        "hmi_bar": make_pbr_mat("HD_HmiCyanBar", 0x60A5FA, roughness=0.22, metallic=0.0, emission_hex=0x60A5FA, emission_strength=0.75),
        "andon_green_on": make_pbr_mat("HD_AndonGreenOn", 0x22C55E, roughness=0.20, metallic=0.0, emission_hex=0x22C55E, emission_strength=1.4),
        "andon_off": make_pbr_mat("HD_AndonOff", 0x374151, roughness=0.30, metallic=0.08),
    }


# =====================================================================
# BMESH PRIMITIVE BUILDERS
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
    return make_cylinder_bm(0.0, radius, height, segments=segments)


def make_sphere_bm(radius, u_segs=14, v_segs=10, hemi=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    if hemi:
        to_del = [v for v in bm.verts if v.co.z < -0.001]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
        boundary_edges = [e for e in bm.edges if e.is_boundary]
        if boundary_edges:
            bmesh.ops.contextual_create(bm, geom=boundary_edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_capsule_bm(radius, length, segs=14, ring_segs=5):
    bm = bmesh.new()
    half = length * 0.5
    rings = []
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

    bot = rings[0][0]
    for s in range(segs):
        bm.faces.new((bot, rings[1][(s + 1) % segs], rings[1][s]))
    for r_idx in range(1, len(rings) - 2):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    top = rings[-1][0]
    last = rings[-2]
    for s in range(segs):
        bm.faces.new((last[s], last[(s + 1) % segs], top))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_torus_bm(major_r, minor_r, major_segs=26, minor_segs=10):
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


def catmull_rom_eval(pts, t):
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


def make_tube_along_curve_bm(ctrl_pts_three, radius=0.032, tubular_segs=32, radial_segs=10):
    """Smooth circular tube along Three.js Catmull-Rom curve, returned directly in Blender Z-up space."""
    pts = [catmull_rom_eval(ctrl_pts_three, i / tubular_segs) for i in range(tubular_segs + 1)]
    # Map curve points into Blender space
    bpts = [Vector((p.x, -p.z, p.y)) for p in pts]

    # Parallel transport frames for twist-free circular cross-sections
    tangents = []
    for i in range(len(bpts)):
        if i == 0:
            t = (bpts[1] - bpts[0]).normalized()
        elif i == len(bpts) - 1:
            t = (bpts[-1] - bpts[-2]).normalized()
        else:
            t = (bpts[i + 1] - bpts[i - 1]).normalized()
        tangents.append(t)

    up_ref = Vector((0.0, 0.0, 1.0))
    if abs(tangents[0].dot(up_ref)) > 0.92:
        up_ref = Vector((0.0, 1.0, 0.0))
    normal = tangents[0].cross(up_ref).normalized()
    binormal = tangents[0].cross(normal).normalized()

    bm = bmesh.new()
    rings = []
    for i, pt in enumerate(bpts):
        if i > 0:
            rot_q = tangents[i - 1].rotation_difference(tangents[i])
            normal = (rot_q @ normal).normalized()
            binormal = tangents[i].cross(normal).normalized()
        ring = []
        for s in range(radial_segs):
            a = (2.0 * math.pi * s) / radial_segs
            offset = (normal * math.cos(a) + binormal * math.sin(a)) * radius
            ring.append(bm.verts.new(pt + offset))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(radial_segs):
            sn = (s + 1) % radial_segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    # Cap tube ends
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_single_hex_bolt_bm():
    bm = bmesh.new()
    append_bmesh(bm, make_cylinder_bm(0.036, 0.036, 0.026, segments=6), pos=(0, 0.048, 0))
    append_bmesh(bm, make_cylinder_bm(0.02, 0.02, 0.095, segments=6), pos=(0, -0.012, 0))
    append_bmesh(bm, make_cone_bm(0.02, 0.016, segments=6), pos=(0, -0.068, 0), rot=(math.pi, 0, 0))
    return bm


def det_rand(seed):
    x = math.sin(seed * 127.1 + 311.7) * 43758.5453123
    return x - math.floor(x)


def append_bolt_mound(bm, chrome_idx, silver_idx, cx, base_y, cz, w, d, mound_h, bolt_count, seed, peak_off_x=0.0, peak_off_z=0.0, bolt_scale=1.0):
    append_bmesh(
        bm,
        make_sphere_bm(1.0, u_segs=14, v_segs=8, hemi=True),
        pos=shift_pos((cx + peak_off_x * 0.35, base_y - 0.025, cz + peak_off_z * 0.35)),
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
            pos=shift_pos((cx + lx, ly, cz + lz)),
            rot=(rx, ry, rz),
            scale=(sc, sc, sc),
            mat_index=m_idx,
        )


def append_box_tag(bm, white_idx, color_idx, pos, rot=(0, 0, 0), w=0.32, h=0.14):
    """Sculpted crisp 2-layer box tag badge (white border frame + colored center plate)."""
    tag_bm = bmesh.new()
    append_bmesh(tag_bm, make_rounded_box_bm(w, h, 0.012, 0.012, 2), mat_index=0)
    append_bmesh(tag_bm, make_rounded_box_bm(w * 0.86, h * 0.78, 0.016, 0.010, 2), pos=(0, 0, 0.002), mat_index=1)
    # Remap materials 0->white_idx, 1->color_idx when merging
    mat = three_transform_to_blender_matrix(shift_pos(pos), rot, (1, 1, 1))
    tag_bm.transform(mat)
    vert_map = {v: bm.verts.new(v.co) for v in tag_bm.verts}
    bm.verts.ensure_lookup_table()
    for f in tag_bm.faces:
        try:
            nf = bm.faces.new([vert_map[v] for v in f.verts])
            nf.material_index = white_idx if f.material_index == 0 else color_idx
            nf.smooth = True
        except ValueError:
            pass
    tag_bm.free()


def append_yellow_floor_frame(bm, mat_idx, cx, cz, w, d, thick=0.085):
    y = 0.018
    append_bmesh(bm, make_rounded_box_bm(w, 0.032, thick, 0.012, 2), pos=shift_pos((cx, y, cz - d / 2 + thick / 2)), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(w, 0.032, thick, 0.012, 2), pos=shift_pos((cx, y, cz + d / 2 - thick / 2)), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(thick, 0.032, d - thick * 2, 0.012, 2), pos=shift_pos((cx - w / 2 + thick / 2, y, cz)), mat_index=mat_idx)
    append_bmesh(bm, make_rounded_box_bm(thick, 0.032, d - thick * 2, 0.012, 2), pos=shift_pos((cx + w / 2 - thick / 2, y, cz)), mat_index=mat_idx)


def finalize_mesh_object(name, bm, materials_list, parent, collection, location=(0, 0, 0), rotation_euler=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name + "_Mesh")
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
    obj.rotation_euler = Euler(rotation_euler, "XYZ")
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent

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
# MAIN COLD HEADING MACHINE BUILDER
# =====================================================================
def build_heading_machine():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.render.fps = 30

    col = bpy.data.collections.new("Mesin_Heading_SHTS")
    scene.collection.children.link(col)

    mats = build_materials()

    root = bpy.data.objects.new("Mesin_Heading_SHTS_Root", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.6
    col.objects.link(root)

    # -----------------------------------------------------------------
    # 1. MAIN L-SHAPED COLD HEADING BODY, CAST-IRON BASE & DIRECT CHUTE
    # -----------------------------------------------------------------
    bm_body = bmesh.new()
    body_mats = [mats["hd_green"], mats["cast_iron"], mats["dark_steel"]]
    G, CI, D = 0, 1, 2

    # Cast-iron L-shaped heavy base + right extension base
    append_bmesh(bm_body, make_rounded_box_bm(2.04, 0.44, 2.26, 0.10, 3), pos=shift_pos((-0.45, 0.24, -0.05)), mat_index=CI)
    append_bmesh(bm_body, make_rounded_box_bm(2.86, 0.44, 1.66, 0.10, 3), pos=shift_pos((1.95, 0.24, 0.26)), mat_index=CI)
    append_bmesh(bm_body, make_rounded_box_bm(1.42, 0.24, 1.00, 0.06, 2), pos=shift_pos((2.85, 0.14, 1.52)), mat_index=CI)

    # Emerald-green Pixar rounded L-shaped body + upper hood + rear-right extension
    append_bmesh(bm_body, make_rounded_box_bm(1.92, 1.24, 2.14, 0.16, 3), pos=shift_pos((-0.45, 1.04, -0.05)), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(2.74, 1.24, 1.54, 0.16, 3), pos=shift_pos((1.95, 1.04, 0.26)), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(2.55, 0.44, 1.32, 0.14, 3), pos=shift_pos((1.15, 1.84, 0.18)), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(1.36, 0.96, 0.94, 0.13, 3), pos=shift_pos((2.85, 0.70, 1.52)), mat_index=G)

    # Direct GOOD discharge chute feeding front-North output box
    append_bmesh(bm_body, make_rounded_box_bm(0.62, 0.09, 0.38, 0.03, 2), pos=shift_pos((-1.62, 0.86, -0.78)), rot=(0, 0, 0.42), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.62, 0.14, 0.04, 0.015, 2), pos=shift_pos((-1.62, 0.91, -0.97)), rot=(0, 0, 0.42), mat_index=G)
    append_bmesh(bm_body, make_rounded_box_bm(0.62, 0.14, 0.04, 0.015, 2), pos=shift_pos((-1.62, 0.91, -0.59)), rot=(0, 0, 0.42), mat_index=G)

    # 6 leveling feet under L-body + recessed service bay + cooling louvers
    for fx, fz in [(-1.32, -1.04), (-1.32, 0.94), (0.42, -1.04), (0.42, 0.94), (3.20, -0.44), (3.20, 0.94)]:
        append_bmesh(bm_body, make_cylinder_bm(0.12, 0.15, 0.08, 16), pos=shift_pos((fx, 0.04, fz)), mat_index=D)
    append_bmesh(bm_body, make_rounded_box_bm(0.84, 0.72, 0.16, 0.05, 2), pos=shift_pos((-0.45, 0.94, 0.98)), mat_index=D)
    for ly in (0.56, 0.74, 0.92):
        append_bmesh(bm_body, make_rounded_box_bm(0.90, 0.07, 0.06, 0.025, 2), pos=shift_pos((2.85, ly, 2.00)), mat_index=D)

    finalize_mesh_object("01_Main_Heading_LBody_And_Base", bm_body, body_mats, root, col)

    # -----------------------------------------------------------------
    # 2. ELECTRICAL CONTROL CABINET, 3D GLOWING HMI SCREEN & WHITE BOX
    # -----------------------------------------------------------------
    bm_elec = bmesh.new()
    elec_mats = [
        mats["dark_steel"],   # 0
        mats["panel_white"],  # 1
        mats["accent_red"],   # 2
        mats["hmi_bg"],       # 3
        mats["hmi_header"],   # 4
        mats["hmi_bar"],      # 5
    ]
    # Electrical cabinet (38x73cm recess) + red E-stop mushroom button
    append_bmesh(bm_elec, make_rounded_box_bm(1.12, 1.36, 0.62, 0.10, 3), pos=shift_pos((1.42, 0.96, -0.88)), mat_index=0)
    append_bmesh(bm_elec, make_sphere_bm(0.052, 14, 10), pos=shift_pos((1.82, 1.66, -0.96)), mat_index=2)

    # Sloped 3D HMI Display Panel on top-North face of electrical cabinet
    # Matches Three.js: hmiPlane.rotateX(-0.55) placed at [1.42, 1.66, -0.96], rot [0, PI, 0]
    hmi_bm = bmesh.new()
    append_bmesh(hmi_bm, make_rounded_box_bm(0.60, 0.38, 0.04, 0.02, 2), mat_index=0)
    append_bmesh(hmi_bm, make_rounded_box_bm(0.54, 0.32, 0.018, 0.012, 2), pos=(0, 0, 0.018), mat_index=3)
    # Glowing emerald top status bar
    append_bmesh(hmi_bm, make_rounded_box_bm(0.48, 0.048, 0.010, 0.006, 1), pos=(0, 0.105, 0.028), mat_index=4)
    # 6 glowing blue telemetry bars matching getHmiScreenTexture()
    for i in range(6):
        bh = 0.055 + ((i * 23) % 58) * 0.0020
        bx = -0.20 + i * 0.08
        by = -0.115 + bh * 0.5
        append_bmesh(hmi_bm, make_rounded_box_bm(0.052, bh, 0.010, 0.006, 1), pos=(bx, by, 0.028), mat_index=5)

    # Compose Three.js transform: pos(1.42, 1.66, -0.96) * rotY(PI) * rotX(-0.55)
    t_hmi_three = (
        Matrix.Translation(Vector(shift_pos((1.42, 1.66, -0.96))))
        @ Euler((0.0, math.pi, 0.0), "XYZ").to_matrix().to_4x4()
        @ Euler((-0.55, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    )
    hmi_bm.transform(M_THREE_TO_BLENDER @ t_hmi_three @ M_BLENDER_TO_THREE)
    vmap = {v: bm_elec.verts.new(v.co) for v in hmi_bm.verts}
    bm_elec.verts.ensure_lookup_table()
    for f in hmi_bm.faces:
        try:
            nf = bm_elec.faces.new([vmap[v] for v in f.verts])
            nf.material_index = f.material_index
            nf.smooth = True
        except ValueError:
            pass
    hmi_bm.free()

    # Left-side white 59x59 utility box + dark top rim
    append_bmesh(bm_elec, make_rounded_box_bm(0.76, 0.52, 0.76, 0.09, 3), pos=shift_pos((-0.15, 0.28, -1.68)), mat_index=1)
    append_bmesh(bm_elec, make_rounded_box_bm(0.80, 0.055, 0.80, 0.022, 2), pos=shift_pos((-0.15, 0.54, -1.68)), mat_index=0)

    finalize_mesh_object("02_Electrical_Cabinet_HMI_And_WhiteBox", bm_elec, elec_mats, root, col)

    # -----------------------------------------------------------------
    # 3. WIRE STRAIGHTENER ARM, ROLLERS & CURVED STEEL WIRE FEED ARC
    # -----------------------------------------------------------------
    bm_wire = bmesh.new()
    append_bmesh(bm_wire, make_rounded_box_bm(1.18, 0.20, 0.32, 0.07, 2), pos=shift_pos((-1.62, 1.24, 0.58)), mat_index=0)
    for rx in (-1.25, -1.48, -1.71, -1.94):
        append_bmesh(bm_wire, make_capsule_bm(0.058, 0.08, 12, 5), pos=shift_pos((rx, 1.37, 0.58)), mat_index=1)

    wire_arc_ctrl = [
        Vector(shift_pos((-6.60, 0.92, 0.64))),
        Vector(shift_pos((-5.20, 1.38, 0.62))),
        Vector(shift_pos((-3.30, 1.44, 0.60))),
        Vector(shift_pos((-1.42, 1.24, 0.58))),
    ]
    append_bmesh(bm_wire, make_tube_along_curve_bm(wire_arc_ctrl, radius=0.032, tubular_segs=36, radial_segs=10), mat_index=1)
    finalize_mesh_object("03_Wire_Straightener_And_FeedArc", bm_wire, [mats["accent_red"], mats["chrome"]], root, col)

    # -----------------------------------------------------------------
    # 4. SPINNING RED 6-SPOKE FLYWHEEL (Own Pivot at Rear-East Axle)
    # -----------------------------------------------------------------
    bm_fw = bmesh.new()
    # Built in local flywheel space (ring in XY, axle along Z), then object rotated Y=+90 deg -> axle along X!
    append_bmesh(bm_fw, make_torus_bm(0.54, 0.11, major_segs=32, minor_segs=14), mat_index=0)
    for k in range(3):
        append_bmesh(bm_fw, make_rounded_box_bm(1.00, 0.095, 0.09, 0.04, 2), rot=(0.0, 0.0, (k * math.pi) / 3.0), mat_index=0)
    append_bmesh(bm_fw, make_cylinder_bm(0.17, 0.17, 0.20, 20), rot=(math.pi * 0.5, 0.0, 0.0), mat_index=1)
    append_bmesh(bm_fw, make_sphere_bm(0.15, 16, 12), pos=(0.0, 0.0, 0.10), mat_index=1)

    # Transform matching ColdHeadingMachine: pos=[3.68, 1.38, 0.42], rot=[0, PI/2, 0]
    fw_mat = three_transform_to_blender_matrix(shift_pos((3.68, 1.38, 0.42)), (0.0, math.pi * 0.5, 0.0))
    fw_loc, fw_q, _ = fw_mat.decompose()
    fw_obj = finalize_mesh_object(
        "04_Flywheel_Red_6Spoke",
        bm_fw,
        [mats["accent_red"], mats["chrome"]],
        root,
        col,
        location=fw_loc,
        rotation_euler=fw_q.to_euler("XYZ"),
    )

    # -----------------------------------------------------------------
    # 5. RECIPROCATING CHROME PUNCH SLIDE BLOCK & INTERNAL GEAR
    # -----------------------------------------------------------------
    bm_slide = bmesh.new()
    append_bmesh(bm_slide, make_rounded_box_bm(0.56, 0.38, 0.52, 0.09, 3), mat_index=0)
    slide_obj = finalize_mesh_object(
        "05_Punch_Slide_Block",
        bm_slide,
        [mats["chrome"]],
        root,
        col,
        location=three_to_blender_pos((-0.78, 1.54, 0.12)),
    )

    bm_gear = bmesh.new()
    append_bmesh(bm_gear, make_cylinder_bm(0.24, 0.24, 0.14, 20), rot=(math.pi * 0.5, 0.0, 0.0), mat_index=0)
    finalize_mesh_object(
        "06_Internal_Drive_Gear",
        bm_gear,
        [mats["chrome"]],
        root,
        col,
        location=three_to_blender_pos((-0.45, 0.94, 0.95)),
    )

    # -----------------------------------------------------------------
    # 6. OPENABLE ROUNDED SERVICE DOOR (Own Hinge Pivot at [-0.86, 0.94, 1.06])
    # -----------------------------------------------------------------
    bm_door = bmesh.new()
    append_bmesh(bm_door, make_rounded_box_bm(0.84, 0.74, 0.07, 0.03, 2), pos=(0.42, 0.0, 0.0), mat_index=0)
    append_bmesh(bm_door, make_capsule_bm(0.028, 0.15, 12, 5), pos=(0.74, 0.0, 0.05), mat_index=1)
    append_bmesh(bm_door, make_rounded_box_bm(0.28, 0.12, 0.012, 0.005, 1), pos=(0.42, 0.18, 0.038), mat_index=2)
    finalize_mesh_object(
        "07_Service_Door_Green",
        bm_door,
        [mats["hd_green"], mats["chrome"], mats["safety_yellow"]],
        root,
        col,
        location=three_to_blender_pos((-0.86, 0.94, 1.06)),
    )

    # -----------------------------------------------------------------
    # 7. 3-TIER CAPSULE ANDON SIGNAL TOWER
    # -----------------------------------------------------------------
    bm_andon = bmesh.new()
    append_bmesh(bm_andon, make_cylinder_bm(0.034, 0.034, 0.68, 12), pos=shift_pos((2.32, 2.34, -0.32)), mat_index=0)
    append_bmesh(bm_andon, make_capsule_bm(0.085, 0.06, 16, 5), pos=shift_pos((2.32, 2.65, -0.32)), mat_index=2)  # Green ON
    append_bmesh(bm_andon, make_capsule_bm(0.085, 0.06, 16, 5), pos=shift_pos((2.32, 2.81, -0.32)), mat_index=3)  # Amber OFF
    append_bmesh(bm_andon, make_capsule_bm(0.085, 0.06, 16, 5), pos=shift_pos((2.32, 2.97, -0.32)), mat_index=3)  # Red OFF
    append_bmesh(bm_andon, make_sphere_bm(0.095, 14, 10), pos=shift_pos((2.32, 3.07, -0.32)), mat_index=1)        # Top Cap
    finalize_mesh_object(
        "08_Andon_Signal_Tower",
        bm_andon,
        [mats["chrome"], mats["dark_steel"], mats["andon_green_on"], mats["andon_off"]],
        root,
        col,
    )

    # -----------------------------------------------------------------
    # 8. CIRCULAR 6-SPOKE MATERIAL / ROLLING STAND (x = -6.6)
    # -----------------------------------------------------------------
    bm_stand = bmesh.new()
    append_bmesh(bm_stand, make_cylinder_bm(1.24, 1.30, 0.16, 36), pos=shift_pos((-6.60, 0.08, 0.0)), mat_index=0)
    append_bmesh(bm_stand, make_torus_bm(1.22, 0.055, major_segs=36, minor_segs=12), pos=shift_pos((-6.60, 0.17, 0.0)), rot=(math.pi * 0.5, 0, 0), mat_index=0)
    append_bmesh(bm_stand, make_cylinder_bm(0.44, 0.48, 1.32, 24), pos=shift_pos((-6.60, 0.68, 0.0)), mat_index=0)
    for k in range(3):
        append_bmesh(bm_stand, make_rounded_box_bm(2.38, 0.085, 0.085, 0.03, 2), pos=shift_pos((-6.60, 0.19, 0.0)), rot=(0, (k * math.pi) / 3.0, 0), mat_index=1)
    append_bmesh(bm_stand, make_sphere_bm(0.36, 18, 12), pos=shift_pos((-6.60, 1.35, 0.0)), mat_index=2)
    finalize_mesh_object(
        "09_Material_Rolling_Stand",
        bm_stand,
        [mats["hd_roll_green"], mats["dark_steel"], mats["chrome"]],
        root,
        col,
    )

    # -----------------------------------------------------------------
    # 9. MULTI-STRAND STACKED WIRE ROD COIL BUNDLE (Own Pivot at Stand)
    # Matches createCoiledWireBundleGeometry(0.6, 0.74, 0.88, 0.046, 6, 0.095, true)
    # -----------------------------------------------------------------
    bm_coil = bmesh.new()
    radii = (0.60, 0.74, 0.88)
    wire_r = 0.046
    turns_per_ring = 6
    v_step = 0.095
    base_y = wire_r
    total_h = (turns_per_ring - 1) * v_step

    for r_idx, r in enumerate(radii):
        for t in range(turns_per_ring):
            stagger_y = v_step * 0.32 if r_idx == 1 else 0.0
            y = base_y + t * v_step + stagger_y
            tilt_x = (((t * 7 + r_idx * 3) % 5) - 2) * 0.011
            tilt_z = (((t * 5 + r_idx * 11) % 5) - 2) * 0.011
            off_x = (1 if (t + r_idx) % 2 == 0 else -1) * 0.012
            off_z = (((t * 2 + r_idx) % 3) - 1) * 0.012
            append_bmesh(
                bm_coil,
                make_torus_bm(r, wire_r, major_segs=28, minor_segs=8),
                pos=(off_x, y, off_z),
                rot=(math.pi * 0.5 + tilt_x, 0.0, tilt_z),
                mat_index=0,
            )
    top_y = base_y + total_h + v_step * 0.55
    append_bmesh(bm_coil, make_torus_bm((radii[0] + radii[1]) * 0.5, wire_r * 0.94, major_segs=28, minor_segs=8), pos=(0.015, top_y, -0.01), rot=(math.pi * 0.5 + 0.032, 0.0, -0.02), mat_index=0)
    append_bmesh(bm_coil, make_torus_bm((radii[1] + radii[2]) * 0.5, wire_r * 0.94, major_segs=28, minor_segs=8), pos=(-0.015, top_y - 0.012, 0.015), rot=(math.pi * 0.5 - 0.028, 0.0, 0.03), mat_index=0)

    coil_obj = finalize_mesh_object(
        "10_Wire_Rod_Coil_Bundle",
        bm_coil,
        [mats["wire_coil_45k"]],
        root,
        col,
        location=three_to_blender_pos((-6.60, 0.21, 0.0)),
    )

    # -----------------------------------------------------------------
    # 10. DIRECT GOOD OUTPUT BOX + 3 COLLECTION BOXES + 3 SPARE AISLE BOXES
    # -----------------------------------------------------------------
    bm_good = bmesh.new()
    good_mats = [mats["tote_blue"], mats["dark_steel"], mats["chrome"], mats["silver"], mats["panel_white"], mats["tag_good_bg"]]

    # Direct Machine GOOD Output Box right under front-North discharge chute (-1.88, -0.78)
    dg_x, dg_z = -1.88, -0.78
    append_bmesh(bm_good, make_rounded_box_bm(0.70, 0.12, 0.70, 0.04, 2), pos=shift_pos((dg_x, 0.06, dg_z)), mat_index=1)
    append_bmesh(bm_good, make_rounded_box_bm(0.58, 0.44, 0.58, 0.06, 3), pos=shift_pos((dg_x, 0.34, dg_z)), mat_index=0)
    append_bmesh(bm_good, make_rounded_box_bm(0.62, 0.055, 0.62, 0.022, 2), pos=shift_pos((dg_x, 0.555, dg_z)), mat_index=1)
    append_bmesh(bm_good, make_rounded_box_bm(0.04, 0.07, 0.22, 0.015, 2), pos=shift_pos((-2.18, 0.42, dg_z)), mat_index=1)
    append_bmesh(bm_good, make_rounded_box_bm(0.04, 0.07, 0.22, 0.015, 2), pos=shift_pos((-1.58, 0.42, dg_z)), mat_index=1)
    append_box_tag(bm_good, 4, 5, (dg_x, 0.35, dg_z + 0.296))
    append_box_tag(bm_good, 4, 5, (dg_x, 0.35, dg_z - 0.296), rot=(0, math.pi, 0))
    append_box_tag(bm_good, 4, 5, (dg_x - 0.296, 0.35, dg_z), rot=(0, -math.pi * 0.5, 0))
    append_bolt_mound(bm_good, 2, 3, dg_x, 0.54, dg_z, 0.50, 0.50, 0.16, 34, 7, peak_off_x=0.05, bolt_scale=0.92)

    # Per-Machine Box Collection Area: 3 Blue GOOD Boxes (-4.08, -3.45, -2.82)
    for g_idx, gx in enumerate((-4.08, -3.45, -2.82)):
        gz = 0.08
        append_bmesh(bm_good, make_rounded_box_bm(0.56, 0.44, 0.76, 0.06, 3), pos=shift_pos((gx, 0.24, gz)), mat_index=0)
        append_bmesh(bm_good, make_rounded_box_bm(0.60, 0.055, 0.80, 0.022, 2), pos=shift_pos((gx, 0.455, gz)), mat_index=1)
        append_box_tag(bm_good, 4, 5, (gx, 0.25, gz + 0.386))
        append_box_tag(bm_good, 4, 5, (gx, 0.25, gz - 0.386), rot=(0, math.pi, 0))
        append_bolt_mound(bm_good, 2, 3, gx, 0.44, gz, 0.48, 0.68, 0.14 + (g_idx % 2) * 0.025, 28, 19 + g_idx * 11, bolt_scale=0.92)

    # 3 Spare Blue Boxes at aisle edge (-9.55)
    for w_idx, wz in enumerate((-0.46, 0.0, 0.46)):
        wx = -9.55
        append_bmesh(bm_good, make_rounded_box_bm(0.56, 0.38, 0.42, 0.055, 2), pos=shift_pos((wx, 0.21, wz)), mat_index=0)
        append_bmesh(bm_good, make_rounded_box_bm(0.60, 0.05, 0.46, 0.02, 2), pos=shift_pos((wx, 0.395, wz)), mat_index=1)
        append_bolt_mound(bm_good, 2, 3, wx, 0.385, wz, 0.48, 0.34, 0.11, 18, 51 + w_idx * 7, bolt_scale=0.85)

    finalize_mesh_object("11_Good_Output_And_Collection_Boxes", bm_good, good_mats, root, col)

    # -----------------------------------------------------------------
    # 11. NOT GOOD (NG) RED BOX, REJECT CHUTE & REAR-RIGHT STAGING RACK
    # -----------------------------------------------------------------
    bm_ng = bmesh.new()
    ng_mats = [mats["accent_red"], mats["dark_steel"], mats["chrome"], mats["silver"], mats["panel_white"], mats["tag_ng_bg"]]
    ng_x, ng_z = 1.05, 1.55
    append_bmesh(bm_ng, make_rounded_box_bm(0.42, 0.10, 0.52, 0.035, 2), pos=shift_pos((ng_x, 0.72, 1.18)), rot=(0.36, 0, 0), mat_index=0)
    append_bmesh(bm_ng, make_rounded_box_bm(0.82, 0.46, 0.62, 0.065, 3), pos=shift_pos((ng_x, 0.25, ng_z)), mat_index=0)
    append_bmesh(bm_ng, make_rounded_box_bm(0.86, 0.055, 0.66, 0.022, 2), pos=shift_pos((ng_x, 0.475, ng_z)), mat_index=1)
    append_box_tag(bm_ng, 4, 5, (ng_x, 0.26, ng_z + 0.316), w=0.36, h=0.16)
    append_box_tag(bm_ng, 4, 5, (ng_x - 0.416, 0.26, ng_z), rot=(0, -math.pi * 0.5, 0), w=0.36, h=0.16)
    append_bolt_mound(bm_ng, 2, 3, ng_x, 0.46, ng_z, 0.72, 0.52, 0.14, 30, 83, peak_off_z=-0.06, bolt_scale=0.92)

    # Rear-right staging rack (4 dark posts + white deck + 4 white slats)
    for rx, rz in [(4.38, 0.92), (5.52, 0.92), (4.38, 1.54), (5.52, 1.54)]:
        append_bmesh(bm_ng, make_rounded_box_bm(0.08, 0.64, 0.08, 0.03, 2), pos=shift_pos((rx, 0.32, rz)), mat_index=1)
    append_bmesh(bm_ng, make_rounded_box_bm(1.24, 0.07, 0.72, 0.028, 2), pos=shift_pos((4.95, 0.34, 1.23)), mat_index=4)
    for sz in (0.98, 1.15, 1.32, 1.49):
        append_bmesh(bm_ng, make_rounded_box_bm(1.16, 0.04, 0.09, 0.015, 2), pos=shift_pos((4.95, 0.64, sz)), mat_index=4)

    finalize_mesh_object("12_NG_Red_Box_And_RearRack", bm_ng, ng_mats, root, col)

    # -----------------------------------------------------------------
    # 12. YELLOW FLOOR SAFETY FRAMES (All 5 CAD Zones)
    # -----------------------------------------------------------------
    bm_frames = bmesh.new()
    append_yellow_floor_frame(bm_frames, 0, -3.45, 0.08, 2.16, 1.04, 0.09)
    append_yellow_floor_frame(bm_frames, 0, ng_x, ng_z, 1.06, 0.86, 0.085)
    append_yellow_floor_frame(bm_frames, 0, -0.15, -1.68, 0.98, 0.98, 0.085)
    append_yellow_floor_frame(bm_frames, 0, -9.55, 0.0, 0.84, 1.66, 0.085)
    append_yellow_floor_frame(bm_frames, 0, 4.95, 1.23, 1.44, 0.94, 0.085)
    finalize_mesh_object("13_Yellow_Floor_Safety_Frames", bm_frames, [mats["safety_yellow"]], root, col)

    # -----------------------------------------------------------------
    # 13. EMBEDDED SEAMLESS LOOP ANIMATIONS
    # -----------------------------------------------------------------
    scene.frame_start = 1
    scene.frame_end = 60

    # Flywheel spins smoothly 360 deg around world X axis (matching its +90 deg Z orientation in Blender)
    fw_obj.rotation_mode = "XYZ"
    base_fw_eul = fw_obj.rotation_euler.copy()
    # Since flywheel is rotated +90 deg around Z in Blender, spinning around its local Y (normal axis) -> wait:
    # Local ring is in Blender XZ plane (hole along Blender -Y), so local Y is the axle!
    # Rotating local Y with XYZ Euler after Z=PI/2: use rotation_euler around X in world or parent an axle pivot!
    # Cleanest: spin via world X by setting rotation_mode = 'ZYX' so local Y maps cleanly, OR rotate around X when Z=PI/2!
    # Let's verify: R_z(90) * R_y(a): point (0, 1, 0) stays (0,1,0) -> mapped by R_z(90) to (-1, 0, 0) = X axis!
    # With Euler order 'ZYX' (applied right-to-left: R = R_x * R_y * R_z -> no, in Blender 'ZYX' means R = R_x @ R_y @ R_z,
    # whereas 'XYZ' means R = R_z @ R_y @ R_x!).
    # Wait: in Blender Euler('XYZ'), matrix = R_z @ R_y @ R_x, so R_z(PI/2) @ R_y(a) IS literally Euler((0, a, PI/2), 'XYZ')!
    fw_obj.rotation_euler = (0.0, 0.0, base_fw_eul.z)
    fw_obj.keyframe_insert(data_path="rotation_euler", frame=1)
    fw_obj.rotation_euler = (0.0, math.pi * 2.0, base_fw_eul.z)
    fw_obj.keyframe_insert(data_path="rotation_euler", frame=61)
    if fw_obj.animation_data and fw_obj.animation_data.action:
        fw_obj.animation_data.action.name = "Heading_Operation_Flywheel"
        for fcu in fw_obj.animation_data.action.fcurves:
            for kp in fcu.keyframe_points:
                kp.interpolation = "LINEAR"

    # Punch slide block reciprocates sharply along X (+/- 0.16 m)
    sx, sy, sz = slide_obj.location
    for frame, ox in [(1, 0.0), (16, 0.16), (31, 0.0), (46, -0.16), (61, 0.0)]:
        slide_obj.location = (sx + ox, sy, sz)
        slide_obj.keyframe_insert(data_path="location", frame=frame)
    if slide_obj.animation_data and slide_obj.animation_data.action:
        slide_obj.animation_data.action.name = "Heading_Operation_PunchSlide"

    # Wire rod coil bundle rotates gently around Blender Z (vertical mandrel axis)
    coil_obj.rotation_mode = "XYZ"
    coil_obj.rotation_euler = (0.0, 0.0, 0.0)
    coil_obj.keyframe_insert(data_path="rotation_euler", frame=1)
    coil_obj.rotation_euler = (0.0, 0.0, math.radians(30.0))
    coil_obj.keyframe_insert(data_path="rotation_euler", frame=61)
    if coil_obj.animation_data and coil_obj.animation_data.action:
        coil_obj.animation_data.action.name = "Heading_Operation_CoilUnwind"
        for fcu in coil_obj.animation_data.action.fcurves:
            for kp in fcu.keyframe_points:
                kp.interpolation = "LINEAR"

    scene.frame_set(1)
    return root, col


def render_preview(preview_path):
    """Render clean 3/4 studio preview PNG framing the entire elongated Cold Heading station."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = preview_path

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14, 0.17, 0.22, 1.0)
        bg.inputs["Strength"].default_value = 1.25

    preview_objs = []
    for name, loc, rot, energy, color in [
        ("KeyLight", (6.0, -8.5, 9.0), (0.8, 0.1, 0.55), 3200.0, (1.0, 0.97, 0.92)),
        ("FillLight", (-8.0, -6.5, 6.0), (0.95, -0.1, -0.75), 1600.0, (0.78, 0.88, 1.0)),
        ("RimLight", (0.0, 9.5, 6.5), (-0.85, 0.0, 0.0), 1800.0, (0.92, 0.96, 1.0)),
    ]:
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = 5.0
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        scene.collection.objects.link(lobj)
        preview_objs.append(lobj)

    # Wide 3/4 hero camera framing spare boxes -> wire coil stand -> Good boxes -> HD body -> NG box -> rack
    cdata = bpy.data.cameras.new("PreviewCamera")
    cdata.lens = 38.0
    cam = bpy.data.objects.new("PreviewCamera", cdata)
    cam.location = Vector((-4.5, -13.2, 6.8))
    direction = Vector((0.3, 0.0, 1.0)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    preview_objs.append(cam)

    bpy.ops.render.render(write_still=True)

    for obj in preview_objs:
        bpy.data.objects.remove(obj, do_unlink=True)
    scene.camera = None


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    export_dir = os.path.join(project_root, "exports")
    os.makedirs(export_dir, exist_ok=True)

    glb_path = os.path.join(export_dir, "mesin-heading-shts.glb")
    blend_path = os.path.join(export_dir, "mesin-heading-shts.blend")

    preview_path = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        if extra:
            preview_path = extra[0]

    build_heading_machine()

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

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    if preview_path:
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        render_preview(preview_path)

    print(f"EXPORT_OK_GLB: {glb_path}")
    print(f"EXPORT_OK_BLEND: {blend_path}")
    if preview_path:
        print(f"PREVIEW_OK: {preview_path}")


if __name__ == "__main__":
    main()
