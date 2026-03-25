// renderer.js — Three.js scene, camera, building geometry, entity meshes

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.168.0/build/three.module.js';

let scene, camera, threeRenderer;
const entityMeshes = new Map(); // id → THREE.Group

const BUILDING_COLORS = {
  residential: 0x8B7355,
  commercial:  0x4682B4,
  retail:      0xCD853F,
  office:      0x5F9EA0,
  industrial:  0x7A7A6E,
  default:     0x888888,
};

export function init(canvas) {
  // Renderer
  threeRenderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  threeRenderer.setSize(window.innerWidth, window.innerHeight);
  threeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  threeRenderer.toneMappingExposure = 1.0;
  threeRenderer.outputColorSpace = THREE.SRGBColorSpace;
  threeRenderer.shadowMap.enabled = true;
  threeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87CEEB);
  scene.fog = new THREE.FogExp2(0x87CEEB, 0.012);

  // Camera
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 800);
  camera.position.set(0, 6, 10);

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff4e0, 1.2);
  sun.position.set(60, 120, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.width  = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near   = 1;
  sun.shadow.camera.far    = 350;
  sun.shadow.camera.left   = -100;
  sun.shadow.camera.right  =  100;
  sun.shadow.camera.top    =  100;
  sun.shadow.camera.bottom = -100;
  scene.add(sun);

  // Ground plane
  const groundGeo = new THREE.PlaneGeometry(700, 700);
  const groundMat = new THREE.MeshLambertMaterial({ color: 0x3d5a3d });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Road grid (simple cross lines for visual reference)
  addRoads();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    threeRenderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function addRoads() {
  const roadMat = new THREE.MeshBasicMaterial({ color: 0x444444 });
  for (let i = -5; i <= 5; i++) {
    const hGeo = new THREE.PlaneGeometry(700, 4);
    const hMesh = new THREE.Mesh(hGeo, roadMat);
    hMesh.rotation.x = -Math.PI / 2;
    hMesh.position.set(0, 0.01, i * 60);
    scene.add(hMesh);

    const vGeo = new THREE.PlaneGeometry(4, 700);
    const vMesh = new THREE.Mesh(vGeo, roadMat);
    vMesh.rotation.x = -Math.PI / 2;
    vMesh.position.set(i * 60, 0.01, 0);
    scene.add(vMesh);
  }
}

export function addBuildings(buildings) {
  for (const b of buildings) {
    const colorHex = BUILDING_COLORS[b.type] ?? BUILDING_COLORS.default;
    const color    = new THREE.Color(colorHex);

    // Main building body
    const geo = new THREE.BoxGeometry(b.width, b.height, b.depth);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.height / 2, b.z);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Roof cap
    const roofColor = color.clone().multiplyScalar(0.65);
    const roofGeo = new THREE.BoxGeometry(b.width + 0.5, 0.5, b.depth + 0.5);
    const roofMat = new THREE.MeshLambertMaterial({ color: roofColor });
    const roof    = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(b.x, b.height + 0.25, b.z);
    scene.add(roof);

    // Window texture: simple emissive spots using a grid of tiny boxes
    addWindowLights(b, color);
  }
}

function addWindowLights(b, baseColor) {
  const winColor = baseColor.clone().offsetHSL(0, -0.2, 0.35);
  const winMat = new THREE.MeshBasicMaterial({ color: winColor });
  const floorsVisible = Math.min(b.floor_count, 12);
  const colCount      = Math.max(1, Math.floor(b.width  / 3));
  const rowCount      = floorsVisible;
  const winW = 0.8, winH = 0.7, winD = 0.05;
  const colStep = b.width  / (colCount + 1);
  const rowStep = b.height / (rowCount + 1);

  for (let col = 1; col <= colCount; col++) {
    for (let row = 1; row <= rowCount; row++) {
      if (Math.random() < 0.3) continue; // some windows dark
      const geo  = new THREE.BoxGeometry(winW, winH, winD);
      const win  = new THREE.Mesh(geo, winMat);
      const wx   = b.x - b.width  / 2 + col * colStep;
      const wy   = row * rowStep;
      const wz   = b.z + b.depth  / 2 + 0.03;
      win.position.set(wx, wy, wz);
      scene.add(win);
    }
  }
}

// --- Entity meshes ---

export function createEntityMesh(id, bodyColor, isPlayer) {
  const group = new THREE.Group();

  let color;
  try   { color = new THREE.Color(bodyColor); }
  catch { color = new THREE.Color(0x888888);  }

  // Capsule body: radius=0.4, length=1.0 → total height ~1.8
  const bodyGeo = new THREE.CapsuleGeometry(0.4, 1.0, 4, 8);
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const body    = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.9; // center of capsule sits 0.9 above feet
  body.castShadow = true;
  group.add(body);

  // Head sphere
  const headColor = color.clone().offsetHSL(0, 0, 0.12);
  const headGeo = new THREE.SphereGeometry(0.3, 8, 6);
  const headMat = new THREE.MeshLambertMaterial({ color: headColor });
  const head    = new THREE.Mesh(headGeo, headMat);
  head.position.y = 0.9 + 0.9 + 0.3; // top of capsule (0.9+0.9) + head radius (0.3)
  head.castShadow = true;
  group.add(head);

  // Floating ring for human players (cyan torus at ankle level)
  if (isPlayer) {
    const ringGeo = new THREE.TorusGeometry(0.65, 0.06, 6, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const ring    = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    group.add(ring);
  }

  scene.add(group);
  entityMeshes.set(id, group);
  return group;
}

export function removeEntityMesh(id) {
  const group = entityMeshes.get(id);
  if (!group) return;
  scene.remove(group);
  group.traverse(obj => {
    obj.geometry?.dispose();
    if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
    else obj.material?.dispose();
  });
  entityMeshes.delete(id);
}

export function updateEntityMesh(id, x, y, z, yaw) {
  const group = entityMeshes.get(id);
  if (!group) return;
  group.position.set(x, y, z);
  group.rotation.y = yaw;
}

// --- World-to-screen projection ---
const _proj = new THREE.Vector3();
export function worldToScreen(x, y, z) {
  _proj.set(x, y, z).project(camera);
  return {
    x: (_proj.x *  0.5 + 0.5) * window.innerWidth,
    y: (_proj.y * -0.5 + 0.5) * window.innerHeight,
    behind: _proj.z > 1,
  };
}

// --- Camera & render ---

const _lookTarget = new THREE.Vector3();

export function render(playerPos, playerYaw, cameraPitch, cameraMode) {
  if (cameraMode === 'overview') {
    // Top-down overview: position above city center, tiny Z offset avoids gimbal
    camera.position.set(playerPos.x, playerPos.y + 100, playerPos.z + 0.01);
    camera.lookAt(playerPos.x, playerPos.y, playerPos.z);
  } else {
    // Walk: third-person behind and above player
    const pitch = cameraPitch ?? 0.3;
    const dist  = 8;
    const offX  = -Math.sin(playerYaw) * Math.cos(pitch) * dist;
    const offY  =  Math.sin(pitch) * dist + 2;
    const offZ  = -Math.cos(playerYaw) * Math.cos(pitch) * dist;

    camera.position.set(
      playerPos.x + offX,
      playerPos.y + offY,
      playerPos.z + offZ,
    );
    _lookTarget.set(playerPos.x, playerPos.y + 1.6, playerPos.z);
    camera.lookAt(_lookTarget);
  }

  threeRenderer.render(scene, camera);
}
