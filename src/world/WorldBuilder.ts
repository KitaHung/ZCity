import * as THREE from 'three';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HouseZone {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  roofMesh: THREE.Mesh;
  roofMat: THREE.MeshStandardMaterial;
  currentOpacity: number;
}

export interface BaseBuildZone {
  cx: number;
  cz: number;
  radius: number;
  ringMesh: THREE.Mesh;
}

export interface StreetLamp {
  light: THREE.PointLight;
  bulb: THREE.Mesh;
}

export interface WorldHandles {
  colliders: BoxCollider[];
  houses: HouseZone[];
  buildZone: BaseBuildZone;
  streetLamps: StreetLamp[];
  radioPos: THREE.Vector3;
  radioBeacon: THREE.Mesh;
  chunkCountLabel: string;
}

/**
 * Builds the low-poly 2.5D town edge -> main street -> town center square.
 * Uses InstancedMesh for trees & fences to keep draw calls low for future open-map chunk streaming.
 */
export function buildWorld(scene: THREE.Scene): WorldHandles {
  const colliders: BoxCollider[] = [];
  const houses: HouseZone[] = [];
  const streetLamps: StreetLamp[] = [];

  // Ground plane (grassy outskirts)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: '#3b4d38', roughness: 0.96, flatShading: true })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Main asphalt road heading east toward town center
  const roadMat = new THREE.MeshStandardMaterial({ color: '#363b40', roughness: 0.92, flatShading: true });
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(140, 10), roadMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(18, 0.02, 0);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // Cross road at town center
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 80), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(42, 0.02, 0);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);

  // Town center square plaza
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: '#565c61', roughness: 0.9, flatShading: true })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(42, 0.03, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Road dashes (InstancedMesh)
  const dashGeo = new THREE.BoxGeometry(2.6, 0.03, 0.22);
  const dashMat = new THREE.MeshBasicMaterial({ color: '#d9c98e' });
  const dashCount = 24;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(-40 + i * 5.2, 0.04, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(dashes);

  // Helper to build an enterable house with a doorway and fading roof
  const addHouse = (
    name: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    wallColor: string,
    roofColor: string,
    doorSide: 'south' | 'north'
  ) => {
    const h = 3.2;
    const t = 0.45;
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, flatShading: true, roughness: 0.85 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#6b5a46', flatShading: true, roughness: 0.9 });

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.04, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const addWall = (wx: number, wz: number, ww: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, h, wd), wallMat);
      m.position.set(wx, h / 2, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      colliders.push({
        minX: wx - ww / 2,
        maxX: wx + ww / 2,
        minZ: wz - wd / 2,
        maxZ: wz + wd / 2,
      });
    };

    // West & East walls
    addWall(cx - w / 2, cz, t, d);
    addWall(cx + w / 2, cz, t, d);

    const doorWidth = 2.8;
    const sideSeg = (w - doorWidth) / 2;
    if (doorSide === 'south') {
      addWall(cx, cz - d / 2, w, t);
      addWall(cx - w / 2 + sideSeg / 2, cz + d / 2, sideSeg, t);
      addWall(cx + w / 2 - sideSeg / 2, cz + d / 2, sideSeg, t);
    } else {
      addWall(cx, cz + d / 2, w, t);
      addWall(cx - w / 2 + sideSeg / 2, cz - d / 2, sideSeg, t);
      addWall(cx + w / 2 - sideSeg / 2, cz - d / 2, sideSeg, t);
    }

    // Fading roof
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofColor,
      flatShading: true,
      roughness: 0.85,
      transparent: true,
      opacity: 1,
    });
    const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8), roofMat);
    roofMesh.position.set(cx, h + 0.25, cz);
    roofMesh.castShadow = true;
    scene.add(roofMesh);

    houses.push({
      name,
      minX: cx - w / 2 - 0.5,
      maxX: cx + w / 2 + 0.5,
      minZ: cz - d / 2 - 0.5,
      maxZ: cz + d / 2 + 0.5,
      roofMesh,
      roofMat,
      currentOpacity: 1,
    });
  };

  // 3 enterable houses along town edge -> center
  addHouse('鄰居住宅（安全基地）', -8, -11, 10, 8, '#a3998b', '#5e3c2c', 'south');
  addHouse('社區雜貨店', 14, 11.5, 11, 8.5, '#8f9aa3', '#3b4a57', 'north');
  addHouse('小鎮診所', 24, -12, 10.5, 8.5, '#cfd4d8', '#455a64', 'south');

  // Fixed build zone around starting safe house
  const buildRadius = 11.5;
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(buildRadius - 0.18, buildRadius, 48),
    new THREE.MeshBasicMaterial({
      color: 0x69f0ae,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(-8, 0.07, -11);
  scene.add(ringMesh);
  const buildZone: BaseBuildZone = { cx: -8, cz: -11, radius: buildRadius, ringMesh };

  // Broadcast radio tower at town center plaza
  const radioPos = new THREE.Vector3(42, 0, -2);
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.2, 1.6),
    new THREE.MeshStandardMaterial({ color: '#455a64', flatShading: true })
  );
  towerBase.position.set(radioPos.x, 1.1, radioPos.z);
  towerBase.castShadow = true;
  scene.add(towerBase);

  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.35, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#78909c', flatShading: true })
  );
  antenna.position.set(radioPos.x, 5.2, radioPos.z);
  antenna.castShadow = true;
  scene.add(antenna);

  const radioBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5252 })
  );
  radioBeacon.position.set(radioPos.x, 9.3, radioPos.z);
  scene.add(radioBeacon);

  colliders.push({
    minX: radioPos.x - 0.9,
    maxX: radioPos.x + 0.9,
    minZ: radioPos.z - 0.9,
    maxZ: radioPos.z + 0.9,
  });

  // Street lamps (controlled by blackout state!)
  const lampPositions: [number, number][] = [
    [-12, -5.6],
    [4, 5.6],
    [20, -5.6],
    [34, 5.6],
    [49, -5.6],
  ];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2c3338', flatShading: true });
  for (const [lx, lz] of lampPositions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 6), poleMat);
    pole.position.set(lx, 2.3, lz);
    pole.castShadow = true;
    scene.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe49c })
    );
    bulb.position.set(lx, 4.65, lz);
    scene.add(bulb);

    const light = new THREE.PointLight(0xffd27d, 14, 16, 1.5);
    light.position.set(lx, 4.4, lz);
    scene.add(light);
    streetLamps.push({ light, bulb });
  }

  // InstancedMesh trees along outskirts (low draw calls!)
  const treeCoords: [number, number, number][] = [];
  for (let i = 0; i < 65; i++) {
    const x = -50 + Math.sin(i * 12.9898) * 58 + (i % 5) * 4;
    const z = (i % 2 === 0 ? -1 : 1) * (20 + Math.abs(Math.cos(i * 78.233)) * 28);
    treeCoords.push([x, z, 0.8 + (i % 4) * 0.18]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4028', flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  trunks.castShadow = true;

  const crownGeo = new THREE.ConeGeometry(1.65, 3.8, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#2f5432', flatShading: true });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  crowns.castShadow = true;

  treeCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 1.1 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 3.4 * s, z);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  scene.add(trunks, crowns);

  // One parked survivor car prop near town center (preview for Phase 2 vehicle system)
  const carGroup = new THREE.Group();
  const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.0, 2.0),
    new THREE.MeshStandardMaterial({ color: '#6b4c35', flatShading: true })
  );
  carBody.position.y = 0.72;
  carBody.castShadow = true;
  const carTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.75, 1.75),
    new THREE.MeshStandardMaterial({ color: '#7d5a40', flatShading: true })
  );
  carTop.position.set(-0.2, 1.5, 0);
  carTop.castShadow = true;
  carGroup.add(carBody, carTop);
  carGroup.position.set(16, 0, -2.5);
  carGroup.rotation.y = 0.14;
  scene.add(carGroup);
  colliders.push({ minX: 13.8, maxX: 18.2, minZ: -3.7, maxZ: -1.3 });

  return {
    colliders,
    houses,
    buildZone,
    streetLamps,
    radioPos,
    radioBeacon,
    chunkCountLabel: '3×3 區塊串流就緒',
  };
}
