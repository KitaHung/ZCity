import * as THREE from 'three';
import {
  DEFAULT_GAME_CONFIG,
  GameConfig,
  ITEM_DEFS,
  ItemId,
  RECIPES,
  STRUCTURE_DEFS,
  StructureType,
} from '../config/gameConfig';
import {
  createLootMesh,
  createPlayerRig,
  createStructureMesh,
  createZombieRig,
  PlayerRig,
  updateWeaponMesh,
  ZombieRig,
} from '../entities/EntityFactory';
import { AudioSystem } from '../systems/AudioSystem';
import { NetworkManager } from '../systems/NetworkManager';
import { loadGame, saveGame } from '../systems/SaveSystem';
import {
  InventorySlot,
  LootItemState,
  NetMessage,
  PlayerState,
  RemotePlayerSnapshot,
  SaveData,
  StructureState,
  WorldEventState,
  ZombieState,
} from '../types/game';
import { buildWorld, WorldHandles } from '../world/WorldBuilder';

export interface MapSnapshot {
  player: { x: number; z: number; angle: number };
  remotePlayers: { x: number; z: number; angle: number; name: string; downed: boolean }[];
  houses: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  buildZone: { cx: number; cz: number; radius: number };
  radioPos: { x: number; z: number };
  broadcastHeard: boolean;
  structures: { x: number; z: number; type: StructureType }[];
  loot: { x: number; z: number }[];
  zombies: { x: number; z: number; isRunner: boolean }[];
}

export interface HudSnapshot {
  player: PlayerState;
  inventory: (InventorySlot | null)[];
  maxSlots: number;
  world: WorldEventState;
  config: GameConfig;
  netStatus: string;
  connectedCount: number;
  roomCode: string;
  buildMode: boolean;
  selectedStructure: StructureType;
  insideBuildZone: boolean;
  interactPrompt: string | null;
  toast: string | null;
  activeHouse: string | null;
  zombieCount: number;
  isNightOrDawn: boolean;
}

const INITIAL_LOOT: Omit<LootItemState, 'picked'>[] = [
  // Starting house area
  { id: 'loot_stick_1', itemId: 'stick', count: 1, x: -5.2, z: -10.2 },
  { id: 'loot_knife_1', itemId: 'knife', count: 1, x: -10.2, z: -11.8 },
  { id: 'loot_food_1', itemId: 'food', count: 2, x: -8.0, z: -13.1 },
  { id: 'loot_water_1', itemId: 'water', count: 2, x: -6.8, z: -13.0 },
  { id: 'loot_wood_1', itemId: 'wood_mat', count: 4, x: -11.8, z: -6.2 },
  { id: 'loot_sand_1', itemId: 'sandbag_mat', count: 4, x: -4.2, z: -6.0 },
  { id: 'loot_band_1', itemId: 'bandage', count: 2, x: -9.5, z: -8.5 },
  { id: 'loot_bat_1', itemId: 'battery', count: 2, x: -3.2, z: -12.0 },
  { id: 'loot_plank_1', itemId: 'plank', count: 1, x: -14.2, z: -3.2 },
  // General store (mid street)
  { id: 'loot_bp_1', itemId: 'backpack', count: 1, x: 13.0, z: 12.2 },
  { id: 'loot_food_2', itemId: 'food', count: 2, x: 10.4, z: 10.6 },
  { id: 'loot_water_2', itemId: 'water', count: 2, x: 15.5, z: 10.8 },
  { id: 'loot_bat_2', itemId: 'battery', count: 2, x: 14.2, z: 14.2 },
  { id: 'loot_wood_2', itemId: 'wood_mat', count: 3, x: 9.2, z: 13.5 },
  // Clinic (near town center)
  { id: 'loot_med_1', itemId: 'medkit', count: 2, x: 22.5, z: -13.0 },
  { id: 'loot_abx_1', itemId: 'antibiotic', count: 2, x: 20.0, z: -11.4 },
  { id: 'loot_ser_1', itemId: 'serum', count: 1, x: 25.0, z: -12.8 },
  { id: 'loot_knife_2', itemId: 'knife', count: 1, x: 22.5, z: -9.5 },
  // Supermarket (town center - rich food & water)
  { id: 'loot_sup_food1', itemId: 'food', count: 4, x: 40.5, z: 18.0 },
  { id: 'loot_sup_food2', itemId: 'food', count: 3, x: 47.5, z: 19.2 },
  { id: 'loot_sup_water1', itemId: 'water', count: 4, x: 43.8, z: 22.8 },
  { id: 'loot_sup_bat', itemId: 'battery', count: 3, x: 38.2, z: 23.0 },
  { id: 'loot_sup_bp', itemId: 'backpack', count: 1, x: 49.5, z: 23.2 },
  // Town Police Station (basic guns & ammo)
  { id: 'loot_pol_pistol', itemId: 'pistol', count: 1, x: 40.2, z: -18.5 },
  { id: 'loot_pol_shotgun', itemId: 'shotgun', count: 1, x: 47.6, z: -22.8 },
  { id: 'loot_pol_ammo1', itemId: 'ammo', count: 16, x: 44.0, z: -18.0 },
  { id: 'loot_pol_ammo2', itemId: 'ammo', count: 14, x: 48.2, z: -19.2 },
  { id: 'loot_pol_bat', itemId: 'battery', count: 2, x: 39.2, z: -23.0 },
  // Town Fire Station (axe, medkits, sandbags)
  { id: 'loot_fire_axe', itemId: 'fire_axe', count: 1, x: 59.0, z: -3.5 },
  { id: 'loot_fire_med', itemId: 'medkit', count: 2, x: 64.5, z: 2.8 },
  { id: 'loot_fire_band', itemId: 'bandage', count: 4, x: 60.2, z: 3.2 },
  { id: 'loot_fire_sand', itemId: 'sandbag_mat', count: 5, x: 65.8, z: -4.2 },
  // Town center plaza
  { id: 'loot_sand_2', itemId: 'sandbag_mat', count: 3, x: 37.5, z: 4.5 },
  { id: 'loot_bat_3', itemId: 'battery', count: 2, x: 45.2, z: -4.8 },
];

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldHandles: WorldHandles;

  private ambientLight: THREE.AmbientLight;
  private sunLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private audio = new AudioSystem();
  public network: NetworkManager;

  public config: GameConfig = { ...DEFAULT_GAME_CONFIG };
  public worldState: WorldEventState = {
    day: 1,
    timeOfDay: 0.14, // bright morning
    powerPlantDestroyed: false,
    powerOut: false,
    waterOut: false,
    broadcastHeard: false,
  };

  public player: PlayerState = this.createInitialPlayer('local-player', '倖存者');
  public inventory: (InventorySlot | null)[] = [];
  private localRig: PlayerRig;

  private remotePlayers = new Map<string, RemotePlayerSnapshot>();
  private remoteRigs = new Map<string, PlayerRig>();

  private zombies: ZombieState[] = [];
  private zombieRigs = new Map<string, ZombieRig>();

  private lootItems: LootItemState[] = [];
  private lootMeshes = new Map<string, THREE.Group>();

  private structures: StructureState[] = [];
  private structureMeshes = new Map<string, THREE.Mesh>();

  private buildMode = false;
  private selectedStructure: StructureType = 'wood_wall';
  private buildGhost: THREE.Mesh;

  private keys = new Set<string>();
  private mouseNdc = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private aimWorldPos = new THREE.Vector3(0, 0, 0);

  private running = false;
  private paused = false;
  private lastTime = 0;
  private rafId = 0;
  private netSyncAccum = 0;
  private hudAccum = 0;
  private autoSaveAccum = 0;
  private attackCooldown = 0;
  private netStatus = '單人模式';
  private toastMsg: string | null = null;
  private toastTimer = 0;

  private fogOverlay: THREE.Mesh;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#273545');
    this.fog = new THREE.FogExp2('#273545', 0.008);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, container.clientWidth / container.clientHeight, 0.5, 180);
    this.camera.position.set(-8, 22, 16);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(0xdce6f2, 0.72);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
    this.sunLight.position.set(22, 36, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -45;
    this.sunLight.shadow.camera.right = 45;
    this.sunLight.shadow.camera.top = 45;
    this.sunLight.shadow.camera.bottom = -45;
    this.scene.add(this.sunLight);

    this.worldHandles = buildWorld(this.scene);

    // Night & Dawn Fog-of-War ring (tracks local player)
    const fogGeo = new THREE.RingGeometry(10.5, 58, 48);
    const fogMat = new THREE.MeshBasicMaterial({
      color: 0x05080f,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.fogOverlay = new THREE.Mesh(fogGeo, fogMat);
    this.fogOverlay.rotation.x = -Math.PI / 2;
    this.fogOverlay.position.y = 4.2;
    this.scene.add(this.fogOverlay);

    // Build ghost mesh
    this.buildGhost = new THREE.Mesh(
      new THREE.BoxGeometry(3, 1.9, 0.42),
      new THREE.MeshBasicMaterial({ color: 0x69f0ae, transparent: true, opacity: 0.45 })
    );
    this.buildGhost.visible = false;
    this.scene.add(this.buildGhost);

    // Local player rig
    this.localRig = createPlayerRig(this.player.color, true);
    this.scene.add(this.localRig.root);

    this.initInventory();
    this.spawnInitialLoot();
    this.spawnInitialZombies();

    this.network = new NetworkManager({
      onMessage: (msg, fromId) => this.handleNetMessage(msg, fromId),
      onPeerConnected: (peerId) => this.handlePeerConnected(peerId),
      onPeerDisconnected: (peerId) => this.handlePeerDisconnected(peerId),
      onStatusChange: (status) => {
        this.netStatus = status;
        this.emitHud();
      },
    });

    this.bindEvents();
  }

  private createInitialPlayer(id: string, name: string): PlayerState {
    return {
      id,
      name,
      x: -8,
      z: -3.2,
      angle: Math.PI / 2,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      hunger: 92,
      thirst: 92,
      battery: 100,
      flashlightOn: false,
      flashPulseTimer: 0,
      flashCooldown: 0,
      infected: false,
      infectionProgress: 0,
      infectionSuppressedTimer: 0,
      downed: false,
      tempReviveTimer: 0,
      hasLargeBackpack: false,
      equippedWeapon: 'plank',
      attackAnim: 0,
      color: '#4ea8de',
    };
  }

  private initInventory(): void {
    this.inventory = new Array(this.config.baseInventorySlots).fill(null);
    this.inventory[0] = { itemId: 'plank', count: 1 };
    this.inventory[1] = { itemId: 'bandage', count: 1 };
    this.inventory[2] = { itemId: 'water', count: 1 };
    updateWeaponMesh(this.localRig, this.player.equippedWeapon);
  }

  private spawnInitialLoot(): void {
    for (const def of INITIAL_LOOT) {
      const item: LootItemState = { ...def, picked: false };
      this.lootItems.push(item);
      const mesh = createLootMesh(item.itemId);
      mesh.position.set(item.x, 0, item.z);
      this.lootMeshes.set(item.id, mesh);
      this.scene.add(mesh);
    }
  }

  private spawnInitialZombies(): void {
    // Edge: sparse; Center / Police / Fire / Supermarket: denser!
    const spawns: [number, number, boolean, 'civilian' | 'police' | 'runner'][] = [
      // Edge
      [4, -3, false, 'civilian'],
      [8, 6, false, 'civilian'],
      [15, 2, false, 'civilian'],
      [20, -4, false, 'civilian'],
      [24, 5, false, 'civilian'],
      // Plaza
      [33, 2, false, 'civilian'],
      [36, -6, true, 'runner'],
      [39, 6, false, 'civilian'],
      [41, -3, false, 'civilian'],
      [44, 4, true, 'runner'],
      [46, -2, false, 'civilian'],
      // Supermarket area (more zombies)
      [38, 15, false, 'civilian'],
      [44, 15.5, false, 'civilian'],
      [48, 19, true, 'runner'],
      [41, 22, false, 'civilian'],
      // Police Station area (police zombies + runners)
      [38, -14.5, false, 'police'],
      [43, -15, false, 'police'],
      [47, -18.5, false, 'police'],
      [42, -22, true, 'runner'],
      [46, -21, false, 'police'],
      // Fire Station area
      [55, -2, false, 'civilian'],
      [58, 3, false, 'civilian'],
      [62, -3, true, 'runner'],
      [64, 2, false, 'civilian'],
      [56, -6, false, 'civilian'],
    ];
    spawns.forEach(([x, z, isRunner, variant], idx) => {
      const zState: ZombieState = {
        id: `z_${idx}`,
        x,
        z,
        angle: Math.random() * Math.PI * 2,
        hp: variant === 'police' ? 88 : isRunner ? 48 : 65,
        maxHp: variant === 'police' ? 88 : isRunner ? 48 : 65,
        isRunner,
        stunTimer: 0,
        alertTimer: 0,
        targetX: x,
        targetZ: z,
        attackCooldown: 0,
        hitFlash: 0,
      };
      this.zombies.push(zState);
      const rig = createZombieRig(isRunner, variant);
      rig.root.position.set(x, 0, z);
      this.zombieRigs.set(zState.id, rig);
      this.scene.add(rig.root);
    });
  }

  public start(): void {
    this.paused = false;
    if (this.running) {
      this.emitHud();
      return;
    }
    this.running = true;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public getMaxSlots(): number {
    return this.player.hasLargeBackpack ? this.config.largeBackpackSlots : this.config.baseInventorySlots;
  }

  public ensureInventorySize(): void {
    const target = this.getMaxSlots();
    while (this.inventory.length < target) this.inventory.push(null);
  }

  public showToast(msg: string, duration = 3.6): void {
    this.toastMsg = msg;
    this.toastTimer = duration;
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.audio.muted = !this.audio.muted;
    return this.audio.muted;
  }

  public toggleBuildMode(force?: boolean): void {
    this.buildMode = force !== undefined ? force : !this.buildMode;
    this.buildGhost.visible = this.buildMode;
    (this.worldHandles.buildZone.ringMesh.material as THREE.MeshBasicMaterial).opacity = this.buildMode ? 0.55 : 0.0;
    this.emitHud();
  }

  public selectStructure(type: StructureType): void {
    this.selectedStructure = type;
    const def = STRUCTURE_DEFS[type];
    this.buildGhost.geometry.dispose();
    this.buildGhost.geometry = new THREE.BoxGeometry(def.width, def.height, def.depth);
    this.emitHud();
  }

  public setTimePreset(preset: 'day' | 'dawn' | 'night'): void {
    if (preset === 'day') this.worldState.timeOfDay = 0.2;
    if (preset === 'dawn') this.worldState.timeOfDay = 0.03;
    if (preset === 'night') this.worldState.timeOfDay = 0.72;
    this.showToast(`已切換時間：${preset === 'day' ? '白天' : preset === 'dawn' ? '清晨（迷霧）' : '夜晚（迷霧+跑屍）'}`);
  }

  public triggerExplosionPreview(): void {
    this.worldState.day = Math.max(this.worldState.day, this.config.powerPlantExplosionDay);
    this.worldState.powerPlantDestroyed = true;
    this.worldState.powerOut = true;
    this.worldState.waterOut = true;
    this.audio.playExplosion();
    this.showToast('轟隆！遠方發電廠爆炸，全鎮即將面臨斷電與斷水危機！', 5.2);
  }

  public async saveCurrentGame(): Promise<void> {
    const data: SaveData = {
      version: 1,
      savedAt: Date.now(),
      config: this.config,
      world: { ...this.worldState },
      player: { ...this.player },
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      structures: this.structures.map((s) => ({ ...s })),
      lootPickedIds: this.lootItems.filter((l) => l.picked).map((l) => l.id),
    };
    await saveGame(data);
    this.showToast('已儲存進度至瀏覽器存檔');
  }

  public getSaveSnapshot(): SaveData {
    return {
      version: 1,
      savedAt: Date.now(),
      config: this.config,
      world: { ...this.worldState },
      player: { ...this.player },
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      structures: this.structures.map((s) => ({ ...s })),
      lootPickedIds: this.lootItems.filter((l) => l.picked).map((l) => l.id),
    };
  }

  public async tryLoadSave(data?: SaveData): Promise<boolean> {
    const save = data ?? (await loadGame());
    if (!save) return false;
    this.config = { ...DEFAULT_GAME_CONFIG, ...save.config };
    this.worldState = { ...save.world };
    this.player = { ...save.player };
    this.inventory = save.inventory.map((s) => (s ? { ...s } : null));
    this.ensureInventorySize();
    updateWeaponMesh(this.localRig, this.player.equippedWeapon);

    // Apply picked loot
    for (const id of save.lootPickedIds) {
      const item = this.lootItems.find((l) => l.id === id);
      if (item && !item.picked) {
        item.picked = true;
        const m = this.lootMeshes.get(id);
        if (m) m.visible = false;
      }
    }

    // Rebuild structures
    for (const m of this.structureMeshes.values()) this.scene.remove(m);
    this.structureMeshes.clear();
    this.structures = [];
    for (const st of save.structures) {
      this.addStructureInternal(st);
    }

    this.showToast(`已載入第 ${this.worldState.day} 天存檔`);
    return true;
  }

  public useInventorySlot(index: number): void {
    const slot = this.inventory[index];
    if (!slot) return;
    const id = slot.itemId;
    const def = ITEM_DEFS[id];

    if (def.category === 'weapon') {
      this.player.equippedWeapon = id;
      updateWeaponMesh(this.localRig, id);
      this.showToast(`已裝備：${def.name}`);
      this.emitHud();
      return;
    }

    if (id === 'backpack') {
      if (!this.player.hasLargeBackpack) {
        this.player.hasLargeBackpack = true;
        this.ensureInventorySize();
        this.localRig.backpackMesh.visible = true;
        this.consumeSlot(index, 1);
        this.audio.playPickup();
        this.showToast(`已裝備大背包！格子擴充至 ${this.getMaxSlots()} 格`);
      }
      return;
    }

    if (id === 'food') {
      this.player.hunger = Math.min(100, this.player.hunger + 38);
      this.consumeSlot(index, 1);
      this.showToast('食用罐頭，飢餓回復');
    } else if (id === 'water') {
      this.player.thirst = Math.min(100, this.player.thirst + 42);
      this.consumeSlot(index, 1);
      this.showToast('飲用瓶裝水，口渴回復');
    } else if (id === 'battery') {
      this.player.battery = Math.min(100, this.player.battery + 55);
      this.consumeSlot(index, 1);
      this.showToast('已更換電池，手電筒電量回復');
    } else if (id === 'bandage') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
      this.consumeSlot(index, 1);
      this.showToast('使用繃帶，生命回復');
    } else if (id === 'medkit') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 68);
      this.consumeSlot(index, 1);
      this.showToast('使用醫藥包，大幅回復生命');
    } else if (id === 'antibiotic') {
      if (!this.player.infected) {
        this.showToast('目前未感染病毒');
        return;
      }
      this.player.infectionSuppressedTimer = 60;
      this.consumeSlot(index, 1);
      this.showToast('服用抗生素：病毒暫時受到壓制');
    } else if (id === 'serum') {
      if (!this.player.infected) {
        this.showToast('目前未感染病毒');
        return;
      }
      this.player.infected = false;
      this.player.infectionProgress = 0;
      this.player.infectionSuppressedTimer = 0;
      this.consumeSlot(index, 1);
      this.showToast('注射抗毒血清：已徹底治癒病毒！');
    }
    this.emitHud();
  }

  public craftRecipe(recipeId: string): void {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    for (const inp of recipe.inputs) {
      if (this.countItem(inp.itemId) < inp.count) {
        this.showToast(`材料不足：需要 ${ITEM_DEFS[inp.itemId].name}`);
        return;
      }
    }
    for (const inp of recipe.inputs) {
      this.removeItem(inp.itemId, inp.count);
    }
    this.addItem(recipe.output.itemId, recipe.output.count);
    if (recipe.output.itemId === 'spear') {
      this.player.equippedWeapon = 'spear';
      updateWeaponMesh(this.localRig, 'spear');
    }
    this.audio.playBuild();
    this.showToast(`合成成功：${recipe.name}`);
    this.emitHud();
  }

  private countItem(itemId: ItemId): number {
    return this.inventory.reduce((sum, s) => (s && s.itemId === itemId ? sum + s.count : sum), 0);
  }

  private removeItem(itemId: ItemId, count: number): boolean {
    let rem = count;
    for (let i = 0; i < this.inventory.length && rem > 0; i++) {
      const s = this.inventory[i];
      if (!s || s.itemId !== itemId) continue;
      const take = Math.min(s.count, rem);
      s.count -= take;
      rem -= take;
      if (s.count <= 0) this.inventory[i] = null;
    }
    if (this.player.equippedWeapon === itemId && this.countItem(itemId) === 0) {
      this.player.equippedWeapon = null;
      updateWeaponMesh(this.localRig, null);
    }
    return rem === 0;
  }

  private consumeSlot(index: number, count: number): void {
    const s = this.inventory[index];
    if (!s) return;
    s.count -= count;
    if (s.count <= 0) this.inventory[index] = null;
  }

  private addItem(itemId: ItemId, count: number): boolean {
    const def = ITEM_DEFS[itemId];
    let rem = count;
    if (def.stackable) {
      for (const s of this.inventory) {
        if (s && s.itemId === itemId && s.count < def.maxStack) {
          const put = Math.min(def.maxStack - s.count, rem);
          s.count += put;
          rem -= put;
          if (rem <= 0) return true;
        }
      }
    }
    while (rem > 0) {
      const emptyIdx = this.inventory.findIndex((s) => s === null);
      if (emptyIdx === -1) {
        this.showToast('背包已滿！');
        return false;
      }
      const put = def.stackable ? Math.min(def.maxStack, rem) : 1;
      this.inventory[emptyIdx] = { itemId, count: put };
      rem -= put;
    }
    return true;
  }

  private handlePeerConnected(peerId: string): void {
    if (this.network.mode === 'host') {
      const players: RemotePlayerSnapshot[] = [this.toSnapshot(this.player), ...this.remotePlayers.values()];
      this.network.sendTo(peerId, {
        type: 'welcome',
        players,
        world: this.worldState,
        structures: this.structures,
        pickedLoot: this.lootItems.filter((l) => l.picked).map((l) => l.id),
      });
      this.showToast('有隊友加入連線！');
    }
  }

  private handlePeerDisconnected(peerId: string): void {
    this.remotePlayers.delete(peerId);
    const rig = this.remoteRigs.get(peerId);
    if (rig) {
      this.scene.remove(rig.root);
      this.remoteRigs.delete(peerId);
    }
    this.showToast('隊友已離開連線');
  }

  private handleNetMessage(msg: NetMessage, fromId: string): void {
    if (msg.type === 'welcome') {
      this.worldState = { ...msg.world };
      for (const id of msg.pickedLoot) {
        const it = this.lootItems.find((l) => l.id === id);
        if (it && !it.picked) {
          it.picked = true;
          const m = this.lootMeshes.get(id);
          if (m) m.visible = false;
        }
      }
      for (const st of msg.structures) {
        if (!this.structureMeshes.has(st.id)) this.addStructureInternal(st);
      }
    } else if (msg.type === 'player_update') {
      if (msg.player.id === this.player.id) return;
      this.remotePlayers.set(msg.player.id, msg.player);
      this.syncRemoteRig(msg.player);
    } else if (msg.type === 'world_sync' && this.network.mode === 'client') {
      this.worldState = { ...msg.world };
      for (const zs of msg.zombies) {
        let z = this.zombies.find((item) => item.id === zs.id);
        if (!z) continue;
        z.x = zs.x;
        z.z = zs.z;
        z.angle = zs.angle;
        z.hp = zs.hp;
        z.stunTimer = zs.stunTimer;
        const rig = this.zombieRigs.get(z.id);
        if (rig) {
          rig.root.visible = z.hp > 0;
          rig.root.position.set(z.x, 0, z.z);
          rig.root.rotation.y = z.angle;
          rig.stunHalo.visible = z.stunTimer > 0;
        }
      }
    } else if (msg.type === 'loot_pick') {
      const it = this.lootItems.find((l) => l.id === msg.id);
      if (it && !it.picked) {
        it.picked = true;
        const m = this.lootMeshes.get(msg.id);
        if (m) m.visible = false;
      }
    } else if (msg.type === 'structure_place') {
      if (!this.structureMeshes.has(msg.structure.id)) {
        this.addStructureInternal(msg.structure);
      }
    } else if (msg.type === 'broadcast_trigger') {
      this.worldState.broadcastHeard = true;
      this.audio.playRadio();
      this.showToast('廣播：「大城市已有軍隊進駐，建立安全隔離區與撤離點！」', 6);
    } else if (msg.type === 'revive_player' && msg.targetId === this.player.id) {
      this.player.downed = false;
      this.player.hp = msg.stable ? 55 : 22;
      this.player.tempReviveTimer = msg.stable ? 0 : this.config.tempReviveDurationSec;
      this.showToast(msg.stable ? '隊友用醫療用品救起了你！' : '隊友暫時拉起了你！快找繃帶止血！', 4.5);
    }
  }

  private toSnapshot(p: PlayerState): RemotePlayerSnapshot {
    return {
      id: p.id,
      name: p.name,
      x: p.x,
      z: p.z,
      angle: p.angle,
      hp: p.hp,
      flashlightOn: p.flashlightOn,
      flashPulseTimer: p.flashPulseTimer,
      downed: p.downed,
      equippedWeapon: p.equippedWeapon,
      attackAnim: p.attackAnim,
      color: p.color,
    };
  }

  private syncRemoteRig(rp: RemotePlayerSnapshot): void {
    let rig = this.remoteRigs.get(rp.id);
    if (!rig) {
      rig = createPlayerRig('#f4a261', false);
      this.remoteRigs.set(rp.id, rig);
      this.scene.add(rig.root);
    }
    rig.root.position.set(rp.x, 0, rp.z);
    rig.root.rotation.y = rp.angle;
    rig.flashlight.intensity = rp.flashlightOn ? 18 : 0;
    rig.downedRing.visible = rp.downed;
    updateWeaponMesh(rig, rp.equippedWeapon);
  }

  private addStructureInternal(st: StructureState): void {
    this.structures.push(st);
    const mesh = createStructureMesh(st.type);
    mesh.position.set(st.x, STRUCTURE_DEFS[st.type].height / 2, st.z);
    mesh.rotation.y = st.angle;
    this.structureMeshes.set(st.id, mesh);
    this.scene.add(mesh);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.paused) return;
    this.keys.add(code);

    if (code === 'KeyF') {
      this.toggleFlashlight();
    } else if (code === 'Space') {
      e.preventDefault();
      this.triggerInstantFlash();
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'KeyB') {
      this.toggleBuildMode();
    } else if (code === 'Digit1' && this.buildMode) {
      this.selectStructure('wood_wall');
    } else if (code === 'Digit2' && this.buildMode) {
      this.selectStructure('sandbag');
    } else if (code === 'Digit3' && this.buildMode) {
      this.selectStructure('barricade');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.paused) return;
    if (e.button === 0) {
      if (this.buildMode) {
        this.tryPlaceStructure();
      } else {
        this.tryMeleeAttack();
      }
    } else if (e.button === 2) {
      this.triggerInstantFlash();
    }
  };

  private toggleFlashlight(): void {
    if (this.player.battery <= 0) {
      this.player.flashlightOn = false;
      this.showToast('手電筒沒電了，請使用電池！');
      return;
    }
    this.player.flashlightOn = !this.player.flashlightOn;
    this.showToast(this.player.flashlightOn ? '手電筒：開啟（會吸引中遠方感染者）' : '手電筒：關閉', 2.0);
  }

  private triggerInstantFlash(): void {
    if (this.player.downed || this.player.flashCooldown > 0) return;
    if (this.player.battery < this.config.flashBatteryCost) {
      this.showToast('電量不足以發動瞬間強光！');
      return;
    }
    this.player.battery = Math.max(0, this.player.battery - this.config.flashBatteryCost);
    this.player.flashPulseTimer = 0.42;
    this.player.flashCooldown = this.config.flashCooldownSec;
    this.audio.playFlash();

    // Stun zombies inside flash cone!
    const fx = Math.sin(this.player.angle);
    const fz = Math.cos(this.player.angle);
    let stunned = 0;
    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      const dx = z.x - this.player.x;
      const dz = z.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > this.config.flashStrobeRange) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot >= Math.cos(this.config.flashStrobeHalfAngle)) {
        z.stunTimer = this.config.flashStunDurationSec;
        // Slight pushback away from player
        z.x += (dx / (dist || 1)) * 0.9;
        z.z += (dz / (dist || 1)) * 0.9;
        stunned++;
      }
    }
    if (stunned > 0) {
      this.showToast(`強光致盲 ${stunned} 隻感染者！`, 1.8);
    }
  }

  private spawnTracer(fromX: number, fromZ: number, toX: number, toZ: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(fromX, 1.05, fromZ),
      new THREE.Vector3(toX, 1.05, toZ),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    setTimeout(() => {
      this.scene.remove(line);
      geo.dispose();
      mat.dispose();
    }, 90);
  }

  private tryMeleeAttack(): void {
    if (this.player.downed || this.attackCooldown > 0) return;
    const weaponId = this.player.equippedWeapon;
    const def = weaponId ? ITEM_DEFS[weaponId] : null;
    const dmg = def?.damage ?? 8;
    const reach = def?.reach ?? 1.5;
    this.attackCooldown = def?.cooldown ?? 0.45;
    this.player.attackAnim = 1.0;

    // Ranged firearm branch
    if (def?.ranged) {
      if (this.countItem('ammo') <= 0) {
        this.showToast('沒有彈藥了！請到鎮警局搜刮彈藥', 2.2);
        return;
      }
      this.removeItem('ammo', 1);
      const pellets = def.pellets ?? 1;
      const spread = def.spread ?? 0.05;
      const noiseRange = def.noiseRange ?? 28;
      this.audio.playExplosion();

      let hitAny = false;
      for (let i = 0; i < pellets; i++) {
        const ang = this.player.angle + (Math.random() - 0.5) * spread;
        const dxDir = Math.sin(ang);
        const dzDir = Math.cos(ang);
        let bestZ: ZombieState | null = null;
        let bestDist = reach;

        for (const z of this.zombies) {
          if (z.hp <= 0) continue;
          const vx = z.x - this.player.x;
          const vz = z.z - this.player.z;
          const proj = vx * dxDir + vz * dzDir;
          if (proj < 0.2 || proj > bestDist) continue;
          const perp = Math.abs(vx * dzDir - vz * dxDir);
          if (perp <= 0.72) {
            bestDist = proj;
            bestZ = z;
          }
        }

        const endX = this.player.x + dxDir * bestDist;
        const endZ = this.player.z + dzDir * bestDist;
        this.spawnTracer(this.player.x, this.player.z, endX, endZ);

        if (bestZ) {
          bestZ.hp -= dmg;
          bestZ.hitFlash = 0.2;
          bestZ.x += dxDir * 0.45;
          bestZ.z += dzDir * 0.45;
          hitAny = true;
          if (bestZ.hp <= 0) {
            const rig = this.zombieRigs.get(bestZ.id);
            if (rig) rig.root.visible = false;
          }
        }
      }
      // Gunshot attracts zombies inside noiseRange!
      for (const z of this.zombies) {
        if (z.hp <= 0) continue;
        if (Math.hypot(z.x - this.player.x, z.z - this.player.z) <= noiseRange) {
          z.alertTimer = 8.0;
        }
      }
      if (hitAny) this.audio.playHit();
      return;
    }

    this.audio.playSwing();

    const fx = Math.sin(this.player.angle);
    const fz = Math.cos(this.player.angle);

    let hitAny = false;
    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      const dx = z.x - this.player.x;
      const dz = z.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + 0.45) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.25) continue;

      z.hp -= dmg;
      z.hitFlash = 0.2;
      z.x += (dx / (dist || 1)) * 0.65;
      z.z += (dz / (dist || 1)) * 0.65;
      hitAny = true;
      if (z.hp <= 0) {
        const rig = this.zombieRigs.get(z.id);
        if (rig) rig.root.visible = false;
      }
    }
    if (hitAny) this.audio.playHit();
  }

  private tryInteract(): void {
    // 1. Revive nearby downed teammate
    for (const rp of this.remotePlayers.values()) {
      if (!rp.downed) continue;
      const dist = Math.hypot(rp.x - this.player.x, rp.z - this.player.z);
      if (dist <= 2.4) {
        const hasBandage = this.countItem('bandage') > 0;
        const hasMedkit = this.countItem('medkit') > 0;
        const stable = hasBandage || hasMedkit;
        if (hasBandage) this.removeItem('bandage', 1);
        else if (hasMedkit) this.removeItem('medkit', 1);
        this.network.send({ type: 'revive_player', targetId: rp.id, stable });
        this.showToast(stable ? '已用醫療物資穩定救起隊友！' : '無醫療物資，只能暫時拉起隊友！');
        return;
      }
    }

    // 2. Broadcast tower at town center
    if (Math.hypot(this.player.x - this.worldHandles.radioPos.x, this.player.z - this.worldHandles.radioPos.z) < 3.6) {
      this.worldState.broadcastHeard = true;
      this.audio.playRadio();
      this.network.send({ type: 'broadcast_trigger' });
      this.showToast('廣播：「大城市已有軍隊進駐，建有安全隔離區與撤離點，請存活者儘速前往！」', 6.5);
      return;
    }

    // 3. Pick up nearest loot item
    let nearest: LootItemState | null = null;
    let bestDist = 2.6;
    for (const it of this.lootItems) {
      if (it.picked) continue;
      const d = Math.hypot(it.x - this.player.x, it.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        nearest = it;
      }
    }
    if (nearest) {
      if (this.addItem(nearest.itemId, nearest.count)) {
        nearest.picked = true;
        const m = this.lootMeshes.get(nearest.id);
        if (m) m.visible = false;
        this.audio.playPickup();
        this.network.send({ type: 'loot_pick', id: nearest.id, byId: this.player.id });
        this.showToast(`拾取：${ITEM_DEFS[nearest.itemId].name} ×${nearest.count}`);
      }
    }
  }

  private tryPlaceStructure(): void {
    const bz = this.worldHandles.buildZone;
    const dist = Math.hypot(this.aimWorldPos.x - bz.cx, this.aimWorldPos.z - bz.cz);
    if (dist > bz.radius) {
      this.showToast('只能在安全基地（綠色圓圈）範圍內建造！');
      return;
    }
    const def = STRUCTURE_DEFS[this.selectedStructure];
    if (this.countItem(def.costItem) < def.costCount) {
      this.showToast(`材料不足：需要 ${ITEM_DEFS[def.costItem].name} ×${def.costCount}`);
      return;
    }
    this.removeItem(def.costItem, def.costCount);
    const st: StructureState = {
      id: `st_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type: this.selectedStructure,
      x: this.aimWorldPos.x,
      z: this.aimWorldPos.z,
      angle: this.player.angle,
      hp: def.hp,
      maxHp: def.hp,
    };
    this.addStructureInternal(st);
    this.audio.playBuild();
    this.network.send({ type: 'structure_place', structure: st });
    this.showToast(`已建造：${def.name}`);
  }

  private getInteractPrompt(): string | null {
    for (const rp of this.remotePlayers.values()) {
      if (rp.downed && Math.hypot(rp.x - this.player.x, rp.z - this.player.z) <= 2.4) {
        const stable = this.countItem('bandage') > 0 || this.countItem('medkit') > 0;
        return stable ? '[E] 救起隊友（穩定）' : '[E] 暫時拉起隊友（無繃帶）';
      }
    }
    if (Math.hypot(this.player.x - this.worldHandles.radioPos.x, this.player.z - this.worldHandles.radioPos.z) < 3.6) {
      return '[E] 收聽市中心廣播塔';
    }
    for (const it of this.lootItems) {
      if (!it.picked && Math.hypot(it.x - this.player.x, it.z - this.player.z) < 2.6) {
        return `[E] 拾取 ${ITEM_DEFS[it.itemId].name} ×${it.count}`;
      }
    }
    return null;
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (!this.paused) {
      this.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number): void {
    // Timers
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.player.flashCooldown > 0) this.player.flashCooldown = Math.max(0, this.player.flashCooldown - dt);
    if (this.player.flashPulseTimer > 0) this.player.flashPulseTimer = Math.max(0, this.player.flashPulseTimer - dt);
    if (this.player.attackAnim > 0) this.player.attackAnim = Math.max(0, this.player.attackAnim - dt * 4.5);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMsg = null;
    }

    // World day/night clock
    const daySec = this.config.dayDurationMinutes * 60;
    const nightSec = this.config.nightDurationMinutes * 60;
    const totalSec = daySec + nightSec;
    this.worldState.timeOfDay += dt / Math.max(totalSec, 10);
    if (this.worldState.timeOfDay >= 1) {
      this.worldState.timeOfDay -= 1;
      this.worldState.day++;
      if (this.worldState.day === this.config.powerPlantExplosionDay && !this.worldState.powerPlantDestroyed) {
        this.worldState.powerPlantDestroyed = true;
        this.audio.playExplosion();
        this.showToast('轟隆！遠方發電廠被摧毀，預計 1 天內全鎮斷電！', 6);
      }
      if (
        this.worldState.powerPlantDestroyed &&
        !this.worldState.powerOut &&
        this.worldState.day >= this.config.powerPlantExplosionDay + this.config.blackoutDelayDays
      ) {
        this.worldState.powerOut = true;
        this.showToast('全鎮已斷電！街燈熄滅。', 5);
      }
      if (
        this.worldState.powerOut &&
        !this.worldState.waterOut &&
        this.worldState.day >=
          this.config.powerPlantExplosionDay + this.config.blackoutDelayDays + this.config.waterCutDelayDays
      ) {
        this.worldState.waterOut = true;
        this.showToast('全鎮已斷水！請依靠瓶裝水與雨水收集。', 5);
      }
    }

    // Update lighting & fog of war (Night & Dawn)
    const t = this.worldState.timeOfDay;
    const isNight = t >= 0.5;
    const isDawn = t >= 0.0 && t < 0.1;
    const nightFactor = isNight ? 1 : isDawn ? 0.55 : 0;

    const skyColor = new THREE.Color('#273545').lerp(new THREE.Color('#090d14'), nightFactor * 0.92);
    this.scene.background = skyColor;
    this.fog.color.copy(skyColor);
    this.fog.density = 0.006 + nightFactor * 0.022;
    this.ambientLight.intensity = 0.85 - nightFactor * 0.65;
    this.sunLight.intensity = 1.4 - nightFactor * 1.15;

    // Street lamps obey blackout
    for (const lamp of this.worldHandles.streetLamps) {
      const lit = !this.worldState.powerOut && (isNight || isDawn);
      lamp.light.intensity = lit ? 16 : 0;
      (lamp.bulb.material as THREE.MeshBasicMaterial).color.set(lit ? 0xffe49c : 0x26292e);
    }

    // Fog of war overlay (only active during Night & Dawn)
    const fogMat = this.fogOverlay.material as THREE.MeshBasicMaterial;
    fogMat.opacity = isNight ? 0.72 : isDawn ? 0.38 : 0.0;
    this.fogOverlay.position.set(this.player.x, 4.2, this.player.z);

    // Raycast mouse aim onto ground
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.groundPlane, this.aimWorldPos);
    if (!this.player.downed) {
      this.player.angle = Math.atan2(this.aimWorldPos.x - this.player.x, this.aimWorldPos.z - this.player.z);
    }

    // Player movement
    let vx = 0;
    let vz = 0;
    if (!this.player.downed) {
      if (this.keys.has('KeyW')) vz -= 1;
      if (this.keys.has('KeyS')) vz += 1;
      if (this.keys.has('KeyA')) vx -= 1;
      if (this.keys.has('KeyD')) vx += 1;
    }
    const moving = vx !== 0 || vz !== 0;
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.player.stamina > 5;
    const speed = sprinting ? 8.2 : 5.1;

    if (moving) {
      const len = Math.hypot(vx, vz);
      const nextX = this.player.x + (vx / len) * speed * dt;
      const nextZ = this.player.z + (vz / len) * speed * dt;
      if (!this.collides(nextX, this.player.z, 0.45)) this.player.x = nextX;
      if (!this.collides(this.player.x, nextZ, 0.45)) this.player.z = nextZ;
    }

    // Survival stats drain (gentle for playtesting)
    this.player.stamina = sprinting
      ? Math.max(0, this.player.stamina - 18 * dt)
      : Math.min(100, this.player.stamina + 14 * dt);
    this.player.hunger = Math.max(0, this.player.hunger - 0.12 * dt);
    this.player.thirst = Math.max(0, this.player.thirst - (this.worldState.waterOut ? 0.24 : 0.16) * dt);
    if (this.player.hunger <= 0 || this.player.thirst <= 0) {
      this.player.hp = Math.max(0, this.player.hp - 1.4 * dt);
    }

    // Flashlight drain
    if (this.player.flashlightOn) {
      this.player.battery = Math.max(0, this.player.battery - this.config.flashlightDrainPerSec * dt);
      if (this.player.battery <= 0) {
        this.player.flashlightOn = false;
        this.showToast('手電筒電量耗盡！');
      }
    }

    // Virus infection progress
    if (this.player.infected) {
      if (this.player.infectionSuppressedTimer > 0) {
        this.player.infectionSuppressedTimer -= dt;
      } else {
        this.player.infectionProgress = Math.min(100, this.player.infectionProgress + 0.45 * dt);
        this.player.hp = Math.max(0, this.player.hp - 0.35 * dt);
      }
    }

    // Temporary revive countdown (without bandage)
    if (this.player.tempReviveTimer > 0) {
      this.player.tempReviveTimer -= dt;
      if (this.player.tempReviveTimer <= 0) {
        this.player.downed = true;
        this.player.hp = 0;
        this.showToast('未及時使用繃帶，你再次倒下了！', 4.5);
      }
    }
    if (this.player.hp <= 0 && !this.player.downed) {
      this.player.downed = true;
      this.showToast('你已倒地！等待隊友救援（可在設定重置狀態）', 5);
    }

    // Update local player rig
    this.localRig.root.position.set(this.player.x, 0, this.player.z);
    this.localRig.root.rotation.y = this.player.angle;
    this.localRig.flashlight.intensity = this.player.flashlightOn ? 44 : this.player.flashPulseTimer > 0 ? 110 : 0;
    this.localRig.downedRing.visible = this.player.downed;
    this.localRig.weaponPivot.rotation.y = this.player.attackAnim > 0 ? Math.sin(this.player.attackAnim * Math.PI) * -1.35 : 0;
    (this.localRig.flashCone.material as THREE.MeshBasicMaterial).opacity =
      this.player.flashPulseTimer > 0 ? (this.player.flashPulseTimer / 0.42) * 0.48 : 0;

    // Build ghost positioning
    if (this.buildMode) {
      this.buildGhost.position.set(this.aimWorldPos.x, STRUCTURE_DEFS[this.selectedStructure].height / 2, this.aimWorldPos.z);
      this.buildGhost.rotation.y = this.player.angle;
      const inZone =
        Math.hypot(this.aimWorldPos.x - this.worldHandles.buildZone.cx, this.aimWorldPos.z - this.worldHandles.buildZone.cz) <=
        this.worldHandles.buildZone.radius;
      (this.buildGhost.material as THREE.MeshBasicMaterial).color.set(inZone ? 0x69f0ae : 0xff5252);
    }

    // Smooth roof fade-out when inside any house
    for (const h of this.worldHandles.houses) {
      const inside =
        this.player.x >= h.minX &&
        this.player.x <= h.maxX &&
        this.player.z >= h.minZ &&
        this.player.z <= h.maxZ;
      const targetOp = inside ? 0.14 : 1.0;
      h.currentOpacity += (targetOp - h.currentOpacity) * Math.min(1, dt * 8);
      for (const m of h.roofMats) m.opacity = h.currentOpacity;
    }

    // Player walking leg swing animation
    const walkSwing = moving ? Math.sin(performance.now() * (sprinting ? 0.018 : 0.012)) * 0.48 : 0;
    this.localRig.legL.rotation.x = walkSwing;
    this.localRig.legR.rotation.x = -walkSwing;

    // Radio beacon pulse
    const pulse = 0.5 + Math.sin(performance.now() * 0.006) * 0.5;
    this.worldHandles.radioBeacon.scale.setScalar(0.85 + pulse * 0.45);

    // Update zombies (Host or Solo runs AI)
    if (this.network.mode !== 'client') {
      this.updateZombies(dt, isNight);
    }

    // Camera smooth oblique follow (2.5D feel)
    const camTarget = new THREE.Vector3(this.player.x - 1.5, 21, this.player.z + 18);
    this.camera.position.lerp(camTarget, Math.min(1, dt * 6));
    this.camera.lookAt(this.player.x, 0.5, this.player.z - 0.5);

    // Networking sync
    this.netSyncAccum += dt;
    if (this.netSyncAccum >= 0.08 && this.network.mode !== 'solo') {
      this.netSyncAccum = 0;
      this.network.send({ type: 'player_update', player: this.toSnapshot(this.player) });
      if (this.network.mode === 'host') {
        this.network.send({
          type: 'world_sync',
          world: this.worldState,
          zombies: this.zombies.map((z) => ({
            id: z.id,
            x: z.x,
            z: z.z,
            angle: z.angle,
            hp: z.hp,
            isRunner: z.isRunner,
            stunTimer: z.stunTimer,
          })),
        });
      }
    }

    // Auto-save every 30s
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 30) {
      this.autoSaveAccum = 0;
      if (this.network.mode !== 'client') {
        saveGame(this.getSaveSnapshot()).catch(() => {});
      }
    }

    // Throttled HUD updates
    this.hudAccum += dt;
    if (this.hudAccum >= 0.12) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private updateZombies(dt: number, isNight: boolean): void {
    const attractRange = this.player.flashlightOn ? this.config.flashlightAttractRange : 8.5;

    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      if (z.attackCooldown > 0) z.attackCooldown -= dt;
      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (z.alertTimer > 0) z.alertTimer -= dt;

      const rig = this.zombieRigs.get(z.id);
      if (rig) {
        rig.stunHalo.visible = z.stunTimer > 0;
        (rig.body.material as THREE.MeshStandardMaterial).emissive.set(z.hitFlash > 0 ? 0xff4444 : 0x000000);
      }

      if (z.stunTimer > 0) {
        z.stunTimer -= dt;
        continue;
      }

      const dx = this.player.x - z.x;
      const dz = this.player.z - z.z;
      const dist = Math.hypot(dx, dz);

      if (!this.player.downed && (dist < attractRange || z.alertTimer > 0)) {
        const baseSpeed = z.isRunner ? (isNight ? 5.2 : 2.9) : isNight ? 2.85 : 1.75;
        const nx = z.x + (dx / (dist || 1)) * baseSpeed * dt;
        const nz = z.z + (dz / (dist || 1)) * baseSpeed * dt;
        z.angle = Math.atan2(dx, dz);

        if (dist > 1.15) {
          if (!this.collides(nx, z.z, 0.42)) z.x = nx;
          if (!this.collides(z.x, nz, 0.42)) z.z = nz;
        } else if (z.attackCooldown <= 0) {
          z.attackCooldown = 1.25;
          this.player.hp = Math.max(0, this.player.hp - (z.isRunner ? 14 : 10));
          this.audio.playHit();
          if (!this.player.infected && Math.random() < this.config.infectionChanceOnBite) {
            this.player.infected = true;
            this.player.infectionProgress = 5;
            this.showToast('警告！你被咬傷，可能感染了病毒！請尋找抗生素或血清！', 5.2);
          }
        }

        if (rig) {
          rig.walkPhase += dt * (z.isRunner ? 11 : 6);
          const s = Math.sin(rig.walkPhase) * 0.45;
          rig.legL.rotation.x = s;
          rig.legR.rotation.x = -s;
          rig.armL.rotation.x = Math.sin(rig.walkPhase) * 0.14;
          rig.armR.rotation.x = -Math.sin(rig.walkPhase) * 0.14;
        }
      }

      if (rig) {
        rig.root.position.set(z.x, 0, z.z);
        rig.root.rotation.y = z.angle;
      }
    }
  }

  private collides(x: number, z: number, r: number): boolean {
    for (const c of this.worldHandles.colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    for (const s of this.structures) {
      const def = STRUCTURE_DEFS[s.type];
      const half = Math.max(def.width, def.depth) * 0.32;
      if (Math.hypot(x - s.x, z - s.z) < half + r) return true;
    }
    return false;
  }

  public reviveSelfDebug(): void {
    this.player.downed = false;
    this.player.hp = 100;
    this.player.hunger = 100;
    this.player.thirst = 100;
    this.player.battery = 100;
    this.player.tempReviveTimer = 0;
    this.showToast('已恢復角色狀態（測試用）');
  }

  public getMapData(): MapSnapshot {
    const t = this.worldState.timeOfDay;
    const isNight = t >= 0.5;
    const senseRange = isNight ? 18 : 30;
    return {
      player: { x: this.player.x, z: this.player.z, angle: this.player.angle },
      remotePlayers: Array.from(this.remotePlayers.values()).map((rp) => ({
        x: rp.x,
        z: rp.z,
        angle: rp.angle,
        name: rp.name,
        downed: rp.downed,
      })),
      houses: this.worldHandles.houses.map((h) => ({
        name: h.name,
        minX: h.minX,
        maxX: h.maxX,
        minZ: h.minZ,
        maxZ: h.maxZ,
      })),
      buildZone: {
        cx: this.worldHandles.buildZone.cx,
        cz: this.worldHandles.buildZone.cz,
        radius: this.worldHandles.buildZone.radius,
      },
      radioPos: { x: this.worldHandles.radioPos.x, z: this.worldHandles.radioPos.z },
      broadcastHeard: this.worldState.broadcastHeard,
      structures: this.structures.map((s) => ({ x: s.x, z: s.z, type: s.type })),
      loot: this.lootItems.filter((l) => !l.picked).map((l) => ({ x: l.x, z: l.z })),
      zombies: this.zombies
        .filter((z) => z.hp > 0 && Math.hypot(z.x - this.player.x, z.z - this.player.z) <= senseRange)
        .map((z) => ({ x: z.x, z: z.z, isRunner: z.isRunner })),
    };
  }

  public async leaveGame(autoSave = true): Promise<void> {
    if (autoSave && this.network.mode !== 'client') {
      await saveGame(this.getSaveSnapshot()).catch(() => {});
    }
    this.network.disconnect();
    this.network.mode = 'solo';
    this.network.roomCode = '';
    this.netStatus = '已離開遊戲';

    for (const rig of this.remoteRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.remoteRigs.clear();
    this.remotePlayers.clear();

    this.keys.clear();
    this.buildMode = false;
    this.buildGhost.visible = false;
    (this.worldHandles.buildZone.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    this.paused = true;
    this.emitHud();
  }

  private emitHud(): void {
    const insideHouse =
      this.worldHandles.houses.find(
        (h) =>
          this.player.x >= h.minX &&
          this.player.x <= h.maxX &&
          this.player.z >= h.minZ &&
          this.player.z <= h.maxZ
      )?.name ?? null;

    const insideBuildZone =
      Math.hypot(this.player.x - this.worldHandles.buildZone.cx, this.player.z - this.worldHandles.buildZone.cz) <=
      this.worldHandles.buildZone.radius;

    this.onHudUpdate({
      player: { ...this.player },
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      maxSlots: this.getMaxSlots(),
      world: { ...this.worldState },
      config: { ...this.config },
      netStatus: this.netStatus,
      connectedCount: this.network.getConnectedCount(),
      roomCode: this.network.roomCode,
      buildMode: this.buildMode,
      selectedStructure: this.selectedStructure,
      insideBuildZone,
      interactPrompt: this.getInteractPrompt(),
      toast: this.toastMsg,
      activeHouse: insideHouse,
      zombieCount: this.zombies.filter((z) => z.hp > 0).length,
      isNightOrDawn: this.worldState.timeOfDay >= 0.5 || this.worldState.timeOfDay < 0.1,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.network.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }
}
