import * as THREE from "/lib/three.module.js";
import { GLTFLoader } from "/lib/GLTFLoader.js";

// ============================================================================
// FJRX Studio Loft v2 — 10-Desk Cycles-Baked Lo-Fi Night Attic + Living Idle AI
// ============================================================================

const wrap = document.getElementById("canvas-wrap");
const labelsLayer = document.getElementById("labels-layer");
const rosterStrip = document.getElementById("roster-strip");
const studioNameEl = document.getElementById("studio-name");
const statusSummaryEl = document.getElementById("status-summary");
const liveDotEl = document.getElementById("live-dot");
const btnMode = document.getElementById("btn-mode");
const btnReset = document.getElementById("btn-reset");

const inspectorEl = document.getElementById("inspector");
const inspName = document.getElementById("insp-name");
const inspSub = document.getElementById("insp-sub");
const inspBadge = document.getElementById("insp-badge");
const inspSnippet = document.getElementById("insp-snippet");
const inspTool = document.getElementById("insp-tool");
const inspTokens = document.getElementById("insp-tokens");
const inspTokFill = document.getElementById("insp-tok-fill");
document.getElementById("insp-close").onclick = () => selectAgent(null);

// Lightweight renderer (NoToneMapping preserves Cycles AgX baked 2K atlases 1:1)
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(33, window.innerWidth / window.innerHeight, 0.1, 160);

const camState = {
  theta: Math.PI * 0.23,
  phi: 1.04,
  radius: 21.5,
  target: new THREE.Vector3(0.1, 1.25, 0.0),
  desiredTheta: Math.PI * 0.23,
  desiredPhi: 1.04,
  desiredRadius: 21.5,
  desiredTarget: new THREE.Vector3(0.1, 1.25, 0.0),
};
function resetCamera() {
  camState.desiredTheta = Math.PI * 0.23;
  camState.desiredPhi = 1.04;
  camState.desiredRadius = 21.5;
  camState.desiredTarget.set(0.1, 1.25, 0.0);
}
btnReset.onclick = () => { selectAgent(null); resetCamera(); };

// Warm cozy lighting for dynamic PBR chibi characters
scene.add(new THREE.HemisphereLight(0xffd6a8, 0x262a4d, 1.22));
const keyAmber = new THREE.DirectionalLight(0xffba6e, 1.2);
keyAmber.position.set(-5, 8, -4);
scene.add(keyAmber);
const rimMoon = new THREE.DirectionalLight(0x82b2ff, 0.85);
rimMoon.position.set(6, 9, 6);
scene.add(rimMoon);

// Starfield + floating attic dust motes
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(200 * 3);
for (let i = 0; i < 200; i++) {
  const r = 24 + Math.random() * 18;
  const a = Math.random() * Math.PI * 2;
  starPos[i * 3] = Math.cos(a) * r;
  starPos[i * 3 + 1] = -2 + Math.random() * 18;
  starPos[i * 3 + 2] = Math.sin(a) * r;
}
starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffe9c7, size: 0.16, transparent: true, opacity: 0.78 })));

const dustCount = 55;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
const dustPhases = [];
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 12.2;
  dustPos[i * 3 + 1] = 0.5 + Math.random() * 3.2;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 9.2;
  dustPhases.push(Math.random() * Math.PI * 2);
}
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd79b, size: 0.06, transparent: true, opacity: 0.5 })));

// ============================================================================
// Spatial Map (Blender (X,Y,Z) -> Three.js (X, Z, -Y), Floor Y = 0.08)
// ============================================================================
const FLOOR_Y = 0.08;

// 10 Desk slots (seat position & row aisle Z for obstacle-free walking!)
const DESK_SLOTS = [
  // Row A (Back: Blender Y=+3.35 -> z=-3.35, chair z=-2.73, aisle z=-1.95)
  { x: -5.0, z: -3.35, seatZ: -2.73, aisleZ: -1.95 },
  { x: -2.9, z: -3.35, seatZ: -2.73, aisleZ: -1.95 },
  { x: -0.8, z: -3.35, seatZ: -2.73, aisleZ: -1.95 },
  { x:  1.3, z: -3.35, seatZ: -2.73, aisleZ: -1.95 },
  // Row B (Mid: Blender Y=+0.55 -> z=-0.55, chair z=+0.07, aisle z=+0.90)
  { x: -5.0, z: -0.55, seatZ:  0.07, aisleZ:  0.90 },
  { x: -2.9, z: -0.55, seatZ:  0.07, aisleZ:  0.90 },
  { x: -0.8, z: -0.55, seatZ:  0.07, aisleZ:  0.90 },
  { x:  1.3, z: -0.55, seatZ:  0.07, aisleZ:  0.90 },
  // Row C (Front-Left: Blender Y=-2.35 -> z=+2.35, chair z=+2.97, aisle z=+3.85)
  { x: -5.0, z:  2.35, seatZ:  2.97, aisleZ:  3.85 },
  { x: -2.9, z:  2.35, seatZ:  2.97, aisleZ:  3.85 },
];

const AVENUE_X = 2.65; // Central open walkway between Work Wing & Lounge Wing

// Interactive Cozy Lounge Activity Spots (Blender +Y maps to Three.js -Z, so rotY=0 faces -Z!)
const LOUNGE_SPOTS = [
  { id: "arcade_0",   kind: "arcade",   label: "Main Dingdong",     x: 4.45, z: -0.95, rotY: 0,                aisleZ: -0.95 },
  { id: "arcade_1",   kind: "arcade",   label: "Main Dingdong",     x: 5.55, z: -0.95, rotY: 0,                aisleZ: -0.95 },
  { id: "pingpong_L", kind: "pingpong", label: "Main Ping-Pong",    x: 2.98, z:  2.35, rotY: -Math.PI * 0.5,   aisleZ:  2.35 },
  { id: "pingpong_R", kind: "pingpong", label: "Main Ping-Pong",    x: 5.92, z:  2.35, rotY:  Math.PI * 0.5,   aisleZ:  2.35 },
  { id: "coffee_0",   kind: "coffee",   label: "Ambil Kopi",        x: 4.65, z: -3.35, rotY: 0,                aisleZ: -3.35 },
  { id: "coffee_1",   kind: "coffee",   label: "Ngopi Santai",      x: 5.55, z: -3.35, rotY: 0,                aisleZ: -3.35 },
  { id: "nap_sofa",   kind: "nap_sofa", label: "Tidur di Sofa Zzz", x: -0.68, z: 4.22, rotY: 0,                aisleZ:  3.85 },
  { id: "nap_bean",   kind: "nap_bean", label: "Rebahan Zzz",       x: 1.45, z:  3.90, rotY:  Math.PI * 0.85,  aisleZ:  3.85 },
  { id: "bookshelf",  kind: "books",    label: "Baca Buku",         x: -5.45, z: -1.95, rotY:  Math.PI * 0.5,  aisleZ: -1.95 },
  { id: "stroll",     kind: "stroll",   label: "Jalan-jalan",       x: 2.65, z:  0.40, rotY:  Math.PI,         aisleZ:  0.40 },
];

// Build collision-free orthogonal aisle path between any two points in the loft!
function buildAislePath(fromX, fromZ, fromAisleZ, toX, toZ, toAisleZ) {
  const pts = [];
  const push = (x, z) => {
    if (!pts.length || Math.hypot(pts[pts.length - 1].x - x, pts[pts.length - 1].z - z) > 0.08) {
      pts.push(new THREE.Vector3(x, FLOOR_Y, z));
    }
  };
  // Step 1: step out into current row aisle
  push(fromX, fromAisleZ);
  // If same horizontal aisle and both in work wing, walk straight along aisle!
  if (Math.abs(fromAisleZ - toAisleZ) < 0.25 && fromX <= AVENUE_X + 0.1 && toX <= AVENUE_X + 0.1) {
    push(toX, toAisleZ);
  } else {
    // Route via central avenue (X = AVENUE_X) so characters never clip through desks or ping-pong table!
    if (fromX > AVENUE_X + 0.5 && Math.abs(fromZ - 2.35) < 0.6 && fromX > 4.4) {
      // Coming from right side of Ping-Pong: walk south around table first!
      push(5.92, 3.85);
      push(AVENUE_X, 3.85);
    } else {
      push(AVENUE_X, fromAisleZ);
    }
    if (toX > 4.4 && Math.abs(toZ - 2.35) < 0.6) {
      // Going to right side of Ping-Pong: route around south side!
      push(AVENUE_X, 3.85);
      push(5.92, 3.85);
    } else {
      push(AVENUE_X, toAisleZ);
      push(toX, toAisleZ);
    }
  }
  push(toX, toZ);
  return pts;
}

// ============================================================================
// Procedural Textures (Monitor UIs, Retro Arcade Pixel Screens, Floating Zzz)
// ============================================================================
function makeScreenTexture(idx, accentHex) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#121a30";
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = "rgba(255,255,255,0.08)";
  g.fillRect(0, 0, 256, 18);
  const mode = idx % 4;
  if (mode === 0) {
    [115, 165, 90, 195, 130, 155, 100, 175].forEach((w, i) => {
      g.fillStyle = i % 3 === 0 ? accentHex : i % 2 === 0 ? "#ffd08a" : "#9bd3ff";
      g.fillRect(16 + (i % 2) * 14, 28 + i * 15, w, 7);
    });
  } else if (mode === 1) {
    g.fillStyle = "#222f54"; g.fillRect(14, 26, 165, 118);
    g.fillStyle = "#ffbe5c"; g.beginPath(); g.arc(96, 84, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff4df"; g.beginPath(); g.arc(96, 80, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6ee6b5"; g.fillRect(188, 28, 54, 22);
    g.fillStyle = "#ff879c"; g.fillRect(188, 58, 54, 22);
    g.fillStyle = "#6ec8ff"; g.fillRect(188, 88, 54, 52);
  } else if (mode === 2) {
    for (let i = 0; i < 28; i++) {
      const h = 14 + Math.abs(Math.sin(i * 0.72) * 70 + Math.cos(i * 1.4) * 28);
      g.fillStyle = i % 2 === 0 ? accentHex : "#ffd08a";
      g.fillRect(12 + i * 8.4, 88 - h / 2, 5, h);
    }
  } else {
    g.fillStyle = "#1e2948"; g.fillRect(56, 22, 144, 126);
    g.fillStyle = "#ff5e6c"; g.beginPath(); g.roundRect(102, 66, 52, 34, 8); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(122, 74); g.lineTo(139, 83); g.lineTo(122, 92); g.closePath(); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeArcadeTexture(idx) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = idx === 0 ? "#0d1633" : "#1f0e29";
  g.fillRect(0, 0, 128, 128);
  const cols = idx === 0 ? ["#6ee6b5", "#6ec8ff", "#ffe066"] : ["#ff879c", "#ffbe5c", "#b794f4"];
  for (let row = 0; row < 4; row++) {
    g.fillStyle = cols[row % cols.length];
    for (let col = 0; col < 6; col++) {
      if ((row + col) % 2 === 0) g.fillRect(14 + col * 18, 16 + row * 14, 11, 8);
    }
  }
  g.fillStyle = "#ffffff";
  g.fillRect(56, 102, 16, 8);
  g.fillStyle = "#ff5e6c";
  g.fillRect(62, 82, 4, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function makeWallSignTexture(text) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 112;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 112);
  grad.addColorStop(0, "#24140c");
  grad.addColorStop(1, "#180d08");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = "#d9a25f";
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 100);
  const label = (text || "FJRX STUDIO").toUpperCase();
  let fontSize = 54;
  g.font = `800 ${fontSize}px 'Segoe UI', system-ui, sans-serif`;
  while (g.measureText(label).width > 456 && fontSize > 24) {
    fontSize -= 2;
    g.font = `800 ${fontSize}px 'Segoe UI', system-ui, sans-serif`;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(255, 210, 130, 0.75)";
  g.shadowBlur = 12;
  g.fillStyle = "#fff1cc";
  g.fillText(label, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dynamic 3D wall plaque covering the baked sign so `studioName` in roster.json updates the 3D wall too
const wallSignMat = new THREE.MeshBasicMaterial({ map: makeWallSignTexture("FJRX STUDIO") });
const wallSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 0.42), wallSignMat);
wallSignMesh.position.set(0.35, 1.50, -4.92);
scene.add(wallSignMesh);
let currentWallSignText = "FJRX STUDIO";

function updateWallSign(text) {
  const next = (text || "FJRX STUDIO").trim();
  if (next === currentWallSignText) return;
  currentWallSignText = next;
  if (wallSignMat.map) wallSignMat.map.dispose();
  wallSignMat.map = makeWallSignTexture(next);
  wallSignMat.needsUpdate = true;
}

function makeZzzSprite() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.font = "bold 46px 'Segoe UI', sans-serif";
  g.fillStyle = "#ffe5a8";
  g.strokeStyle = "#261c3a";
  g.lineWidth = 6;
  g.strokeText("Z", 18, 96); g.fillText("Z", 18, 96);
  g.font = "bold 36px 'Segoe UI', sans-serif";
  g.strokeText("z", 54, 68); g.fillText("z", 54, 68);
  g.font = "bold 28px 'Segoe UI', sans-serif";
  g.strokeText("z", 82, 44); g.fillText("z", 82, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.0, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.65, 0.65, 1);
  return sp;
}

function applyPlanarBoxUV(mesh) {
  mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  const pos = mesh.geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const dx = Math.max(0.001, bb.max.x - bb.min.x);
  const dy = Math.max(0.001, bb.max.y - bb.min.y);
  const dz = Math.max(0.001, bb.max.z - bb.min.z);
  const useX = dx >= dz;
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = useX ? (pos.getX(i) - bb.min.x) / dx : (pos.getZ(i) - bb.min.z) / dz;
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / dy;
  }
  mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

// ============================================================================
// Load Cycles-Baked Loft GLBs + Articulated Chibi Character Template
// ============================================================================
const loader = new GLTFLoader();
let charTemplateScene = null;
const deskScreens = new Map();
const arcadeScreens = [];
const fairyBulbs = [];
let pingPongBall = null;

async function loadStudioAssets() {
  const [roomGltf, desksGltf, dynGltf, charGltf] = await Promise.all([
    loader.loadAsync("/assets/loft_room_baked.glb"),
    loader.loadAsync("/assets/loft_desks_baked.glb"),
    loader.loadAsync("/assets/loft_dynamic.glb"),
    loader.loadAsync("/assets/char_template.glb"),
  ]);

  for (const g of [roomGltf.scene, desksGltf.scene]) {
    g.traverse((o) => { if (o.isMesh && o.material) o.material.toneMapped = false; });
    scene.add(g);
  }

  dynGltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name.startsWith("FairyBulb_")) {
      o.material = new THREE.MeshBasicMaterial({ color: 0xffe49e });
      fairyBulbs.push({ mesh: o, phase: Math.random() * Math.PI * 2 });
    } else if (o.name.startsWith("DeskScreen_")) {
      const idx = parseInt(o.name.slice("DeskScreen_".length), 10);
      applyPlanarBoxUV(o);
      const colors = ["#6ec8ff", "#ffbe5c", "#ff879c", "#6ee6b5"];
      const mat = new THREE.MeshBasicMaterial({ map: makeScreenTexture(idx, colors[idx % 4]), color: new THREE.Color(0x555e78) });
      o.material = mat;
      deskScreens.set(idx, mat);
    } else if (o.name.startsWith("ArcadeScreen_")) {
      const idx = parseInt(o.name.slice("ArcadeScreen_".length), 10);
      applyPlanarBoxUV(o);
      const mat = new THREE.MeshBasicMaterial({ map: makeArcadeTexture(idx), color: new THREE.Color(0xffffff) });
      o.material = mat;
      arcadeScreens.push(mat);
    } else if (o.name.startsWith("ArcadeMarquee_")) {
      const isA = o.name.endsWith("0");
      o.material = new THREE.MeshBasicMaterial({ color: isA ? 0x6ef0ff : 0xffc864 });
    } else if (o.name === "PingPongBall") {
      o.material = new THREE.MeshBasicMaterial({ color: 0xfff8de });
      pingPongBall = o;
    }
  });
  scene.add(dynGltf.scene);

  charTemplateScene = charGltf.scene;
}

// ============================================================================
// Dynamic Agent Spawner + Living Idle State Machine
// ============================================================================
const agents = new Map();
const clickableMeshes = [];
const spotOccupancy = new Map(); // spotId -> agentId

function cloneCharacterForAgent(cfg) {
  const root = charTemplateScene.clone(true);
  const swColor = new THREE.Color(cfg.sweater || "#5889b8");
  const hairColor = new THREE.Color(cfg.hair || "#341e12");
  const accColor = new THREE.Color(cfg.accent || "#ffbe6b");

  // Clone mutable materials so each spawned character keeps unique sweater/hair/accessory colors!
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mname = (o.material && o.material.name) || "";
    if (mname.includes("MAT_TplSweater")) {
      o.material = o.material.clone();
      o.material.color.copy(swColor);
    } else if (mname.includes("MAT_TplHair")) {
      o.material = o.material.clone();
      o.material.color.copy(hairColor);
    } else if (mname.includes("MAT_TplAccent")) {
      o.material = o.material.clone();
      o.material.color.copy(accColor);
    }
    o.userData.agentId = cfg.id;
  });

  // Show ONLY the chosen cute accessory
  const accName = `Acc_${cfg.accessory || "glasses"}`;
  ["Acc_glasses", "Acc_beanie", "Acc_headphones", "Acc_beret", "Acc_cap"].forEach((nm) => {
    const node = root.getObjectByName(nm);
    if (node) node.visible = (nm === accName);
  });

  const heldMug = root.getObjectByName("HeldMug");
  const heldPaddle = root.getObjectByName("HeldPaddle");
  if (heldMug) heldMug.visible = false;
  if (heldPaddle) heldPaddle.visible = false;

  scene.add(root);
  return {
    root,
    body: root.getObjectByName("Body"),
    head: root.getObjectByName("Head"),
    armL: root.getObjectByName("ArmL"),
    armR: root.getObjectByName("ArmR"),
    legL: root.getObjectByName("LegL"),
    legR: root.getObjectByName("LegR"),
    eyeL: root.getObjectByName("EyeL"),
    eyeR: root.getObjectByName("EyeR"),
    heldMug,
    heldPaddle,
  };
}

function releaseSpot(agent) {
  if (agent.spotId && spotOccupancy.get(agent.spotId) === agent.id) {
    spotOccupancy.delete(agent.spotId);
  }
  agent.spotId = null;
  agent.spot = null;
}

function pickFreeLoungeSpot(agent) {
  releaseSpot(agent);
  const free = LOUNGE_SPOTS.filter((s) => !spotOccupancy.has(s.id));
  if (!free.length) return null;
  const chosen = free[Math.floor(Math.random() * free.length)];
  spotOccupancy.set(chosen.id, agent.id);
  agent.spotId = chosen.id;
  agent.spot = chosen;
  return chosen;
}

function commandGoToDesk(agent) {
  if (agent.mode === "at_desk" || agent.mode === "walking_to_desk") return;
  const fromAisle = agent.spot ? agent.spot.aisleZ : agent.desk.aisleZ;
  releaseSpot(agent);
  agent.path = buildAislePath(
    agent.pos.x, agent.pos.z, fromAisle,
    agent.desk.x, agent.desk.seatZ, agent.desk.aisleZ
  );
  agent.pathIdx = 0;
  agent.mode = "walking_to_desk";
}

function commandGoToLounge(agent, forcedSpotId = null) {
  const fromAisle = agent.spot ? agent.spot.aisleZ : agent.desk.aisleZ;
  let chosen = null;
  if (forcedSpotId) {
    const sp = LOUNGE_SPOTS.find((s) => s.id === forcedSpotId && !spotOccupancy.has(s.id));
    if (sp) {
      releaseSpot(agent);
      spotOccupancy.set(sp.id, agent.id);
      agent.spotId = sp.id;
      agent.spot = sp;
      chosen = sp;
    }
  }
  if (!chosen) chosen = pickFreeLoungeSpot(agent);
  if (!chosen) return;
  agent.path = buildAislePath(
    agent.pos.x, agent.pos.z, fromAisle,
    chosen.x, chosen.z, chosen.aisleZ
  );
  agent.pathIdx = 0;
  agent.mode = "walking_to_lounge";
}

function ensureAgent(cfg) {
  if (agents.has(cfg.id)) return agents.get(cfg.id);
  const deskIdx = Math.min(cfg.deskIndex ?? agents.size, DESK_SLOTS.length - 1);
  const desk = DESK_SLOTS[deskIdx];
  const rig = cloneCharacterForAgent(cfg);

  // Invisible click hitbox synced to character position
  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.35, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.userData.agentId = cfg.id;
  scene.add(hitbox);
  clickableMeshes.push(hitbox);

  // Status ring, waiting orb, floating Zzz sprite
  const statusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.024, 8, 24, Math.PI * 1.4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.accent || "#6ee6b5"), transparent: true, opacity: 0.0 })
  );
  statusRing.rotation.x = Math.PI / 2;
  scene.add(statusRing);

  const waitOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.0 })
  );
  scene.add(waitOrb);

  const zzzSprite = makeZzzSprite();
  scene.add(zzzSprite);

  // Floating HTML label + bottom roster chip
  const tagEl = document.createElement("div");
  tagEl.className = "desk-tag";
  tagEl.innerHTML = `<div class="desk-tag-row"><span class="state-dot"></span><span>${cfg.name}</span></div><div class="desk-tag-act">Santai</div>`;
  tagEl.onclick = (e) => { e.stopPropagation(); selectAgent(cfg.id); };
  labelsLayer.appendChild(tagEl);

  const chipEl = document.createElement("button");
  chipEl.className = "mini-chip";
  chipEl.innerHTML = `<span class="state-dot"></span><span>${cfg.name}</span>`;
  chipEl.onclick = () => selectAgent(cfg.id);
  rosterStrip.appendChild(chipEl);

  const agent = {
    id: cfg.id,
    deskIdx,
    desk,
    rig,
    hitbox,
    statusRing,
    waitOrb,
    zzzSprite,
    tagEl,
    chipEl,
    data: { ...cfg },
    pos: new THREE.Vector3(desk.x, FLOOR_Y, desk.seatZ),
    rotY: 0, // Facing -Z (toward desk monitor)
    mode: "at_desk", // at_desk | walking_to_lounge | at_lounge | walking_to_desk
    path: [],
    pathIdx: 0,
    spotId: null,
    spot: null,
    idleTimer: 3 + Math.random() * 6,
    blinkTimer: 2 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
  };
  rig.root.position.copy(agent.pos);
  rig.root.rotation.y = agent.rotY;
  agents.set(cfg.id, agent);
  return agent;
}

// ============================================================================
// Live API Polling & Rich Demo Mode (Shows Working + Dingdong + Ping-Pong + Nap!)
// ============================================================================
let demoMode = false;
let selectedAgentId = null;

const DEMO_SNAPSHOT = {
  studioName: "FJRX STUDIO",
  desks: [
    { deskIndex: 0, id: "tukang-engine", name: "Tukang Engine", subtitle: "R&D · Shader · GPU", accent: "#6ec8ff", sweater: "#4686b8", hair: "#2b1910", accessory: "glasses", state: "working", activity: "coding", activityLabel: "Menulis shader v8", lastTool: "edit_file", tokens: 48000, snippet: "Menyempurnakan v8_facelight & bounce light" },
    { deskIndex: 1, id: "kru-visual-3d", name: "Kru Visual 3D", subtitle: "Set · Cast · Render", accent: "#ffbe5c", sweater: "#d68934", hair: "#3f2214", accessory: "beanie", state: "working", activity: "rendering", activityLabel: "Render RTX 3050", lastTool: "run_command", tokens: 124000, snippet: "Menjalankan RENDER_THREEJS.bat + cek stills" },
    { deskIndex: 2, id: "tukang-sound", name: "Tukang Sound", subtitle: "Real SFX · -14 LUFS", accent: "#ff879c", sweater: "#cc5971", hair: "#4a2312", accessory: "headphones", state: "waiting", activity: "waiting", activityLabel: "Siap ditinjau", lastTool: "write_file", tokens: 31000, snippet: "Claude/mix.wav (-14 LUFS) selesai, menunggu review" },
    { deskIndex: 3, id: "uploader", name: "Uploader", subtitle: "YouTube · FJRX & LEHTI", accent: "#6ee6b5", sweater: "#439978", hair: "#26160e", accessory: "beret", state: "idle", activity: "idle", activityLabel: "Main Dingdong", lastTool: "run_command", tokens: 338000, snippet: "Batch LEHTI terjadwal — istirahat main Dingdong", _demoSpot: "arcade_0" },
    { deskIndex: 4, id: "kanit-rickclips", name: "Kanit Rickclips", subtitle: "Kepala Unit · v7+", accent: "#b794f4", sweater: "#7b5eb5", hair: "#352014", accessory: "cap", state: "idle", activity: "idle", activityLabel: "Main Ping-Pong", lastTool: "invoke_subagent", tokens: 22000, snippet: "Semua kru jalan lancar — istirahat main Ping-Pong", _demoSpot: "pingpong_L" },
    { deskIndex: 5, id: "sutradara-voice", name: "Sutradara Voice", subtitle: "Script · Timing · Cast", accent: "#f6ad55", sweater: "#c97a2b", hair: "#4a2815", accessory: "glasses", state: "idle", activity: "idle", activityLabel: "Main Ping-Pong", lastTool: "write_file", tokens: 19000, snippet: "Captions & storyboard siap — tanding Ping-Pong", _demoSpot: "pingpong_R" },
    { deskIndex: 6, id: "tukang-edit-lehti", name: "Tukang Edit LEHTI", subtitle: "Auto-discovered Agent", accent: "#63b3ed", sweater: "#3c7db3", hair: "#24160f", accessory: "beanie", state: "idle", activity: "idle", activityLabel: "Tidur di Sofa Zzz", lastTool: null, tokens: 0, snippet: "Batch edit selesai — tidur siang di sofa", _demoSpot: "nap_sofa" },
    { deskIndex: 7, id: "riset-ide", name: "Riset Ide", subtitle: "Auto-discovered Agent", accent: "#f687b3", sweater: "#c45684", hair: "#3d1e12", accessory: "headphones", state: "idle", activity: "idle", activityLabel: "Ambil Kopi", lastTool: null, tokens: 0, snippet: "Bikin kopi espresso dulu di coffee bar", _demoSpot: "coffee_0" },
  ],
};

function stateColor(state) {
  if (state === "working") return "#6ee6b5";
  if (state === "waiting") return "#ffbe6b";
  return "#9aa2c4";
}
function formatTokens(n) {
  if (!n) return "0 token";
  return n >= 1000 ? `${Math.round(n / 1000)}K token` : `${n} token`;
}

function applyPayload(payload, snapInstant = false) {
  if (!payload || !Array.isArray(payload.desks) || !charTemplateScene) return;
  const sName = payload.studioName || "FJRX STUDIO";
  studioNameEl.textContent = sName;
  updateWallSign(sName);

  let working = 0, waiting = 0, lounge = 0;
  payload.desks.forEach((d) => {
    const ag = ensureAgent(d);
    ag.data = d;
    if (d.state === "working") {
      working++;
      if (snapInstant) {
        releaseSpot(ag);
        ag.pos.set(ag.desk.x, FLOOR_Y, ag.desk.seatZ);
        ag.rotY = 0;
        ag.mode = "at_desk";
        ag.path = [];
      } else {
        commandGoToDesk(ag);
      }
    } else if (d.state === "waiting") {
      waiting++;
      if (snapInstant) {
        releaseSpot(ag);
        ag.pos.set(ag.desk.x, FLOOR_Y, ag.desk.seatZ);
        ag.rotY = 0;
        ag.mode = "at_desk";
        ag.path = [];
      } else {
        commandGoToDesk(ag);
      }
    } else {
      lounge++;
      if (snapInstant && d._demoSpot) {
        const sp = LOUNGE_SPOTS.find((s) => s.id === d._demoSpot);
        if (sp) {
          releaseSpot(ag);
          spotOccupancy.set(sp.id, ag.id);
          ag.spotId = sp.id;
          ag.spot = sp;
          ag.pos.set(sp.x, FLOOR_Y, sp.z);
          ag.rotY = sp.rotY;
          ag.mode = "at_lounge";
          ag.idleTimer = 14 + Math.random() * 10;
          ag.path = [];
        }
      } else if (ag.mode === "at_desk" || ag.mode === "walking_to_desk") {
        commandGoToLounge(ag, d._demoSpot || null);
      }
    }

    const col = stateColor(d.state);
    ag.tagEl.querySelector(".state-dot").style.background = col;
    ag.tagEl.querySelector(".state-dot").style.boxShadow = d.state === "idle" ? "none" : `0 0 8px ${col}`;
    ag.chipEl.querySelector(".state-dot").style.background = col;
  });

  if (demoMode) {
    liveDotEl.classList.add("demo");
    statusSummaryEl.textContent = `Demo Loft · ${payload.desks.length}/10 agent · ${working} kerja · ${lounge} santai`;
  } else {
    liveDotEl.classList.remove("demo");
    statusSummaryEl.textContent = `Live · ${payload.desks.length}/10 agent · ${working} kerja · ${waiting} tunggu · 0 token`;
  }
  if (selectedAgentId) renderInspector(selectedAgentId);
}

function selectAgent(id) {
  selectedAgentId = id;
  agents.forEach((a, aid) => {
    a.tagEl.classList.toggle("selected", aid === id);
    a.chipEl.classList.toggle("selected", aid === id);
  });
  if (!id) {
    inspectorEl.classList.add("hidden");
    return;
  }
  const ag = agents.get(id);
  if (!ag) return;
  camState.desiredTarget.set(ag.pos.x * 0.65, 1.15, ag.pos.z * 0.65);
  camState.desiredRadius = 12.5;
  renderInspector(id);
  inspectorEl.classList.remove("hidden");
}

function renderInspector(id) {
  const ag = agents.get(id);
  if (!ag) return;
  const d = ag.data;
  const col = stateColor(d.state);
  const liveAct = (d.state === "idle" && ag.spot) ? ag.spot.label : (d.activityLabel || d.state);
  inspName.textContent = d.name;
  inspSub.textContent = `${d.subtitle || ""} · Meja #${ag.deskIdx + 1}`;
  inspBadge.innerHTML = `<span class="state-dot" style="background:${col};box-shadow:0 0 8px ${col}"></span><span>${liveAct}</span>`;
  inspSnippet.textContent = d.snippet || "Sedang santai di ruang istirahat.";
  inspTool.textContent = `Tool: ${d.lastTool || "—"}`;
  inspTokens.textContent = formatTokens(d.tokens);
  const pct = Math.min(100, Math.round(((d.tokens || 0) / 350000) * 100));
  inspTokFill.style.width = `${pct}%`;
  inspTokFill.style.background = pct > 75 ? "#ff7b8a" : pct > 45 ? "#ffbe6b" : "#6ee6b5";
}

btnMode.onclick = () => {
  demoMode = !demoMode;
  btnMode.textContent = demoMode ? "Mode: Demo Animasi" : "Mode: Live";
  btnMode.classList.toggle("active", demoMode);
  if (demoMode) applyPayload(DEMO_SNAPSHOT, false);
  else pollStatus();
};

async function pollStatus() {
  if (demoMode) return;
  try {
    const resp = await fetch("/api/status", { cache: "no-store" });
    if (resp.ok) applyPayload(await resp.json(), false);
  } catch {
    statusSummaryEl.textContent = "Server lokal terputus";
  }
}

// ============================================================================
// Pointer Orbit, Zoom & Picking
// ============================================================================
let dragging = false, movedDist = 0, lastX = 0, lastY = 0;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

wrap.addEventListener("pointerdown", (e) => { dragging = true; movedDist = 0; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  movedDist += Math.hypot(dx, dy);
  lastX = e.clientX; lastY = e.clientY;
  camState.desiredTheta -= dx * 0.006;
  camState.desiredPhi = THREE.MathUtils.clamp(camState.desiredPhi - dy * 0.005, 0.48, 1.36);
});
window.addEventListener("pointerup", (e) => {
  if (!dragging) return;
  dragging = false;
  if (movedDist < 6) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(clickableMeshes, false);
    if (hits.length && hits[0].object.userData.agentId) selectAgent(hits[0].object.userData.agentId);
  }
});
wrap.addEventListener("wheel", (e) => {
  e.preventDefault();
  camState.desiredRadius = THREE.MathUtils.clamp(camState.desiredRadius + e.deltaY * 0.012, 9.0, 32.0);
}, { passive: false });
wrap.addEventListener("dblclick", () => { selectAgent(null); resetCamera(); });
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// Boot Sequence (Top-level await ensures instant Cycles-baked frame 1!)
// ============================================================================
try {
  await loadStudioAssets();
  const isDemoQuery = new URLSearchParams(window.location.search).get("demo") === "1";
  if (isDemoQuery) {
    demoMode = true;
    btnMode.textContent = "Mode: Demo Animasi";
    btnMode.classList.add("active");
    applyPayload(DEMO_SNAPSHOT, true);
  } else {
    await pollStatus();
    // Place initially idle agents directly into cozy lounge spots on first load!
    agents.forEach((ag) => {
      if (ag.data.state === "idle") {
        const sp = pickFreeLoungeSpot(ag);
        if (sp) {
          ag.pos.set(sp.x, FLOOR_Y, sp.z);
          ag.rotY = sp.rotY;
          ag.mode = "at_lounge";
          ag.idleTimer = 10 + Math.random() * 14;
        }
      }
    });
  }
} catch (err) {
  console.error("Failed to boot Loft v2:", err);
  statusSummaryEl.textContent = `Gagal muat 3D: ${err.message}`;
}
setInterval(pollStatus, 2000);

// ============================================================================
// Animation Loop (Walking, Sitting, Typing, Dingdong, Ping-Pong, Coffee, Zzz!)
// ============================================================================
const clock = new THREE.Clock();
const projVec = new THREE.Vector3();

function shortestAngle(from, to) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  camState.theta = THREE.MathUtils.lerp(camState.theta, camState.desiredTheta, 0.1);
  camState.phi = THREE.MathUtils.lerp(camState.phi, camState.desiredPhi, 0.1);
  camState.radius = THREE.MathUtils.lerp(camState.radius, camState.desiredRadius, 0.1);
  camState.target.lerp(camState.desiredTarget, 0.1);

  camera.position.set(
    camState.target.x + camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
    camState.target.y + camState.radius * Math.cos(camState.phi),
    camState.target.z + camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
  );
  camera.lookAt(camState.target);

  // Twinkling fairy lights & arcade glow pulse
  for (const b of fairyBulbs) b.mesh.scale.setScalar(0.92 + Math.sin(t * 2.4 + b.phase) * 0.12);
  arcadeScreens.forEach((m, i) => m.color.setScalar(0.88 + Math.sin(t * 5 + i * 2) * 0.12));

  // Dust motes
  const dArr = dustGeo.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    dArr[i * 3 + 1] += dt * 0.06;
    dArr[i * 3] += Math.sin(t * 0.55 + dustPhases[i]) * dt * 0.025;
    if (dArr[i * 3 + 1] > 3.7) dArr[i * 3 + 1] = 0.45;
  }
  dustGeo.attributes.position.needsUpdate = true;

  // Check if anyone is playing Ping-Pong to animate the bouncing ball!
  let pingPongActive = false;
  agents.forEach((ag) => {
    if (ag.mode === "at_lounge" && ag.spot && ag.spot.kind === "pingpong") pingPongActive = true;
  });
  if (pingPongBall) {
    if (pingPongActive) {
      const cyc = (t * 1.6) % 2; // 0..1 goes L->R, 1..2 goes R->L
      const u = cyc <= 1 ? cyc : 2 - cyc;
      const bx = THREE.MathUtils.lerp(3.55, 5.35, u);
      const bz = 2.35 + Math.sin(t * 2.4) * 0.25;
      const arc = Math.abs(Math.sin(u * Math.PI * 2)) * 0.34;
      pingPongBall.position.set(bx, 0.90 + arc, bz);
    } else {
      pingPongBall.position.set(4.45, 0.91, 2.35);
    }
  }

  // Dim all desk screens first; active working desks brighten below
  deskScreens.forEach((mat) => mat.color.setScalar(0.28));

  // Update each character's movement, posture, props & floating badge!
  agents.forEach((ag) => {
    const r = ag.rig;
    const ph = ag.phase;
    const st = ag.data.state;
    const act = ag.data.activity;

    // Reset held props & Zzz defaults
    if (r.heldMug) r.heldMug.visible = false;
    if (r.heldPaddle) r.heldPaddle.visible = false;
    let showZzz = false;
    let badgeText = ag.data.activityLabel || st;

    // Eye blinking (closed while sleeping!)
    ag.blinkTimer -= dt;
    if (ag.blinkTimer <= 0) ag.blinkTimer = 2.4 + Math.random() * 3.5;
    let eyeScaleY = ag.blinkTimer < 0.12 ? 0.14 : 1.0;

    // --- MOVEMENT ALONG WAYPOINT PATH ---
    if ((ag.mode === "walking_to_desk" || ag.mode === "walking_to_lounge") && ag.path.length > 0) {
      const target = ag.path[ag.pathIdx];
      const dx = target.x - ag.pos.x;
      const dz = target.z - ag.pos.z;
      const dist = Math.hypot(dx, dz);
      const speed = ag.mode === "walking_to_desk" ? 2.8 : 1.45;
      if (dist < 0.08) {
        ag.pos.x = target.x;
        ag.pos.z = target.z;
        ag.pathIdx++;
        if (ag.pathIdx >= ag.path.length) {
          ag.path = [];
          if (ag.mode === "walking_to_desk") {
            ag.mode = "at_desk";
          } else {
            ag.mode = "at_lounge";
            ag.idleTimer = 12 + Math.random() * 14;
          }
        }
      } else {
        ag.pos.x += (dx / dist) * Math.min(dist, speed * dt);
        ag.pos.z += (dz / dist) * Math.min(dist, speed * dt);
        const wantRot = Math.atan2(-dx, -dz);
        ag.rotY = THREE.MathUtils.lerp(ag.rotY, shortestAngle(ag.rotY, wantRot), 0.18);
      }

      // Cute walking posture (swinging legs & arms + bouncy step!)
      const walkFreq = ag.mode === "walking_to_desk" ? 13 : 9;
      const stride = Math.sin(t * walkFreq + ph);
      r.root.position.set(ag.pos.x, FLOOR_Y + Math.abs(stride) * 0.04, ag.pos.z);
      r.root.rotation.set(0, ag.rotY, 0);
      if (r.body) r.body.rotation.set(0.06, 0, 0);
      if (r.legL) r.legL.rotation.x = stride * 0.65;
      if (r.legR) r.legR.rotation.x = -stride * 0.65;
      if (r.armL) { r.armL.rotation.x = -stride * 0.55; r.armL.rotation.z = 0; }
      if (r.armR) { r.armR.rotation.x = stride * 0.55; r.armR.rotation.z = 0; }
      if (r.head) { r.head.rotation.set(0, Math.sin(t * 2 + ph) * 0.08, 0); }
      badgeText = ag.mode === "walking_to_desk" ? "Balik ke meja!" : (ag.spot ? `Menuju ${ag.spot.label}` : "Jalan santai");
      ag.statusRing.material.opacity = THREE.MathUtils.lerp(ag.statusRing.material.opacity, 0, 0.15);
      ag.waitOrb.material.opacity = THREE.MathUtils.lerp(ag.waitOrb.material.opacity, 0, 0.15);

    // --- AT DESK (WORKING / WAITING) ---
    } else if (ag.mode === "at_desk") {
      ag.rotY = THREE.MathUtils.lerp(ag.rotY, shortestAngle(ag.rotY, 0), 0.16);
      const bob = st === "working" ? Math.abs(Math.sin(t * 5.5 + ph)) * 0.02 : Math.sin(t * 2 + ph) * 0.012;
      r.root.position.set(ag.desk.x, FLOOR_Y + 0.12 + bob, ag.desk.seatZ);
      r.root.rotation.set(0, ag.rotY, 0);
      // Bent knees sitting cleanly forward (-Z) on swivel chair!
      if (r.legL) r.legL.rotation.x = 1.35;
      if (r.legR) r.legR.rotation.x = 1.35;
      if (r.body) r.body.rotation.set(-0.04, 0, 0);

      const smat = deskScreens.get(ag.deskIdx);
      if (st === "working") {
        const spd = act === "rendering" ? 14 : 11;
        if (smat) smat.color.setScalar(0.95 + Math.sin(t * 6 + ph) * 0.07);
        if (r.head) r.head.rotation.set(-0.10 + Math.sin(t * 4 + ph) * 0.05, Math.sin(t * 1.8 + ph) * 0.10, 0);
        if (r.armL) { r.armL.rotation.x = 1.15 + Math.sin(t * spd + ph) * 0.18; r.armL.rotation.z = 0; }
        if (r.armR) { r.armR.rotation.x = 1.15 + Math.cos(t * spd + ph) * 0.18; r.armR.rotation.z = 0; }
        ag.statusRing.position.set(ag.desk.x, FLOOR_Y + 1.48, ag.desk.seatZ);
        ag.statusRing.rotation.z = t * (act === "rendering" ? 3.2 : 1.8);
        ag.statusRing.material.opacity = THREE.MathUtils.lerp(ag.statusRing.material.opacity, 0.9, 0.12);
        ag.waitOrb.material.opacity = THREE.MathUtils.lerp(ag.waitOrb.material.opacity, 0, 0.15);
      } else if (st === "waiting") {
        if (smat) smat.color.setScalar(0.78);
        if (r.head) r.head.rotation.set(0.05, Math.sin(t * 1.6 + ph) * 0.18, 0);
        if (r.armL) { r.armL.rotation.x = 0.7; r.armL.rotation.z = 0; }
        if (r.armR) { r.armR.rotation.x = 2.65; r.armR.rotation.z = Math.sin(t * 7 + ph) * 0.32; }
        ag.statusRing.material.opacity = THREE.MathUtils.lerp(ag.statusRing.material.opacity, 0, 0.15);
        ag.waitOrb.position.set(ag.desk.x, FLOOR_Y + 1.56 + Math.sin(t * 3.5 + ph) * 0.08, ag.desk.seatZ);
        ag.waitOrb.rotation.y = t * 2.0;
        ag.waitOrb.material.opacity = THREE.MathUtils.lerp(ag.waitOrb.material.opacity, 0.95, 0.12);
      } else {
        // Still idle at desk -> head off to the lounge!
        commandGoToLounge(ag);
      }

    // --- AT LOUNGE (DINGDONG, PING-PONG, COFFEE, NAP ZZZ, BOOKS) ---
    } else if (ag.mode === "at_lounge" && ag.spot) {
      const sp = ag.spot;
      badgeText = sp.label;
      ag.rotY = THREE.MathUtils.lerp(ag.rotY, shortestAngle(ag.rotY, sp.rotY), 0.14);
      ag.statusRing.material.opacity = THREE.MathUtils.lerp(ag.statusRing.material.opacity, 0, 0.15);
      ag.waitOrb.material.opacity = THREE.MathUtils.lerp(ag.waitOrb.material.opacity, 0, 0.15);

      if (sp.kind === "arcade") {
        r.root.position.set(sp.x, FLOOR_Y + Math.abs(Math.sin(t * 6 + ph)) * 0.025, sp.z);
        r.root.rotation.set(0, ag.rotY, 0);
        if (r.body) r.body.rotation.set(-0.10, 0, 0);
        if (r.legL) r.legL.rotation.x = 0;
        if (r.legR) r.legR.rotation.x = 0;
        if (r.armL) { r.armL.rotation.x = 1.15 + Math.sin(t * 14 + ph) * 0.2; r.armL.rotation.z = 0; }
        if (r.armR) { r.armR.rotation.x = 1.15 + Math.cos(t * 16 + ph) * 0.22; r.armR.rotation.z = 0; }
        if (r.head) r.head.rotation.set(0.08, Math.sin(t * 4 + ph) * 0.12, 0);
      } else if (sp.kind === "pingpong") {
        const sw = Math.sin(t * 5.0 + (sp.id === "pingpong_R" ? Math.PI : 0));
        r.root.position.set(sp.x, FLOOR_Y + Math.abs(sw) * 0.03, sp.z + sw * 0.18);
        r.root.rotation.set(0, ag.rotY, 0);
        if (r.body) r.body.rotation.set(-0.08, sw * 0.25, 0);
        if (r.legL) r.legL.rotation.x = sw * 0.2;
        if (r.legR) r.legR.rotation.x = -sw * 0.2;
        if (r.armL) { r.armL.rotation.x = 0.4; r.armL.rotation.z = 0.2; }
        if (r.armR) { r.armR.rotation.x = 1.25 + sw * 0.65; r.armR.rotation.z = -0.25; }
        if (r.heldPaddle) r.heldPaddle.visible = true;
        if (r.head) r.head.rotation.set(-0.05, sw * 0.22, 0);
      } else if (sp.kind === "coffee") {
        const sip = Math.max(0, Math.sin(t * 1.4 + ph));
        r.root.position.set(sp.x, FLOOR_Y, sp.z);
        r.root.rotation.set(0, ag.rotY, 0);
        if (r.body) r.body.rotation.set(0, 0, 0);
        if (r.legL) r.legL.rotation.x = 0;
        if (r.legR) r.legR.rotation.x = 0;
        if (r.armL) { r.armL.rotation.x = 0.05; r.armL.rotation.z = 0; }
        if (r.armR) { r.armR.rotation.x = 0.95 + sip * 0.65; r.armR.rotation.z = 0.15; }
        if (r.heldMug) r.heldMug.visible = true;
        if (r.head) r.head.rotation.set(sip * 0.18, Math.sin(t * 0.8 + ph) * 0.12, 0);
      } else if (sp.kind === "nap_sofa" || sp.kind === "nap_bean") {
        // Lying lengthwise along sofa cushion (or lounging back on beanbag) with floating Zzz!
        const isSofa = (sp.kind === "nap_sofa");
        if (isSofa) {
          r.root.position.set(sp.x + 0.55, FLOOR_Y + 0.52, sp.z);
          r.root.rotation.set(0, 0, Math.PI * 0.46); // Head rests on left golden pillow, feet toward right armrest!
        } else {
          r.root.position.set(sp.x, FLOOR_Y + 0.44, sp.z);
          r.root.rotation.set(-0.78, ag.rotY, 0);
        }
        if (r.body) r.body.rotation.set(Math.sin(t * 1.3 + ph) * 0.04, 0, 0);
        if (r.legL) r.legL.rotation.x = isSofa ? 0.18 : 0.75;
        if (r.legR) r.legR.rotation.x = isSofa ? 0.28 : 0.85;
        if (r.armL) { r.armL.rotation.x = 0.35; r.armL.rotation.z = 0.25; }
        if (r.armR) { r.armR.rotation.x = 0.45; r.armR.rotation.z = -0.25; }
        if (r.head) r.head.rotation.set(0.12, 0.15, Math.sin(t * 1.2 + ph) * 0.08);
        eyeScaleY = 0.12;
        showZzz = true;
      } else {
        // Bookshelf / stroll
        r.root.position.set(sp.x, FLOOR_Y + Math.sin(t * 1.8 + ph) * 0.01, sp.z);
        r.root.rotation.set(0, ag.rotY, 0);
        if (r.body) r.body.rotation.set(0, 0, 0);
        if (r.legL) r.legL.rotation.x = 0;
        if (r.legR) r.legR.rotation.x = 0;
        if (r.armL) { r.armL.rotation.x = -0.5; r.armL.rotation.z = 0; }
        if (r.armR) { r.armR.rotation.x = -0.5; r.armR.rotation.z = 0; }
        if (r.head) r.head.rotation.set(-0.08 + Math.sin(t * 1.2 + ph) * 0.08, Math.sin(t * 0.9 + ph) * 0.25, 0);
      }

      // Periodically wander to a different random lounge activity!
      ag.idleTimer -= dt;
      if (ag.idleTimer <= 0 && st === "idle") {
        commandGoToLounge(ag);
      }
    }

    if (r.eyeL) r.eyeL.scale.y = eyeScaleY;
    if (r.eyeR) r.eyeR.scale.y = eyeScaleY;

    // Floating Zzz animation when sleeping
    if (showZzz) {
      const cyc = (t * 0.5 + ph) % 1;
      ag.zzzSprite.position.set(r.root.position.x + Math.sin(cyc * 4) * 0.12, r.root.position.y + 0.72 + cyc * 0.55, r.root.position.z);
      ag.zzzSprite.material.opacity = Math.sin(cyc * Math.PI) * 0.95;
    } else {
      ag.zzzSprite.material.opacity = 0;
    }

    // Keep click hitbox & floating badge synced with live character world position!
    ag.hitbox.position.set(r.root.position.x, r.root.position.y + 0.65, r.root.position.z);
    ag.tagEl.querySelector(".desk-tag-act").textContent = badgeText;
    projVec.set(r.root.position.x, r.root.position.y + 1.55, r.root.position.z);
    projVec.project(camera);
    const vis = projVec.z < 1;
    ag.tagEl.style.display = vis ? "flex" : "none";
    if (vis) {
      ag.tagEl.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
      ag.tagEl.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
    }
  });

  renderer.render(scene, camera);
}
animate();
