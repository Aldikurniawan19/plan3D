import * as THREE from 'three';

/**
 * Generates a high-resolution, organically curved, elliptically contoured 3D mesh from [radius, y]
 * spline anchors using CatmullRomCurve3 + LatheGeometry + optional per-vertex anatomical shaping.
 * Ensures smooth studio normals with zero boxy facets.
 */
function createSculptedLathe(
  anchors: ReadonlyArray<[number, number]>,
  options: {
    scaleX?: number;
    scaleZ?: number;
    radialSegs?: number;
    curveSegs?: number;
    shapeVertex?: (v: THREE.Vector3, u: number) => void;
  } = {}
): THREE.BufferGeometry {
  const { scaleX = 1, scaleZ = 1, radialSegs = 28, curveSegs = 30, shapeVertex } = options;

  const curvePts = anchors.map(([r, y]) => new THREE.Vector3(Math.max(0.0005, r), y, 0));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.5);
  const sampled = curve.getPoints(curveSegs).map((p) => new THREE.Vector2(Math.max(0.0005, p.x), p.y));

  // Cleanly pinch closed caps if start/end anchor is near 0
  if (anchors[0][0] <= 0.002) sampled[0].x = 0;
  if (anchors[anchors.length - 1][0] <= 0.002) sampled[sampled.length - 1].x = 0;

  const geo = new THREE.LatheGeometry(sampled, radialSegs);

  const pos = geo.attributes.position;
  const minY = anchors[0][1];
  const maxY = anchors[anchors.length - 1][1];
  const spanY = Math.max(0.0001, maxY - minY);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x *= scaleX;
    v.z *= scaleZ;
    if (shapeVertex) {
      const u = THREE.MathUtils.clamp((v.y - minY) / spanY, 0, 1);
      shapeVertex(v, u);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface HumanCharacterGeos {
  pelvis: THREE.BufferGeometry;
  belt: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  poloCollar: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  hairBangMain: THREE.BufferGeometry;
  hairBangSide: THREE.BufferGeometry;
  browCurve: THREE.BufferGeometry;
  smileCurve: THREE.BufferGeometry;
  neutralMouth: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  nose: THREE.BufferGeometry;
  upperSleeve: THREE.BufferGeometry;
  upperArmSkin: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  handPalm: THREE.BufferGeometry;
  handFingers: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  bareFoot: THREE.BufferGeometry;
  // Smooth sculpted PPE geometries
  vestShell: THREE.BufferGeometry;
  vestBandLower: THREE.BufferGeometry;
  vestBandUpper: THREE.BufferGeometry;
  vestStrapLeft: THREE.BufferGeometry;
  vestStrapRight: THREE.BufferGeometry;
  bootUpper: THREE.BufferGeometry;
  bootSole: THREE.BufferGeometry;
  bootMidsole: THREE.BufferGeometry;
  bootToeCap: THREE.BufferGeometry;
  glovePalm: THREE.BufferGeometry;
  gloveFingers: THREE.BufferGeometry;
  helmetDome: THREE.BufferGeometry;
  helmetBrim: THREE.BufferGeometry;
  helmetVisor: THREE.BufferGeometry;
  helmetRidge: THREE.BufferGeometry;
  helmetChinStrap: THREE.BufferGeometry;
  maskBody: THREE.BufferGeometry;
  maskEarLoopL: THREE.BufferGeometry;
  maskEarLoopR: THREE.BufferGeometry;
  glassesLens: THREE.BufferGeometry;
  glassesFrame: THREE.BufferGeometry;
}

let cachedCharGeos: HumanCharacterGeos | null = null;

function createBootPart(
  length: number,
  width: number,
  height: number,
  zOffset = 0,
  taperFront = 0.86
): THREE.BufferGeometry {
  // Smooth extruded rounded anatomical footwear contour (rounded toe box + contoured heel)
  const s = new THREE.Shape();
  const hw = width / 2;
  const frontZ = -length * 0.62 + zOffset;
  const backZ = length * 0.38 + zOffset;
  const fw = hw * taperFront;

  s.moveTo(-hw * 0.84, backZ);
  s.quadraticCurveTo(0, backZ + 0.028, hw * 0.84, backZ);
  s.bezierCurveTo(hw * 1.04, backZ - length * 0.32, fw * 1.08, frontZ + length * 0.22, fw * 0.82, frontZ + 0.025);
  s.quadraticCurveTo(0, frontZ - 0.028, -fw * 0.82, frontZ + 0.025);
  s.bezierCurveTo(-fw * 1.08, frontZ + length * 0.22, -hw * 1.04, backZ - length * 0.32, -hw * 0.84, backZ);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: Math.min(0.014, height * 0.32),
    bevelSize: Math.min(0.012, width * 0.12),
    bevelSegments: 4,
    curveSegments: 16,
  });
  // Extrude runs in XY along +Z; rotate so shape lies in XZ with height along +Y
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

export function getHumanCharacterGeos(): HumanCharacterGeos {
  if (cachedCharGeos) return cachedCharGeos;

  // 1. PELVIS / HIPS (y: -0.09 .. +0.11 relative to pelvis pivot at y = 0.96)
  const pelvis = createSculptedLathe(
    [
      [0.0, -0.09],
      [0.145, -0.075],
      [0.188, -0.02],
      [0.192, 0.045],
      [0.172, 0.105],
      [0.0, 0.112],
    ],
    {
      scaleX: 1.04,
      scaleZ: 0.68,
      radialSegs: 30,
      shapeVertex: (v, u) => {
        // Gentle gluteal volume at back (+Z)
        if (v.z > 0) v.z += Math.sin(u * Math.PI) * 0.016;
      },
    }
  );

  // Contoured waist belt wrapping smoothly around waist seam
  const belt = createSculptedLathe(
    [
      [0.172, -0.024],
      [0.18, -0.016],
      [0.181, 0.016],
      [0.172, 0.024],
    ],
    { scaleX: 1.04, scaleZ: 0.7, radialSegs: 30 }
  );

  // 2. ANATOMICAL TORSO / SAGA POLO SHIRT (y: -0.02 .. +0.54 relative to spine pivot at y = 1.06)
  // Smooth organic V-taper: trim waist -> ribcage -> sculpted chest -> rounded trapezius shoulders -> neck collar
  const torso = createSculptedLathe(
    [
      [0.0, -0.02],
      [0.165, -0.01],
      [0.168, 0.09],
      [0.19, 0.22],
      [0.222, 0.37],
      [0.214, 0.455],
      [0.135, 0.515],
      [0.072, 0.542],
      [0.0, 0.548],
    ],
    {
      scaleX: 1.04,
      scaleZ: 0.63,
      radialSegs: 32,
      curveSegs: 36,
      shapeVertex: (v, u) => {
        // Subtle anatomical chest swell toward front (-Z) & natural lumbar curve at back (+Z)
        const chestFactor = Math.exp(-Math.pow((u - 0.68) / 0.22, 2));
        if (v.z < 0) v.z -= chestFactor * 0.022;
        else v.z += Math.exp(-Math.pow((u - 0.72) / 0.26, 2)) * 0.012;
        // Subtle inward taper at lumbar small-of-back
        const waistFactor = Math.exp(-Math.pow((u - 0.18) / 0.16, 2));
        if (v.z > 0) v.z -= waistFactor * 0.012;
      },
    }
  );

  // Sculpted Folded Polo Collar
  const poloCollar = createSculptedLathe(
    [
      [0.068, 0.0],
      [0.096, 0.01],
      [0.102, 0.042],
      [0.076, 0.056],
      [0.062, 0.036],
    ],
    { scaleX: 1.04, scaleZ: 0.94, radialSegs: 26 }
  );

  // 3. SCULPTED CONTOURED HI-VIS VEST (hugs the exact torso contour +1.8 cm with smooth curved shoulders!)
  const vestShell = createSculptedLathe(
    [
      [0.178, 0.0],
      [0.184, 0.02],
      [0.188, 0.1],
      [0.208, 0.23],
      [0.238, 0.37],
      [0.226, 0.455],
      [0.155, 0.505],
      [0.118, 0.512],
      [0.112, 0.49],
    ],
    {
      scaleX: 1.04,
      scaleZ: 0.66,
      radialSegs: 32,
      curveSegs: 34,
      shapeVertex: (v, u) => {
        const chestFactor = Math.exp(-Math.pow((u - 0.68) / 0.22, 2));
        if (v.z < 0) v.z -= chestFactor * 0.024;
        else v.z += Math.exp(-Math.pow((u - 0.72) / 0.26, 2)) * 0.014;
        // Smooth sculpted V-neck dip at upper front center (-Z, |x| small) so polo collar peeks out!
        if (v.z < 0 && u > 0.72) {
          const centerFocus = Math.exp(-Math.pow(v.x / 0.085, 2));
          v.y -= centerFocus * (u - 0.72) * 0.34;
        }
      },
    }
  );

  // Contoured elliptical horizontal reflective bands hugging the vest waist smoothly
  const mkVestBand = (yCenter: number, rad: number) =>
    createSculptedLathe(
      [
        [rad - 0.004, yCenter - 0.026],
        [rad + 0.005, yCenter - 0.02],
        [rad + 0.006, yCenter + 0.02],
        [rad - 0.004, yCenter + 0.026],
      ],
      { scaleX: 1.05, scaleZ: 0.685, radialSegs: 32, curveSegs: 12 }
    );
  const vestBandLower = mkVestBand(0.085, 0.194);
  const vestBandUpper = mkVestBand(0.195, 0.209);

  // Smooth over-the-shoulder reflective straps built with TubeGeometry hugging front -> shoulder -> back!
  const mkShoulderStrap = (xSign: -1 | 1) => {
    const xBase = xSign * 0.125;
    const pts = [
      new THREE.Vector3(xBase * 0.94, 0.09, -0.128),
      new THREE.Vector3(xBase * 1.04, 0.24, -0.148),
      new THREE.Vector3(xBase * 1.12, 0.38, -0.156),
      new THREE.Vector3(xBase * 1.06, 0.485, -0.075),
      new THREE.Vector3(xBase * 1.02, 0.51, 0.005),
      new THREE.Vector3(xBase * 1.06, 0.48, 0.085),
      new THREE.Vector3(xBase * 1.1, 0.37, 0.142),
      new THREE.Vector3(xBase * 1.02, 0.23, 0.136),
      new THREE.Vector3(xBase * 0.94, 0.09, 0.122),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 36, 0.024, 10, false);
    // Slightly flatten cross-section so it looks like a sleek woven reflective ribbon
    const pos = tube.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Keep clean smooth surface
      pos.setX(i, pos.getX(i));
    }
    tube.computeVertexNormals();
    return tube;
  };
  const vestStrapLeft = mkShoulderStrap(-1);
  const vestStrapRight = mkShoulderStrap(1);

  // 4. NECK & SCULPTED PIXAR-STYLE ORGANIC HEAD (smooth jawline, warm cheeks, rounded forehead & cranium)
  const neck = createSculptedLathe(
    [
      [0.066, 0.0],
      [0.056, 0.045],
      [0.054, 0.095],
      [0.06, 0.125],
    ],
    { scaleX: 1.0, scaleZ: 0.96, radialSegs: 24 }
  );

  const head = createSculptedLathe(
    [
      [0.0, -0.015], // Chin base
      [0.048, 0.002], // Soft rounded chin
      [0.086, 0.036], // Tapered jaw
      [0.108, 0.095], // Warm rounded cheekbones
      [0.112, 0.155], // Temples & forehead
      [0.098, 0.205], // Upper skull
      [0.055, 0.234], // Crown curve
      [0.0, 0.244], // Crown apex
    ],
    {
      scaleX: 0.96,
      scaleZ: 1.06,
      radialSegs: 32,
      curveSegs: 36,
      shapeVertex: (v, u) => {
        // Gentle forward chin projection & rounder back-of-skull cranium (anatomical side profile!)
        if (v.z < 0 && u < 0.35) {
          v.z -= (0.35 - u) * 0.025;
        }
        if (v.z > 0 && u > 0.4) {
          v.z += Math.sin(((u - 0.4) / 0.6) * Math.PI) * 0.018;
        }
        // Subtle fuller cheeks around mid-face
        const cheekBell = Math.exp(-Math.pow((u - 0.38) / 0.16, 2));
        if (v.z < 0) v.x *= 1 + cheekBell * 0.045;
      },
    }
  );

  // Sculpted Volumetric Hair Cap + Swept Stylized Forehead Quiff/Bangs (fits cleanly under Hard Hat!)
  const hairCap = createSculptedLathe(
    [
      [0.094, 0.085],
      [0.114, 0.125],
      [0.118, 0.175],
      [0.104, 0.218],
      [0.058, 0.244],
      [0.0, 0.252],
    ],
    {
      scaleX: 1.0,
      scaleZ: 1.1,
      radialSegs: 28,
      curveSegs: 24,
      shapeVertex: (v, u) => {
        // Pull hairline nicely above forehead in front (-Z), lower nape in back (+Z)
        if (v.z < -0.02 && u < 0.65) {
          v.y += (0.65 - u) * 0.072;
        }
        if (v.z > 0.02) {
          v.z += 0.012;
          if (u < 0.35) v.y -= (0.35 - u) * 0.04;
        }
      },
    }
  );

  const hairBangMain = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.072, 0.195, -0.085),
      new THREE.Vector3(-0.018, 0.212, -0.115),
      new THREE.Vector3(0.052, 0.205, -0.104),
      new THREE.Vector3(0.095, 0.178, -0.068),
    ]),
    20,
    0.024,
    10,
    false
  );
  hairBangMain.computeVertexNormals();

  const hairBangSide = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.095, 0.182, -0.065),
      new THREE.Vector3(-0.048, 0.196, -0.11),
      new THREE.Vector3(0.016, 0.192, -0.114),
    ]),
    16,
    0.017,
    10,
    false
  );
  hairBangSide.computeVertexNormals();

  // Expressive Facial Micro-Sculpts (curved brows, soft ear, rounded nose, cheerful & neutral mouth arcs)
  const browCurve = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.018, -0.002, 0),
      new THREE.Vector3(0, 0.005, -0.004),
      new THREE.Vector3(0.018, -0.002, 0.003),
    ]),
    12,
    0.0042,
    8,
    false
  );
  const smileCurve = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.026, 0.008, 0.007),
      new THREE.Vector3(-0.012, -0.004, 0.001),
      new THREE.Vector3(0, -0.007, 0),
      new THREE.Vector3(0.012, -0.004, 0.001),
      new THREE.Vector3(0.026, 0.008, 0.007),
    ]),
    16,
    0.0046,
    8,
    false
  );
  const neutralMouth = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.018, -0.002, 0.004),
      new THREE.Vector3(0, 0.001, 0),
      new THREE.Vector3(0.018, -0.002, 0.004),
    ]),
    12,
    0.0042,
    8,
    false
  );
  const ear = new THREE.SphereGeometry(0.024, 14, 12);
  ear.scale(0.52, 1.05, 0.72);
  const nose = new THREE.CapsuleGeometry(0.011, 0.016, 8, 12);
  nose.rotateX(0.32);

  // 5. ARTICULATED SMOOTH ARMS & HANDS (Origin at top pivot so limb hangs along -Y!)
  const upperSleeve = createSculptedLathe(
    [
      [0.056, -0.21],
      [0.064, -0.17],
      [0.068, -0.09],
      [0.074, -0.02],
      [0.064, 0.04],
      [0.0, 0.065],
    ],
    { scaleX: 1.02, scaleZ: 1.02, radialSegs: 22 }
  );

  const upperArmSkin = createSculptedLathe(
    [
      [0.044, -0.275],
      [0.052, -0.22],
      [0.056, -0.16],
    ],
    { radialSegs: 20 }
  );

  const forearm = createSculptedLathe(
    [
      [0.036, -0.235], // Tapered wrist
      [0.044, -0.14],
      [0.052, -0.05], // Natural forearm swell
      [0.048, 0.0], // Rounded elbow cap
      [0.0, 0.038],
    ],
    { scaleX: 0.96, scaleZ: 1.04, radialSegs: 22 }
  );

  // Sculpted smooth rounded palm & softly curled fingers (origin at wrist!)
  const handPalm = new THREE.SphereGeometry(0.044, 16, 14);
  handPalm.scale(0.68, 1.15, 0.96);
  handPalm.translate(0, -0.048, 0);

  const handFingers = new THREE.CapsuleGeometry(0.024, 0.048, 8, 14);
  handFingers.scale(0.75, 1.0, 1.18);
  handFingers.translate(0, -0.096, -0.008);

  const glovePalm = new THREE.SphereGeometry(0.05, 16, 14);
  glovePalm.scale(0.74, 1.18, 1.02);
  glovePalm.translate(0, -0.048, 0);

  const gloveFingers = new THREE.CapsuleGeometry(0.028, 0.054, 8, 14);
  gloveFingers.scale(0.8, 1.0, 1.24);
  gloveFingers.translate(0, -0.098, -0.008);

  // 6. ARTICULATED SMOOTH LEGS (Origin at Hip / Knee pivot hanging along -Y!)
  const thigh = createSculptedLathe(
    [
      [0.068, -0.41], // Knee
      [0.078, -0.28],
      [0.094, -0.12], // Fuller athletic upper thigh
      [0.096, -0.02],
      [0.0, 0.05],
    ],
    { scaleX: 0.96, scaleZ: 1.04, radialSegs: 24 }
  );

  const shin = createSculptedLathe(
    [
      [0.054, -0.39], // Ankle cuff
      [0.06, -0.28],
      [0.072, -0.15], // Natural sculpted calf swell
      [0.068, -0.03], // Knee joint
      [0.0, 0.045],
    ],
    {
      scaleX: 0.96,
      scaleZ: 1.04,
      radialSegs: 24,
      shapeVertex: (v, u) => {
        // Subtle backward calf curve (+Z)
        if (v.z > 0) v.z += Math.exp(-Math.pow((u - 0.62) / 0.2, 2)) * 0.012;
      },
    }
  );

  // 7. BARE/SLIM FOOT vs SCULPTED HEAVY-DUTY STEEL-TOE SAFETY BOOT (origin at ankle joint!)
  const bareFoot = createBootPart(0.21, 0.092, 0.048, -0.015, 0.84);
  bareFoot.translate(0, -0.078, 0);

  const bootSole = createBootPart(0.285, 0.132, 0.028, -0.02, 0.9);
  bootSole.translate(0, -0.096, 0);

  const bootMidsole = createBootPart(0.278, 0.128, 0.018, -0.02, 0.9);
  bootMidsole.translate(0, -0.074, 0);

  const bootUpper = createBootPart(0.256, 0.12, 0.074, -0.012, 0.88);
  bootUpper.translate(0, -0.036, 0);

  const bootToeCap = new THREE.SphereGeometry(0.064, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  bootToeCap.scale(0.95, 0.82, 1.25);
  bootToeCap.translate(0, -0.066, -0.125);

  // 8. SCULPTED AERODYNAMIC SAFETY HARD HAT (smooth dome, swept brim, curved visor duckbill & curved chin strap)
  const helmetDome = createSculptedLathe(
    [
      [0.138, 0.0],
      [0.144, 0.045],
      [0.136, 0.095],
      [0.106, 0.142],
      [0.056, 0.168],
      [0.0, 0.175],
    ],
    { scaleX: 1.0, scaleZ: 1.09, radialSegs: 32, curveSegs: 24 }
  );

  const helmetBrim = createSculptedLathe(
    [
      [0.136, -0.008],
      [0.166, -0.004],
      [0.168, 0.012],
      [0.14, 0.018],
    ],
    { scaleX: 1.01, scaleZ: 1.11, radialSegs: 32, curveSegs: 12 }
  );

  // Smooth curved front visor peak
  const visorShape = new THREE.Shape();
  visorShape.moveTo(-0.105, 0);
  visorShape.quadraticCurveTo(-0.098, -0.095, 0, -0.112);
  visorShape.quadraticCurveTo(0.098, -0.095, 0.105, 0);
  visorShape.quadraticCurveTo(0, -0.02, -0.105, 0);
  const helmetVisor = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 16,
  });
  helmetVisor.rotateX(Math.PI / 2 - 0.1);
  helmetVisor.translate(0, 0.012, -0.142);
  helmetVisor.computeVertexNormals();

  // Sleek tapered top crown reinforcement ridge
  const helmetRidge = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.118, -0.122),
      new THREE.Vector3(0, 0.176, -0.042),
      new THREE.Vector3(0, 0.184, 0.015),
      new THREE.Vector3(0, 0.164, 0.095),
      new THREE.Vector3(0, 0.115, 0.135),
    ]),
    20,
    0.018,
    10,
    false
  );
  helmetRidge.scale(1.15, 0.72, 1.0);
  helmetRidge.computeVertexNormals();

  // Smooth curved chin strap wrapping naturally beneath jawline
  const helmetChinStrap = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.124, 0.01, -0.005),
      new THREE.Vector3(-0.112, -0.095, -0.025),
      new THREE.Vector3(-0.068, -0.155, -0.048),
      new THREE.Vector3(0, -0.172, -0.056),
      new THREE.Vector3(0.068, -0.155, -0.048),
      new THREE.Vector3(0.112, -0.095, -0.025),
      new THREE.Vector3(0.124, 0.01, -0.005),
    ]),
    28,
    0.0072,
    8,
    false
  );

  // 9. SCULPTED CURVED FACE MASK & WRAP-AROUND SAFETY GLASSES
  const maskBody = new THREE.CylinderGeometry(0.106, 0.088, 0.092, 22, 4, true, Math.PI * 0.68, Math.PI * 0.64);
  maskBody.scale(1.02, 1.0, 1.15);
  maskBody.translate(0, 0.048, -0.004);
  maskBody.computeVertexNormals();

  const mkEarLoop = (xSign: -1 | 1) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(xSign * 0.084, 0.072, -0.065),
        new THREE.Vector3(xSign * 0.115, 0.086, -0.01),
        new THREE.Vector3(xSign * 0.118, 0.078, 0.028),
        new THREE.Vector3(xSign * 0.112, 0.048, 0.016),
        new THREE.Vector3(xSign * 0.078, 0.028, -0.062),
      ]),
      20,
      0.0032,
      6,
      false
    );
  const maskEarLoopL = mkEarLoop(-1);
  const maskEarLoopR = mkEarLoop(1);

  // Curved panoramic wrap-around clear safety glasses lens & sleek brow frame
  const glassesLens = new THREE.CylinderGeometry(0.116, 0.114, 0.046, 24, 1, true, Math.PI * 0.68, Math.PI * 0.64);
  glassesLens.scale(1.02, 1.0, 1.12);
  glassesLens.translate(0, 0.122, -0.004);

  const glassesFrame = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.114, 0.114, 0.028),
      new THREE.Vector3(-0.118, 0.136, -0.036),
      new THREE.Vector3(-0.088, 0.146, -0.108),
      new THREE.Vector3(0, 0.148, -0.132),
      new THREE.Vector3(0.088, 0.146, -0.108),
      new THREE.Vector3(0.118, 0.136, -0.036),
      new THREE.Vector3(0.114, 0.114, 0.028),
    ]),
    32,
    0.0062,
    8,
    false
  );

  cachedCharGeos = {
    pelvis,
    belt,
    torso,
    poloCollar,
    neck,
    head,
    hairCap,
    hairBangMain,
    hairBangSide,
    browCurve,
    smileCurve,
    neutralMouth,
    ear,
    nose,
    upperSleeve,
    upperArmSkin,
    forearm,
    handPalm,
    handFingers,
    thigh,
    shin,
    bareFoot,
    vestShell,
    vestBandLower,
    vestBandUpper,
    vestStrapLeft,
    vestStrapRight,
    bootUpper,
    bootSole,
    bootMidsole,
    bootToeCap,
    glovePalm,
    gloveFingers,
    helmetDome,
    helmetBrim,
    helmetVisor,
    helmetRidge,
    helmetChinStrap,
    maskBody,
    maskEarLoopL,
    maskEarLoopR,
    glassesLens,
    glassesFrame,
  };

  return cachedCharGeos;
}
