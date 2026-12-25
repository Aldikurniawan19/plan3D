import { TRAINING_CENTER } from './trainingCenterConfig';

export interface WalkColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

/** Eye height (meters) for first-person human perspective inside Training Center */
export const WALK_EYE_HEIGHT = 1.65;

/** Horizontal collision cylinder radius (meters) — nimble enough for desk aisles & room doors while staying solid */
export const WALK_PLAYER_RADIUS = 0.28;

/** Default safe spawn in the center aisle of Ruang Training Mesin looking North toward the divider portal */
export const WALK_DEFAULT_SPAWN = {
  x: 0,
  z: 14.5,
  yaw: 0, // 0 rad = looking straight North (-Z)
  pitch: -0.04,
} as const;

/** Walkable interior bounds inside the 4 permanent outer walls & concrete curbs */
export const WALK_INTERIOR_BOUNDS = {
  minX: TRAINING_CENTER.minX + 0.45, // -17.55
  maxX: TRAINING_CENTER.maxX - 0.45, // +13.55
  minZ: TRAINING_CENTER.minZ + 0.45, // -35.55
  maxZ: TRAINING_CENTER.maxZ - 0.45, // +25.55
} as const;

/** Helper to build an AABB from center (cx, cz) and full width/depth (w, d) */
function boxCenter(cx: number, cz: number, w: number, d: number, label?: string): WalkColliderBox {
  return {
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    label,
  };
}

/**
 * Comprehensive 2D collision footprints (X, Z) covering EVERY wall, partition, column,
 * desk, chair, table, motorcycle, machine, rack, cabinet, TV stand, booth, and prop
 * inside the Training Center — while keeping all walkways, aisles, and doorways cleanly passable.
 */
export const TRAINING_WALK_COLLIDERS: readonly WalkColliderBox[] = [
  // =========================================================================
  // 1. CENTRAL DIVIDING WALL (Z = 0) — Split around 3.4m center glass portal (X: -1.68 .. +1.68)
  // =========================================================================
  { minX: -18.0, maxX: -1.68, minZ: -0.22, maxZ: 0.36, label: 'divider-wall-west' },
  { minX: 1.68, maxX: 14.0, minZ: -0.22, maxZ: 0.36, label: 'divider-wall-east' },
  // South exit protective bollards
  boxCenter(-1.72, 25.45, 0.28, 0.28, 'exit-bollard-west'),
  boxCenter(1.72, 25.45, 0.28, 0.28, 'exit-bollard-east'),

  // =========================================================================
  // 2. SIX INTERIOR STRUCTURAL COLUMNS (aligned along X = -2.26, 0.58m plinths)
  // =========================================================================
  boxCenter(-2.26, -2.65, 0.6, 0.6, 'col-north-1'),
  boxCenter(-2.26, -10.65, 0.6, 0.6, 'col-north-2'),
  boxCenter(-2.26, -18.65, 0.6, 0.6, 'col-north-3'),
  boxCenter(-2.26, 7.5, 0.6, 0.6, 'col-south-1'),
  boxCenter(-2.26, 15.0, 0.6, 0.6, 'col-south-2'),
  boxCenter(-2.26, 22.5, 0.6, 0.6, 'col-south-3'),

  // =========================================================================
  // 3. CLASS ROOM — WALLS + ALL DESKS, CHAIRS, WHITEBOARD, DISPENSER & CART
  //    East sliding doorway left open at Z: -2.04 .. -0.58 (1.46m wide)
  // =========================================================================
  { minX: -18.0, maxX: -6.65, minZ: -11.55, maxZ: -11.35, label: 'classroom-office-shared-wall' },
  { minX: -18.0, maxX: -6.65, minZ: -0.32, maxZ: -0.1, label: 'classroom-south-wall' },
  { minX: -6.85, maxX: -6.65, minZ: -0.58, maxZ: -0.18, label: 'classroom-east-south-stub' },
  { minX: -6.85, maxX: -6.65, minZ: -11.5, maxZ: -2.04, label: 'classroom-east-window-wall' },
  // 3 paired columns x 3 rows of student desks + attached chairs behind them (aisles between columns remain walkable!)
  ...[-7.55, -5.45, -3.35].flatMap((rz) =>
    [-15.65, -12.35, -9.05].map((pcx) => ({
      minX: pcx - 0.68,
      maxX: pcx + 0.68,
      minZ: rz - 0.26,
      maxZ: rz + 0.72,
      label: `classroom-desk-pair-${pcx}-${rz}`,
    }))
  ),
  // Instructor desk + black swivel chair (North-West)
  { minX: -17.15, maxX: -15.84, minZ: -10.74, maxZ: -9.16, label: 'classroom-instructor-desk' },
  // Rolling whiteboard (North-East front)
  boxCenter(-10.5, -10.85, 2.62, 0.56, 'classroom-whiteboard'),
  // Rear South wall: 3 navy waiting chairs + water dispenser + 2-tier utility cart
  { minX: -9.85, maxX: -8.15, minZ: -0.92, maxZ: -0.34, label: 'classroom-waiting-chairs' },
  boxCenter(-10.8, -0.68, 0.44, 0.44, 'classroom-water-dispenser'),
  boxCenter(-11.75, -0.76, 0.68, 0.48, 'classroom-utility-cart'),

  // =========================================================================
  // 4. OFFICE ROOM — WALLS + MEETING TABLE, CHAIRS, TV, WORKSTATIONS & CREDENZA
  //    East sliding doorway left open at Z: -13.24 .. -11.82 (1.42m wide)
  // =========================================================================
  { minX: -18.0, maxX: -6.65, minZ: -21.75, maxZ: -21.55, label: 'office-north-wall' },
  { minX: -6.85, maxX: -6.65, minZ: -11.82, maxZ: -11.4, label: 'office-east-south-stub' },
  { minX: -6.85, maxX: -6.65, minZ: -21.7, maxZ: -13.24, label: 'office-east-window-wall' },
  // East meeting table + 6 royal-blue chairs & 2 seated staff
  { minX: -11.55, maxX: -8.75, minZ: -15.42, maxZ: -13.38, label: 'office-meeting-table-and-chairs' },
  // Spare blue chair near whiteboard
  boxCenter(-12.4, -16.2, 0.52, 0.52, 'office-spare-chair'),
  // Presentation TV pedestal stand & rolling whiteboard
  boxCenter(-13.15, -14.45, 0.64, 1.32, 'office-tv-stand'),
  boxCenter(-14.05, -16.1, 0.58, 2.18, 'office-whiteboard'),
  // West back-to-back workstation desks + 2 black swivel chairs
  { minX: -16.72, maxX: -13.0, minZ: -19.55, maxZ: -17.32, label: 'office-workstations-and-chairs' },
  // West wall warm-wood credenza / filing cabinet
  boxCenter(-17.47, -19.2, 0.64, 3.68, 'office-credenza'),

  // =========================================================================
  // 5. OFFICE NORTH BAY / HERITAGE GALLERY & TOOL LICENSE
  // =========================================================================
  // 3D Printer workbench along West wall in green corridor
  boxCenter(-17.35, -23.55, 0.84, 2.08, 'northbay-3d-printer-bench'),
  // Silver guardrail fence in front of West study desks
  { minX: -14.52, maxX: -14.18, minZ: -32.82, maxZ: -26.18, label: 'northbay-study-guardrail' },
  // 2x2 student desks + 4 chairs + backpacks
  { minX: -17.12, maxX: -15.05, minZ: -30.72, maxZ: -28.68, label: 'northbay-study-desks' },
  // Corner royal-blue info board + mobile standing 50" TV
  boxCenter(-17.25, -32.6, 0.56, 1.24, 'northbay-corner-board'),
  boxCenter(-16.05, -34.25, 1.32, 0.64, 'northbay-standing-tv'),
  // North-West twin slim silver Tool License showcase tables
  boxCenter(-13.45, -35.3, 1.72, 0.68, 'northbay-tool-table-1'),
  boxCenter(-11.3, -35.3, 2.56, 0.68, 'northbay-tool-table-2'),
  // Heritage Vintage Heading CH4 machine + SAGA TEMPO DOELOE tripod placard
  boxCenter(-8.55, -34.18, 1.32, 1.72, 'northbay-heritage-ch4'),
  boxCenter(-8.92, -32.95, 0.64, 0.56, 'northbay-heritage-tripod'),
  // Founding Plaque & Gold Award stand + potted plant
  boxCenter(-4.25, -34.3, 1.92, 0.84, 'northbay-award-stand'),
  boxCenter(-4.25, -33.36, 0.42, 0.42, 'northbay-award-plant'),

  // =========================================================================
  // 6. BASIC SKILL / GAME ZONE ISLAND (5 Stations along X = -2.8 .. -0.8)
  // =========================================================================
  // Station 1: Brazilian Game (East) + Modul Training slanted rack (West)
  { minX: -2.76, maxX: -0.96, minZ: -5.68, maxZ: -3.42, label: 'basicskill-station-1' },
  // Station 2: Bolt/Nut Dexterity Assembly Bench
  boxCenter(-1.54, -7.45, 1.08, 2.52, 'basicskill-station-2'),
  // Station 3: Purple Bin Assembly Bench
  boxCenter(-1.44, -10.45, 1.06, 2.68, 'basicskill-station-3'),
  // Station 4: 5R Backboard Practice Bench
  boxCenter(-1.78, -13.95, 1.38, 2.62, 'basicskill-station-4'),
  // Station 5A & 5B: Wheeled PLC Trainer + Squence Control Basic Rack
  boxCenter(-1.24, -17.65, 0.92, 1.0, 'basicskill-station-5a'),
  boxCenter(-2.26, -16.82, 0.86, 1.22, 'basicskill-station-5b'),

  // =========================================================================
  // 7. RUANG TES & KELAS — EAST WING DOJO ZONES (PARTITIONS + ALL PROPS)
  // =========================================================================
  // 7A. SAFETY ZONE
  // Front low wall & green archway pillars (archway open at Z: -7.00 .. -4.90)
  { minX: 2.04, maxX: 2.38, minZ: -10.72, maxZ: -7.0, label: 'safety-front-wall-north' },
  { minX: 2.04, maxX: 2.38, minZ: -4.9, maxZ: -0.15, label: 'safety-front-wall-south' },
  // North partition wall + APD mirror
  { minX: 2.15, maxX: 14.0, minZ: -10.8, maxZ: -10.42, label: 'safety-north-partition' },
  // 2-step handrail practice stairs flush against North partition wall (Z = -9.84, 1.18m width aligned with GREEN walkway & IN door!)
  { minX: 5.5, maxX: 7.2, minZ: -10.48, maxZ: -10.38, label: 'safety-stairs-rail-north' },
  { minX: 5.5, maxX: 7.2, minZ: -9.3, maxZ: -9.2, label: 'safety-stairs-rail-south' },
  // 3 color-coded pedal waste bins lined West-to-East in individual blue bays
  { minX: 6.28, maxX: 8.76, minZ: -7.32, maxZ: -6.6, label: 'safety-waste-bins' },
  // Simulator 5R enclosed royal-blue booth (X: 10.45 .. 13.75, Z: -10.45 .. -5.45)
  // Individual walls with compact stair-width PVC doorways:
  // - Entrance IN on West-North face (Z: -10.32 .. -9.25)
  // - Exit OUT on South-West face (X: 10.56 .. 11.65)
  { minX: 13.6, maxX: 13.85, minZ: -10.52, maxZ: -5.38, label: 'sim5r-wall-east' },
  { minX: 10.36, maxX: 13.85, minZ: -10.52, maxZ: -10.3, label: 'sim5r-wall-north' },
  { minX: 11.65, maxX: 13.85, minZ: -5.58, maxZ: -5.38, label: 'sim5r-wall-south-east' },
  { minX: 10.36, maxX: 10.56, minZ: -9.25, maxZ: -5.38, label: 'sim5r-wall-west-south' },
  // Interior North-East corner PC workstation & South-East 3-tier parts bin + shadow board rack inside Simulator 5R
  { minX: 13.06, maxX: 13.68, minZ: -10.38, maxZ: -9.54, label: 'sim5r-corner-pc-desk' },
  { minX: 13.08, maxX: 13.68, minZ: -7.3, maxZ: -5.54, label: 'sim5r-tool-bin-rack' },
  // PPE Safety Mannequin & Distracted-Walking Standee
  boxCenter(3.55, -0.76, 0.68, 0.68, 'safety-mannequin'),
  boxCenter(4.55, -2.65, 0.68, 0.68, 'safety-distracted-standee'),
  // Blue polybox stack + pedestal sign stand on blue island left of Zebra #2
  { minX: 5.9, maxX: 6.72, minZ: -5.02, maxZ: -4.18, label: 'safety-polybox-stack' },
  // Heading safety simulator bench + drop-cage + gravity chute simulator
  boxCenter(5.65, -1.02, 2.16, 0.96, 'safety-heading-bench'),
  { minX: 7.56, maxX: 10.18, minZ: -1.9, maxZ: -1.0, label: 'safety-dropcage-chute' },

  // 7B. BASIC MENTALITY
  // North partition wall ("WORK HABITS")
  { minX: 2.32, maxX: 14.0, minZ: -16.72, maxZ: -16.52, label: 'mentality-north-partition' },
  // Center standing safety signs board
  boxCenter(2.52, -13.8, 0.66, 0.84, 'mentality-safety-stand'),

  // 7C. PRODUCT KNOWLEDGE
  // North partition wall ("SCW")
  { minX: 2.32, maxX: 14.0, minZ: -22.76, maxZ: -22.56, label: 'product-north-partition' },
  // North & South bolt/fastener display tables
  boxCenter(9.05, -22.18, 7.06, 0.78, 'product-table-north'),
  boxCenter(9.05, -17.18, 7.06, 0.78, 'product-table-south'),
  // Yamaha Aerox Alpha CyberCity display motorcycle
  boxCenter(7.5, -19.75, 2.35, 0.96, 'product-yamaha-aerox'),
  // 3 espresso-wood showcase cabinets along East wall
  { minX: 12.88, maxX: 13.85, minZ: -21.58, maxZ: -17.92, label: 'product-east-cabinets' },

  // 7D. QUALITY AWARENESS
  // North partition wall
  { minX: 2.32, maxX: 14.0, minZ: -28.76, maxZ: -28.56, label: 'quality-north-partition' },
  // 4 quality inspection sample tables
  boxCenter(4.35, -28.14, 3.02, 0.78, 'quality-table-nw'),
  boxCenter(10.65, -28.14, 3.92, 0.78, 'quality-table-ne'),
  boxCenter(4.75, -23.2, 3.22, 0.78, 'quality-table-sw'),
  boxCenter(10.75, -23.2, 3.52, 0.78, 'quality-table-se'),
  // Vespa Spartan P200XE white display motorcycle
  boxCenter(7.5, -25.82, 2.25, 0.96, 'quality-vespa-spartan'),

  // 7E. AREA MACHINING
  // Far-left PC table + Optical contour measuring machine desk & chair
  boxCenter(3.25, -35.22, 1.12, 0.74, 'machining-pc-table-left'),
  { minX: 4.48, maxX: 6.42, minZ: -35.65, maxZ: -34.18, label: 'machining-optical-desk-and-chair' },
  // Dark PC desk + green bin dolly + seated trainee
  { minX: 8.38, maxX: 10.12, minZ: -35.65, maxZ: -34.12, label: 'machining-pc-desk-and-trainee' },
  // East wall long workstation + 2 seated trainees & chairs
  { minX: 12.05, maxX: 13.7, minZ: -34.04, maxZ: -30.38, label: 'machining-east-workstation' },
  // South long dark-topped inspection workbench
  boxCenter(8.2, -29.22, 8.46, 0.88, 'machining-south-workbench'),

  // =========================================================================
  // 8. RUANG TRAINING MESIN (SOUTH) — ALL MACHINES, RACKS, PARTITIONS & PROPS
  // =========================================================================
  // 8A. Divider Shoe Rack (West of center portal)
  { minX: -7.2, maxX: -2.88, minZ: 0.14, maxZ: 0.76, label: 'tc-divider-shoe-rack' },

  // 8B. Portal TV Lounge (Big 85" Rolling TV + L-shaped potted plant border)
  boxCenter(4.05, 1.02, 1.56, 0.88, 'tc-big-rolling-tv'),
  { minX: 5.0, maxX: 13.85, minZ: 0.16, maxZ: 0.76, label: 'tc-lounge-north-plants' },
  { minX: 13.12, maxX: 13.85, minZ: 0.4, maxZ: 3.5, label: 'tc-lounge-east-plants' },

  // 8C. Robot Cell 6-Axis Safety Cage & Loading Bay
  { minX: 6.72, maxX: 11.98, minZ: 2.52, maxZ: 10.62, label: 'robot-cell-cage' },

  // 8D. Plating Machine Bay (Kaizen board, 6-tank body, water tank, South blue partition)
  { minX: 2.24, maxX: 2.6, minZ: 12.56, maxZ: 18.8, label: 'plating-kaizen-board' },
  { minX: 7.72, maxX: 9.18, minZ: 13.52, maxZ: 18.18, label: 'plating-machine-body' },
  boxCenter(12.2, 19.05, 1.38, 1.38, 'plating-black-water-tank'),
  { minX: 6.86, maxX: 14.0, minZ: 20.06, maxZ: 20.24, label: 'plating-south-partition' },

  // 8E. EDM & Corner Machines (South-East bay)
  { minX: 6.9, maxX: 9.4, minZ: 20.56, maxZ: 21.96, label: 'edm-sf230-and-cabinet' },
  boxCenter(11.48, 22.02, 2.66, 1.28, 'edm-optical-sorter'),
  { minX: 6.82, maxX: 6.98, minZ: 23.12, maxZ: 25.75, label: 'edm-green-screen' },
  boxCenter(10.55, 24.45, 1.9, 1.32, 'edm-green-flywheel-machine'),

  // 8F. South-West Partition Wall & Warehouse Simulator
  { minX: -18.0, maxX: -10.14, minZ: 19.16, maxZ: 19.44, label: 'sw-partition-wall' },
  { minX: -10.38, maxX: -10.12, minZ: 19.18, maxZ: 26.0, label: 'warehouse-west-wall' },
  // Post Kanban & Warehouse Wire board + staging table along South wall
  { minX: -7.8, maxX: -4.15, minZ: 24.28, maxZ: 25.65, label: 'warehouse-kanban-and-table' },
  // Mini orange delivery truck
  boxCenter(-3.85, 23.95, 1.0, 0.42, 'warehouse-mini-truck'),
  // FIFO Wire Coil Rack Cage
  boxCenter(-6.75, 21.85, 3.04, 1.94, 'warehouse-fifo-wire-rack'),
  // West slotted-angle parts racks + 2 Tool Simulator workstations
  { minX: -10.1, maxX: -9.24, minZ: 20.0, maxZ: 25.3, label: 'warehouse-west-racks-and-benches' },

  // 8G. Heat Treatment Simulator Line + 3-Cabinet Control Bank + Green Crate Dolly
  { minX: -9.62, maxX: -6.28, minZ: 3.26, maxZ: 3.84, label: 'ht-control-cabinets' },
  boxCenter(-9.65, 5.95, 1.44, 0.62, 'ht-green-crate-dolly'),
  { minX: -10.42, maxX: -8.78, minZ: 6.85, maxZ: 18.15, label: 'heat-treatment-line' },
  boxCenter(-8.52, 16.55, 0.52, 0.42, 'ht-red-crate-trolley'),

  // 8H. Row of 5 Forest-Green Machines (Barrel, Washing, Cutting, Thread Rolling, Cold Heading) + Post Kanban & Dollies
  boxCenter(-4.95, 8.45, 1.45, 1.35, 'green-machine-barrel'),
  boxCenter(-4.95, 10.45, 1.45, 1.35, 'green-machine-washing'),
  boxCenter(-4.95, 12.6, 1.65, 1.45, 'green-machine-cutting'),
  { minX: -6.2, maxX: -3.25, minZ: 14.1, maxZ: 16.15, label: 'green-machine-rolling-and-dollies' },
  { minX: -6.35, maxX: -2.95, minZ: 16.65, maxZ: 18.88, label: 'green-machine-heading-and-kanban' },

  // 8I. West Packing & QC Line + South-West Wall Props + West Outer Wall Props
  // Continuous West Packing/QC line (mini truck -> totes -> Finish Good rack -> FQ-Packing -> QC -> Saga Plating totes)
  { minX: -13.68, maxX: -12.62, minZ: 3.95, maxZ: 18.18, label: 'west-packing-qc-line' },
  // South-West partition wall: pallet w/ blue polyboxes, die-setup table, whiteboard storage rack
  { minX: -16.4, maxX: -10.48, minZ: 18.3, maxZ: 19.16, label: 'sw-wall-training-tables-and-pallet' },
  // West outer wall: blue glass cleaning cabinet + 3 folding tablet-arm chairs
  boxCenter(-17.34, 4.38, 0.66, 1.1, 'west-cleaning-cabinet'),
  { minX: -17.32, maxX: -16.52, minZ: 16.2, maxZ: 18.62, label: 'west-tablet-arm-chairs' },
];

/**
 * Push circle (x, z, radius) cleanly outside all AABB colliders and clamp inside outer walls.
 * Runs multiple relaxation passes so corners & narrow passages slide smoothly without jitter.
 */
export function resolveTrainingWalkCollision(
  x: number,
  z: number,
  radius = WALK_PLAYER_RADIUS
): { x: number; z: number; collided: boolean } {
  let px = x;
  let pz = z;
  let collided = false;

  const minX = WALK_INTERIOR_BOUNDS.minX + radius * 0.35;
  const maxX = WALK_INTERIOR_BOUNDS.maxX - radius * 0.35;
  const minZ = WALK_INTERIOR_BOUNDS.minZ + radius * 0.35;
  const maxZ = WALK_INTERIOR_BOUNDS.maxZ - radius * 0.35;

  for (let pass = 0; pass < 3; pass++) {
    // 1. Keep inside permanent outer walls
    if (px < minX) {
      px = minX;
      collided = true;
    } else if (px > maxX) {
      px = maxX;
      collided = true;
    }
    if (pz < minZ) {
      pz = minZ;
      collided = true;
    } else if (pz > maxZ) {
      pz = maxZ;
      collided = true;
    }

    // 2. Circle-vs-AABB separation against every wall, partition, desk, chair, machine & prop
    for (let i = 0; i < TRAINING_WALK_COLLIDERS.length; i++) {
      const box = TRAINING_WALK_COLLIDERS[i];
      const closestX = px < box.minX ? box.minX : px > box.maxX ? box.maxX : px;
      const closestZ = pz < box.minZ ? box.minZ : pz > box.maxZ ? box.maxZ : pz;

      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist + 0.0005;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          // Circle center fell directly inside box: eject along shallowest face axis
          const penLeft = px - box.minX;
          const penRight = box.maxX - px;
          const penNorth = pz - box.minZ;
          const penSouth = box.maxZ - pz;
          const minPen = Math.min(penLeft, penRight, penNorth, penSouth);
          if (minPen === penLeft) px = box.minX - radius - 0.002;
          else if (minPen === penRight) px = box.maxX + radius + 0.002;
          else if (minPen === penNorth) pz = box.minZ - radius - 0.002;
          else pz = box.maxZ + radius + 0.002;
        }
      }
    }
  }

  return { x: px, z: pz, collided };
}

/**
 * Sub-stepped swept movement from (fromX, fromZ) to (toX, toZ) so fast movement or frame spikes
 * can never tunnel through thin partition walls or furniture.
 */
export function moveTrainingWalkPlayer(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius = WALK_PLAYER_RADIUS
): { x: number; z: number; collided: boolean } {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-5) {
    return resolveTrainingWalkCollision(fromX, fromZ, radius);
  }

  const maxStep = 0.1;
  const steps = Math.max(1, Math.ceil(dist / maxStep));
  let cx = fromX;
  let cz = fromZ;
  let anyCollision = false;

  for (let s = 1; s <= steps; s++) {
    const stepX = cx + dx / steps;
    const stepZ = cz + dz / steps;
    const res = resolveTrainingWalkCollision(stepX, stepZ, radius);
    cx = res.x;
    cz = res.z;
    if (res.collided) anyCollision = true;
  }

  return { x: cx, z: cz, collided: anyCollision };
}

/** Check if a given (x, z) is cleanly inside the building and not overlapping any solid collider */
export function isTrainingWalkPositionClear(x: number, z: number, radius = WALK_PLAYER_RADIUS): boolean {
  if (
    x < WALK_INTERIOR_BOUNDS.minX + radius ||
    x > WALK_INTERIOR_BOUNDS.maxX - radius ||
    z < WALK_INTERIOR_BOUNDS.minZ + radius ||
    z > WALK_INTERIOR_BOUNDS.maxZ - radius
  ) {
    return false;
  }
  for (let i = 0; i < TRAINING_WALK_COLLIDERS.length; i++) {
    const box = TRAINING_WALK_COLLIDERS[i];
    const closestX = x < box.minX ? box.minX : x > box.maxX ? box.maxX : x;
    const closestZ = z < box.minZ ? box.minZ : z > box.maxZ ? box.maxZ : z;
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  return true;
}

/**
 * Return walkable floor elevation (meters) at (x, z) inside Training Center.
 * Supports smoothly climbing up and down the 2-step Safety Practice Stairs (center X = 6.35, Z = -8.55).
 */
export function getTrainingWalkFloorHeight(x: number, z: number): number {
  // Safety Practice Stairs flush against North partition wall (X: 5.52 .. 7.18, Z: -10.43 .. -9.25)
  if (z >= -10.43 && z <= -9.25) {
    if (x >= 5.94 && x <= 6.76) return 0.53; // Top center platform
    if ((x >= 5.52 && x < 5.94) || (x > 6.76 && x <= 7.18)) return 0.28; // Step 1 (West) & Step 2 (East)
  }
  return 0;
}

/**
 * Pick a clean human-readable zone name for the player's current (x, z) position inside Training Center.
 */
export function getTrainingWalkZoneLabel(x: number, z: number): string {
  if (z < 0) {
    if (x < -6.75 && z >= -11.45) return 'Class Room';
    if (x < -6.75 && z >= -21.65) return 'Office Room';
    if (x < -1.8 && z < -21.65) return 'Galeri Heritage & Tool License';
    if (x >= 2.05) {
      if (z >= -10.8) {
        if (x >= 10.45 && z >= -10.45 && z <= -5.45) return 'Simulator 5R (Safety Zone)';
        return 'Safety Zone';
      }
      if (z >= -16.8) return 'Basic Mentality';
      if (z >= -22.8) return 'Product Knowledge';
      if (z >= -28.8) return 'Quality Awareness';
      return 'Area Machining';
    }
    if (x >= -3.5 && x <= -0.3 && z >= -19.5 && z <= -1.9) return 'Basic Skill / Game Zone';
    return 'Koridor Ruang Tes & Kelas';
  }
  if (x < -10.25 && z > 19.3) return 'Area Partisi Barat Daya';
  if (x >= -10.25 && x < -1.8 && z > 19.3) return 'Simulator Warehouse';
  if (x < -11.0) return 'Area FQ-Packing & QC';
  if (x < -2.0) return 'Area Heat Treatment & Mesin';
  if (x > 2.2) {
    if (z < 11.5) return 'Area Robot Cell 6-Axis';
    if (z < 20.15) return 'Area Mesin Plating';
    return 'Area Mesin EDM & Pojok';
  }
  return 'Lorong Utama Training Mesin';
}
