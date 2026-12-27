import * as THREE from 'three';
import { ITEM_DEFS, ItemId, STRUCTURE_DEFS, StructureType } from '../config/gameConfig';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Mesh;
  head: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  weaponPivot: THREE.Group;
  weaponMesh: THREE.Mesh;
  backpackMesh: THREE.Mesh;
  flashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  flashCone: THREE.Mesh;
  downedRing: THREE.Mesh;
}

export function createPlayerRig(color = '#4ea8de', isLocal = true): PlayerRig {
  const root = new THREE.Group();

  // Torso + vest detail
  const bodyMat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.76 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.42), bodyMat);
  body.position.y = 0.88;
  body.castShadow = true;
  root.add(body);

  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.71, 0.14, 0.45),
    new THREE.MeshStandardMaterial({ color: '#2b2623', flatShading: true })
  );
  belt.position.y = 0.52;
  root.add(belt);

  // Shoulders / arms
  const armMat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.78 });
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.22), armMat);
  armL.position.set(-0.44, 0.92, 0.08);
  armL.rotation.x = -0.35;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.22), armMat);
  armR.position.set(0.44, 0.92, 0.14);
  armR.rotation.x = -0.55;
  root.add(armL, armR);

  // Head + cap
  const headMat = new THREE.MeshStandardMaterial({ color: '#f0cfa8', flatShading: true, roughness: 0.8 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), headMat);
  head.position.y = 1.58;
  head.castShadow = true;
  root.add(head);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.14, 0.5),
    new THREE.MeshStandardMaterial({ color: '#23303d', flatShading: true })
  );
  cap.position.set(0, 1.82, 0.03);
  root.add(cap);

  // Legs
  const legMat = new THREE.MeshStandardMaterial({ color: '#2b323b', flatShading: true });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.24), legMat);
  legL.position.set(-0.17, 0.24, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.17;
  root.add(legL, legR);

  // Backpack (visible when large backpack equipped)
  const backpackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.66, 0.3),
    new THREE.MeshStandardMaterial({ color: '#5d7c46', flatShading: true })
  );
  backpackMesh.position.set(0, 0.94, -0.34);
  backpackMesh.visible = false;
  root.add(backpackMesh);

  // Weapon pivot in front-right
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.46, 0.98, 0.2);
  const weaponMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.11, 1.4),
    new THREE.MeshStandardMaterial({ color: '#9c7144', flatShading: true })
  );
  weaponMesh.position.set(0, 0, 0.55);
  weaponMesh.castShadow = true;
  weaponPivot.add(weaponMesh);
  root.add(weaponPivot);

  // Flashlight SpotLight
  const flashlight = new THREE.SpotLight(0xfff4d6, isLocal ? 42 : 16, 22, 0.48, 0.55, 1.2);
  flashlight.position.set(0, 1.28, 0.32);
  flashlight.castShadow = isLocal;
  const flashlightTarget = new THREE.Object3D();
  flashlightTarget.position.set(0, 0.6, 12);
  root.add(flashlightTarget);
  flashlight.target = flashlightTarget;
  root.add(flashlight);

  // Subtle translucent cone for instant flash pulse visual
  const coneGeo = new THREE.ConeGeometry(4.6, 13, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 6.5);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffffe8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const flashCone = new THREE.Mesh(coneGeo, coneMat);
  flashCone.position.set(0, 1.12, 0.35);
  root.add(flashCone);

  // Downed warning ring
  const downedRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.05, 24),
    new THREE.MeshBasicMaterial({ color: 0xff5252, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  downedRing.rotation.x = -Math.PI / 2;
  downedRing.position.y = 0.06;
  downedRing.visible = false;
  root.add(downedRing);

  return {
    root,
    body,
    head,
    legL,
    legR,
    weaponPivot,
    weaponMesh,
    backpackMesh,
    flashlight,
    flashlightTarget,
    flashCone,
    downedRing,
  };
}

export function updateWeaponMesh(rig: PlayerRig, weaponId: ItemId | null): void {
  if (!weaponId) {
    rig.weaponMesh.visible = false;
    return;
  }
  const def = ITEM_DEFS[weaponId];
  rig.weaponMesh.visible = true;
  (rig.weaponMesh.material as THREE.MeshStandardMaterial).color.set(def.color);
  if (weaponId === 'spear') {
    rig.weaponMesh.scale.set(0.9, 0.9, 1.65);
    rig.weaponMesh.position.z = 0.95;
  } else if (weaponId === 'fire_axe') {
    rig.weaponMesh.scale.set(1.5, 2.2, 1.25);
    rig.weaponMesh.position.z = 0.68;
  } else if (weaponId === 'pistol') {
    rig.weaponMesh.scale.set(0.75, 1.15, 0.42);
    rig.weaponMesh.position.z = 0.32;
  } else if (weaponId === 'shotgun') {
    rig.weaponMesh.scale.set(0.95, 1.2, 0.95);
    rig.weaponMesh.position.z = 0.56;
  } else if (weaponId === 'knife') {
    rig.weaponMesh.scale.set(0.75, 1.2, 0.45);
    rig.weaponMesh.position.z = 0.28;
  } else if (weaponId === 'plank') {
    rig.weaponMesh.scale.set(1.9, 0.55, 1.1);
    rig.weaponMesh.position.z = 0.58;
  } else {
    rig.weaponMesh.scale.set(0.9, 0.9, 1.05);
    rig.weaponMesh.position.z = 0.56;
  }
}

export interface ZombieRig {
  root: THREE.Group;
  body: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  stunHalo: THREE.Mesh;
  walkPhase: number;
}

export function createZombieRig(isRunner: boolean, variant: 'civilian' | 'police' | 'runner' = 'civilian'): ZombieRig {
  const root = new THREE.Group();
  const actualVariant = isRunner ? 'runner' : variant;
  const torsoColor =
    actualVariant === 'runner' ? '#7a2f2f' : actualVariant === 'police' ? '#2c3f57' : '#4f664d';
  const skinColor =
    actualVariant === 'runner' ? '#9e5d56' : actualVariant === 'police' ? '#6c7c69' : '#738c6e';
  const pantsColor = actualVariant === 'police' ? '#1e2733' : '#3a3531';

  // Slightly hunched upper torso group
  const upper = new THREE.Group();
  upper.position.y = 0.48;
  upper.rotation.x = actualVariant === 'runner' ? 0.24 : 0.14;
  root.add(upper);

  // Body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.88, 0.4),
    new THREE.MeshStandardMaterial({ color: torsoColor, flatShading: true, roughness: 0.9 })
  );
  body.position.y = 0.44;
  body.castShadow = true;
  upper.add(body);

  // Torn vest / blood stain detail
  const stain = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.34, 0.42),
    new THREE.MeshStandardMaterial({ color: actualVariant === 'police' ? '#1c2838' : '#5e1f1f', flatShading: true })
  );
  stain.position.set(actualVariant === 'police' ? 0 : 0.08, 0.56, 0.02);
  upper.add(stain);

  // Police badge or backpack scrap
  if (actualVariant === 'police') {
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.04),
      new THREE.MeshBasicMaterial({ color: '#ffd54f' })
    );
    badge.position.set(-0.16, 0.68, 0.23);
    upper.add(badge);
  }

  // Head + jaw + hair
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.4, 0.42),
    new THREE.MeshStandardMaterial({ color: skinColor, flatShading: true, roughness: 0.88 })
  );
  head.position.set(0, 1.12, 0.04);
  head.castShadow = true;
  upper.add(head);

  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.28),
    new THREE.MeshStandardMaterial({ color: '#4d5d49', flatShading: true })
  );
  jaw.position.set(0, 0.92, 0.1);
  upper.add(jaw);

  if (actualVariant === 'police') {
    const helmet = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.18, 0.48),
      new THREE.MeshStandardMaterial({ color: '#243447', flatShading: true })
    );
    helmet.position.set(0, 1.32, 0.04);
    upper.add(helmet);
  }

  // Arms reaching forward (articulated for bobbing/lunging)
  const armMat = new THREE.MeshStandardMaterial({ color: skinColor, flatShading: true, roughness: 0.9 });
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.66), armMat);
  armL.position.set(-0.39, 0.72, 0.34);
  armL.castShadow = true;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.66), armMat);
  armR.position.set(0.39, 0.68, 0.38);
  armR.castShadow = true;
  upper.add(armL, armR);

  // Glowing eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: actualVariant === 'runner' ? 0xff3d00 : 0xffd54f });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.05), eyeMat);
  eyeL.position.set(-0.1, 1.15, 0.25);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  upper.add(eyeL, eyeR);

  // Articulated legs
  const legMat = new THREE.MeshStandardMaterial({ color: pantsColor, flatShading: true });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), legMat);
  legL.position.set(-0.16, 0.25, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.16;
  root.add(legL, legR);

  // Stun halo for flash strobe reaction
  const stunHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff59d, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  stunHalo.rotation.x = -Math.PI / 2;
  stunHalo.position.y = 2.08;
  stunHalo.visible = false;
  root.add(stunHalo);

  return {
    root,
    body,
    legL,
    legR,
    armL,
    armR,
    eyeL,
    eyeR,
    stunHalo,
    walkPhase: Math.random() * Math.PI * 2,
  };
}

export function createLootMesh(itemId: ItemId): THREE.Group {
  const def = ITEM_DEFS[itemId];
  const group = new THREE.Group();
  const isCrate = itemId === 'food' || itemId === 'water' || itemId === 'medkit' || itemId === 'ammo';
  const geo = isCrate ? new THREE.BoxGeometry(0.56, 0.38, 0.48) : new THREE.BoxGeometry(0.46, 0.32, 0.46);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: def.color,
      flatShading: true,
      emissive: new THREE.Color(def.color),
      emissiveIntensity: 0.2,
    })
  );
  mesh.position.y = 0.21;
  mesh.castShadow = true;
  group.add(mesh);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.48, 16),
    new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.58 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return group;
}

export function createStructureMesh(type: StructureType): THREE.Mesh {
  const def = STRUCTURE_DEFS[type];
  const geo = new THREE.BoxGeometry(def.width, def.height, def.depth);
  const mat = new THREE.MeshStandardMaterial({
    color: def.color,
    flatShading: true,
    roughness: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.y = def.height / 2;
  return mesh;
}
