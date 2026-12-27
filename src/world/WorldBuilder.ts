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
  roofGroup: THREE.Group;
  roofMats: THREE.MeshStandardMaterial[];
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

function makeSignTexture(label: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = fg;
  ctx.font = 'bold 62px Microsoft JhengHei, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the detailed low-poly 2.5D town edge -> main street -> town center (with Supermarket, Police Station, Fire Station).
 */
export function buildWorld(scene: THREE.Scene): WorldHandles {
  const colliders: BoxCollider[] = [];
  const houses: HouseZone[] = [];
  const streetLamps: StreetLamp[] = [];

  // Ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 180),
    new THREE.MeshStandardMaterial({ color: '#394b36', roughness: 0.96, flatShading: true })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Main asphalt road heading east toward town center
  const roadMat = new THREE.MeshStandardMaterial({ color: '#363b40', roughness: 0.92, flatShading: true });
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(165, 10), roadMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(24, 0.02, 0);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // Cross road at town center
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 96), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(42, 0.02, 0);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);

  // Sidewalks near town center
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#6b7075', roughness: 0.94, flatShading: true });
  const swNorth = new THREE.Mesh(new THREE.PlaneGeometry(66, 3.2), sidewalkMat);
  swNorth.rotation.x = -Math.PI / 2;
  swNorth.position.set(44, 0.028, -6.6);
  const swSouth = swNorth.clone();
  swSouth.position.z = 6.6;
  scene.add(swNorth, swSouth);

  // Town center plaza
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: '#585e63', roughness: 0.9, flatShading: true })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(42, 0.032, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Road dashes (InstancedMesh)
  const dashGeo = new THREE.BoxGeometry(2.6, 0.03, 0.22);
  const dashMat = new THREE.MeshBasicMaterial({ color: '#d9c98e' });
  const dashCount = 28;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(-44 + i * 5.2, 0.04, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(dashes);

  const addHouse = (opts: {
    name: string;
    signText: string;
    signBg: string;
    signFg: string;
    cx: number;
    cz: number;
    w: number;
    d: number;
    h?: number;
    wallColor: string;
    trimColor: string;
    roofColor: string;
    floorColor: string;
    doorSide: 'south' | 'north' | 'west';
    doorWidth?: number;
    props?: (cx: number, cz: number) => void;
  }) => {
    const h = opts.h ?? 3.5;
    const t = 0.45;
    const wallMat = new THREE.MeshStandardMaterial({ color: opts.wallColor, flatShading: true, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimColor, flatShading: true, roughness: 0.78 });
    const floorMat = new THREE.MeshStandardMaterial({ color: opts.floorColor, flatShading: true, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#7da5b8',
      roughness: 0.25,
      metalness: 0.2,
      emissive: '#1e313d',
      emissiveIntensity: 0.25,
    });

    // Floor + foundation curb
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(opts.w, opts.d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(opts.cx, 0.045, opts.cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const addWall = (wx: number, wz: number, ww: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, h, wd), wallMat);
      m.position.set(wx, h / 2, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);

      // Decorative base molding / accent stripe
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.05, 0.34, wd + 0.05), trimMat);
      stripe.position.set(wx, 0.22, wz);
      scene.add(stripe);

      colliders.push({
        minX: wx - ww / 2,
        maxX: wx + ww / 2,
        minZ: wz - wd / 2,
        maxZ: wz + wd / 2,
      });
    };

    const doorWidth = opts.doorWidth ?? 3.0;
    if (opts.doorSide === 'south' || opts.doorSide === 'north') {
      addWall(opts.cx - opts.w / 2, opts.cz, t, opts.d);
      addWall(opts.cx + opts.w / 2, opts.cz, t, opts.d);
      const seg = (opts.w - doorWidth) / 2;
      if (opts.doorSide === 'south') {
        addWall(opts.cx, opts.cz - opts.d / 2, opts.w, t);
        addWall(opts.cx - opts.w / 2 + seg / 2, opts.cz + opts.d / 2, seg, t);
        addWall(opts.cx + opts.w / 2 - seg / 2, opts.cz + opts.d / 2, seg, t);
      } else {
        addWall(opts.cx, opts.cz + opts.d / 2, opts.w, t);
        addWall(opts.cx - opts.w / 2 + seg / 2, opts.cz - opts.d / 2, seg, t);
        addWall(opts.cx + opts.w / 2 - seg / 2, opts.cz - opts.d / 2, seg, t);
      }

      // Windows on front wall
      const frontZ = opts.doorSide === 'south' ? opts.cz + opts.d / 2 : opts.cz - opts.d / 2;
      const winOffsetZ = opts.doorSide === 'south' ? 0.26 : -0.26;
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2, seg * 0.58), 1.15, 0.08), glassMat);
        win.position.set(opts.cx + side * (doorWidth / 2 + seg / 2), 1.9, frontZ + winOffsetZ);
        scene.add(win);
      }

      // Doorway awning + sign
      const awning = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 1.2, 0.16, 1.15), trimMat);
      awning.position.set(opts.cx, h - 0.55, frontZ + (opts.doorSide === 'south' ? 0.72 : -0.72));
      awning.castShadow = true;
      scene.add(awning);

      const signTex = makeSignTexture(opts.signText, opts.signBg, opts.signFg);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(6.4, opts.w * 0.65), 1.2),
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
      );
      signMesh.position.set(opts.cx, h + 0.15, frontZ + (opts.doorSide === 'south' ? 0.42 : -0.42));
      scene.add(signMesh);
    } else {
      // Door faces west (toward plaza)
      addWall(opts.cx, opts.cz - opts.d / 2, opts.w, t);
      addWall(opts.cx, opts.cz + opts.d / 2, opts.w, t);
      addWall(opts.cx + opts.w / 2, opts.cz, t, opts.d);
      const seg = (opts.d - doorWidth) / 2;
      addWall(opts.cx - opts.w / 2, opts.cz - opts.d / 2 + seg / 2, t, seg);
      addWall(opts.cx - opts.w / 2, opts.cz + opts.d / 2 - seg / 2, t, seg);

      const frontX = opts.cx - opts.w / 2;
      const signTex = makeSignTexture(opts.signText, opts.signBg, opts.signFg);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(6.2, opts.d * 0.62), 1.15),
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
      );
      signMesh.rotation.y = -Math.PI / 2;
      signMesh.position.set(frontX - 0.42, h + 0.15, opts.cz);
      scene.add(signMesh);
    }

    // Fading layered roof group (slab + parapet rim + AC unit)
    const roofGroup = new THREE.Group();
    const roofMat = new THREE.MeshStandardMaterial({
      color: opts.roofColor,
      flatShading: true,
      roughness: 0.85,
      transparent: true,
      opacity: 1,
    });
    const parapetMat = new THREE.MeshStandardMaterial({
      color: opts.trimColor,
      flatShading: true,
      roughness: 0.8,
      transparent: true,
      opacity: 1,
    });
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(opts.w + 0.7, 0.38, opts.d + 0.7), roofMat);
    roofSlab.position.set(opts.cx, h + 0.22, opts.cz);
    roofSlab.castShadow = true;
    roofGroup.add(roofSlab);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(opts.w + 0.9, 0.22, opts.d + 0.9), parapetMat);
    rim.position.set(opts.cx, h + 0.46, opts.cz);
    roofGroup.add(rim);

    // Rooftop AC unit detail
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.1), parapetMat);
    ac.position.set(opts.cx + opts.w * 0.22, h + 0.82, opts.cz - opts.d * 0.18);
    roofGroup.add(ac);

    scene.add(roofGroup);

    if (opts.props) opts.props(opts.cx, opts.cz);

    houses.push({
      name: opts.name,
      minX: opts.cx - opts.w / 2 - 0.5,
      maxX: opts.cx + opts.w / 2 + 0.5,
      minZ: opts.cz - opts.d / 2 - 0.5,
      maxZ: opts.cz + opts.d / 2 + 0.5,
      roofGroup,
      roofMats: [roofMat, parapetMat],
      currentOpacity: 1,
    });
  };

  // Helper to place interior shelves/desks
  const addFurniture = (x: number, z: number, w: number, h: number, d: number, color: string) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 })
    );
    m.position.set(x, h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };

  // 1. Starting Safe House (Town edge)
  addHouse({
    name: '鄰居住宅（安全基地）',
    signText: '安全基地',
    signBg: '#2e5939',
    signFg: '#d8f3dc',
    cx: -8,
    cz: -11,
    w: 10.5,
    d: 8.5,
    wallColor: '#a69a8a',
    trimColor: '#5c4028',
    roofColor: '#5e3c2c',
    floorColor: '#6b5a46',
    doorSide: 'south',
    props: (cx, cz) => {
      addFurniture(cx - 3.6, cz - 2.6, 2.2, 0.9, 1.1, '#7a583b'); // bed/table
      addFurniture(cx + 3.4, cz - 2.8, 2.4, 1.6, 0.8, '#5d4632'); // cabinet
    },
  });

  // 2. General Store (Mid street)
  addHouse({
    name: '社區雜貨店',
    signText: '雜貨店',
    signBg: '#37474f',
    signFg: '#ffe082',
    cx: 13,
    cz: 12.2,
    w: 11.5,
    d: 8.8,
    wallColor: '#919ba3',
    trimColor: '#37474f',
    roofColor: '#3e4e5c',
    floorColor: '#7c7872',
    doorSide: 'north',
    props: (cx, cz) => {
      addFurniture(cx - 2.8, cz + 1.2, 3.6, 1.5, 0.7, '#b0bec5');
      addFurniture(cx + 2.8, cz + 1.2, 3.6, 1.5, 0.7, '#b0bec5');
    },
  });

  // 3. Town Clinic (Near center)
  addHouse({
    name: '小鎮診所',
    signText: '小鎮診所',
    signBg: '#eceff1',
    signFg: '#c62828',
    cx: 22.5,
    cz: -12.5,
    w: 10.5,
    d: 8.5,
    wallColor: '#d0d7db',
    trimColor: '#455a64',
    roofColor: '#546e7a',
    floorColor: '#c3ccd1',
    doorSide: 'south',
    props: (cx, cz) => {
      addFurniture(cx - 3.2, cz - 2.4, 2.0, 0.8, 1.2, '#eceff1');
      addFurniture(cx + 3.0, cz - 2.4, 1.8, 1.6, 0.8, '#90a4ae');
    },
  });

  // 4. Town Center Supermarket (abundant food/water)
  addHouse({
    name: '市中心大賣場',
    signText: '大賣場 FOOD',
    signBg: '#e65100',
    signFg: '#fff8e1',
    cx: 44,
    cz: 20.5,
    w: 18,
    d: 12,
    h: 4.1,
    wallColor: '#b0a99f',
    trimColor: '#e65100',
    roofColor: '#4d4a47',
    floorColor: '#8d877f',
    doorSide: 'north',
    doorWidth: 4.2,
    props: (cx, cz) => {
      for (const sx of [-5.2, 0, 5.2]) {
        addFurniture(cx + sx, cz + 1.8, 1.2, 1.8, 5.4, '#cfd8dc');
      }
    },
  });

  // 5. Town Police Station (basic guns & ammo)
  addHouse({
    name: '鎮警局',
    signText: '鎮警局 POLICE',
    signBg: '#1565c0',
    signFg: '#ffffff',
    cx: 44,
    cz: -20.5,
    w: 15,
    d: 11,
    h: 4.0,
    wallColor: '#b8c4cf',
    trimColor: '#1565c0',
    roofColor: '#263238',
    floorColor: '#78848e',
    doorSide: 'south',
    doorWidth: 3.4,
    props: (cx, cz) => {
      addFurniture(cx - 4.2, cz - 2.8, 3.6, 1.0, 1.2, '#455a64'); // desk
      addFurniture(cx + 4.2, cz - 3.2, 3.2, 1.8, 0.8, '#37474f'); // gun locker
    },
  });

  // 6. Town Fire Station (fire axe, medkits, sandbags)
  addHouse({
    name: '鎮消防局',
    signText: '鎮消防局 FIRE',
    signBg: '#c62828',
    signFg: '#ffeb3b',
    cx: 62.5,
    cz: -1.0,
    w: 13.5,
    d: 13.5,
    h: 4.4,
    wallColor: '#d4ccc4',
    trimColor: '#c62828',
    roofColor: '#4a3531',
    floorColor: '#696663',
    doorSide: 'west',
    doorWidth: 4.6,
    props: (cx, cz) => {
      // Decorative fire truck inside
      addFurniture(cx + 1.5, cz - 1.5, 5.2, 2.2, 2.4, '#c62828');
      addFurniture(cx + 3.8, cz - 1.5, 1.6, 1.8, 2.1, '#eceff1');
    },
  });

  // Police cruiser prop outside police station
  const addVehicleProp = (x: number, z: number, rotY: number, bodyColor: string, topColor: string, lightBar?: boolean) => {
    const car = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.0, 2.0),
      new THREE.MeshStandardMaterial({ color: bodyColor, flatShading: true })
    );
    b.position.y = 0.72;
    b.castShadow = true;
    const t = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.75, 1.75),
      new THREE.MeshStandardMaterial({ color: topColor, flatShading: true })
    );
    t.position.set(-0.2, 1.5, 0);
    t.castShadow = true;
    car.add(b, t);
    if (lightBar) {
      const red = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.55), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
      red.position.set(-0.2, 1.96, -0.35);
      const blue = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.55), new THREE.MeshBasicMaterial({ color: 0x2979ff }));
      blue.position.set(-0.2, 1.96, 0.35);
      car.add(red, blue);
    }
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    scene.add(car);
    colliders.push({ minX: x - 2.1, maxX: x + 2.1, minZ: z - 1.15, maxZ: z + 1.15 });
  };

  addVehicleProp(16, -2.5, 0.14, '#6b4c35', '#7d5a40');
  addVehicleProp(34, -13.2, 0.04, '#1c2c40', '#eceff1', true);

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
  const radioPos = new THREE.Vector3(42, 0, -1);
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.2, 1.6),
    new THREE.MeshStandardMaterial({ color: '#455a64', flatShading: true })
  );
  towerBase.position.set(radioPos.x, 1.1, radioPos.z);
  towerBase.castShadow = true;
  scene.add(towerBase);

  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.35, 8.6, 6),
    new THREE.MeshStandardMaterial({ color: '#78909c', flatShading: true })
  );
  antenna.position.set(radioPos.x, 5.4, radioPos.z);
  antenna.castShadow = true;
  scene.add(antenna);

  const radioBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5252 })
  );
  radioBeacon.position.set(radioPos.x, 9.9, radioPos.z);
  scene.add(radioBeacon);

  colliders.push({
    minX: radioPos.x - 0.9,
    maxX: radioPos.x + 0.9,
    minZ: radioPos.z - 0.9,
    maxZ: radioPos.z + 0.9,
  });

  // Street lamps (obey blackout)
  const lampPositions: [number, number][] = [
    [-12, -5.6],
    [4, 5.6],
    [20, -5.6],
    [34, 5.6],
    [49, -5.6],
    [54, 5.6],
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

  // InstancedMesh trees around town perimeter (kept clear of new buildings)
  const treeCoords: [number, number, number][] = [];
  for (let i = 0; i < 65; i++) {
    const x = -54 + Math.sin(i * 12.9898) * 62 + (i % 5) * 4;
    const z = (i % 2 === 0 ? -1 : 1) * (31 + Math.abs(Math.cos(i * 78.233)) * 22);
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
