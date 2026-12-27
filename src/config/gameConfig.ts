export interface GameConfig {
  /** Reality minutes for a full daytime period */
  dayDurationMinutes: number;
  /** Reality minutes for a full nighttime period */
  nightDurationMinutes: number;
  /** Day index when the power plant explodes */
  powerPlantExplosionDay: number;
  /** Days after explosion before electricity cuts out */
  blackoutDelayDays: number;
  /** Days after blackout before water cuts out */
  waterCutDelayDays: number;
  /** Whether friendly fire between teammates is enabled */
  friendlyFire: boolean;
  /** Default inventory slot count */
  baseInventorySlots: number;
  /** Expanded inventory slot count when equipping a large backpack */
  largeBackpackSlots: number;
  /** Probability [0..1] of virus infection on zombie bite */
  infectionChanceOnBite: number;
  /** Seconds a teammate stays up when revived without bandage/medkit */
  tempReviveDurationSec: number;
  /** Range where steady flashlight attracts zombies */
  flashlightAttractRange: number;
  /** Range of the instant flash strobe stun */
  flashStrobeRange: number;
  /** Cone half-angle (radians) of the instant flash strobe */
  flashStrobeHalfAngle: number;
  /** Seconds zombies are stunned/feared by instant flash */
  flashStunDurationSec: number;
  /** Cooldown between instant flashes */
  flashCooldownSec: number;
  /** Battery drained per instant flash */
  flashBatteryCost: number;
  /** Continuous battery drain per second while flashlight is on */
  flashlightDrainPerSec: number;
  /** Chunk size for open-map streaming architecture */
  chunkSize: number;
  /** Active chunk radius around camera/player */
  activeChunkRadius: number;
  /** Max players in P2P room */
  maxPlayers: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  dayDurationMinutes: 30,
  nightDurationMinutes: 30,
  powerPlantExplosionDay: 15,
  blackoutDelayDays: 1,
  waterCutDelayDays: 3,
  friendlyFire: false,
  baseInventorySlots: 8,
  largeBackpackSlots: 14,
  infectionChanceOnBite: 0.28,
  tempReviveDurationSec: 25,
  flashlightAttractRange: 20,
  flashStrobeRange: 13,
  flashStrobeHalfAngle: 0.52,
  flashStunDurationSec: 3.4,
  flashCooldownSec: 2.2,
  flashBatteryCost: 8,
  flashlightDrainPerSec: 0.45,
  chunkSize: 28,
  activeChunkRadius: 2,
  maxPlayers: 4,
};

export type ItemId =
  | 'stick'
  | 'plank'
  | 'knife'
  | 'spear'
  | 'fire_axe'
  | 'pistol'
  | 'shotgun'
  | 'ammo'
  | 'bandage'
  | 'medkit'
  | 'food'
  | 'water'
  | 'battery'
  | 'antibiotic'
  | 'serum'
  | 'sandbag_mat'
  | 'wood_mat'
  | 'backpack';

export interface ItemDef {
  id: ItemId;
  name: string;
  category: 'weapon' | 'medical' | 'supply' | 'material' | 'gear' | 'ammo';
  color: string;
  stackable: boolean;
  maxStack: number;
  damage?: number;
  reach?: number;
  cooldown?: number;
  ranged?: boolean;
  pellets?: number;
  spread?: number;
  noiseRange?: number;
  description: string;
}

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  stick: {
    id: 'stick',
    name: '木棍',
    category: 'weapon',
    color: '#9c7144',
    stackable: false,
    maxStack: 1,
    damage: 14,
    reach: 2.2,
    cooldown: 0.48,
    description: '簡易防身武器，可與刀子合成長矛。',
  },
  plank: {
    id: 'plank',
    name: '木板',
    category: 'weapon',
    color: '#b78b57',
    stackable: false,
    maxStack: 1,
    damage: 18,
    reach: 2.1,
    cooldown: 0.56,
    description: '厚實的木板，傷害較高但揮動稍慢。',
  },
  knife: {
    id: 'knife',
    name: '刀子',
    category: 'weapon',
    color: '#cfd8dc',
    stackable: false,
    maxStack: 1,
    damage: 24,
    reach: 1.7,
    cooldown: 0.34,
    description: '快速近戰武器，可與木棍合成長矛。',
  },
  spear: {
    id: 'spear',
    name: '長矛',
    category: 'weapon',
    color: '#d9a45b',
    stackable: false,
    maxStack: 1,
    damage: 34,
    reach: 3.3,
    cooldown: 0.52,
    description: '木棍與刀子結合，具備安全攻擊距離。',
  },
  fire_axe: {
    id: 'fire_axe',
    name: '消防斧',
    category: 'weapon',
    color: '#e53935',
    stackable: false,
    maxStack: 1,
    damage: 44,
    reach: 2.55,
    cooldown: 0.62,
    description: '鎮消防局裝備，高傷害重型近戰武器。',
  },
  pistol: {
    id: 'pistol',
    name: '警用手槍',
    category: 'weapon',
    color: '#90a4ae',
    stackable: false,
    maxStack: 1,
    damage: 32,
    reach: 22,
    cooldown: 0.36,
    ranged: true,
    pellets: 1,
    spread: 0.04,
    noiseRange: 30,
    description: '遠程單發射擊，需消耗彈藥，槍聲會吸引周圍感染者。',
  },
  shotgun: {
    id: 'shotgun',
    name: '鎮暴散彈槍',
    category: 'weapon',
    color: '#78909c',
    stackable: false,
    maxStack: 1,
    damage: 18,
    reach: 13,
    cooldown: 0.78,
    ranged: true,
    pellets: 5,
    spread: 0.28,
    noiseRange: 40,
    description: '近距離扇形爆發威力極強，但噪音非常大。',
  },
  ammo: {
    id: 'ammo',
    name: '彈藥',
    category: 'ammo',
    color: '#ffca28',
    stackable: true,
    maxStack: 40,
    description: '供手槍與散彈槍使用的子彈。',
  },
  bandage: {
    id: 'bandage',
    name: '繃帶',
    category: 'medical',
    color: '#eceff1',
    stackable: true,
    maxStack: 5,
    description: '回復少量生命，或穩定救起倒地隊友。',
  },
  medkit: {
    id: 'medkit',
    name: '醫藥包',
    category: 'medical',
    color: '#ef5350',
    stackable: true,
    maxStack: 3,
    description: '大幅回復生命，並可穩定救起倒地隊友。',
  },
  food: {
    id: 'food',
    name: '罐頭食物',
    category: 'supply',
    color: '#ffb74d',
    stackable: true,
    maxStack: 5,
    description: '補充飢餓值 +38。',
  },
  water: {
    id: 'water',
    name: '瓶裝水',
    category: 'supply',
    color: '#4fc3f7',
    stackable: true,
    maxStack: 5,
    description: '補充口渴值 +42。',
  },
  battery: {
    id: 'battery',
    name: '電池',
    category: 'supply',
    color: '#ffee58',
    stackable: true,
    maxStack: 5,
    description: '補充手電筒電量 +55。',
  },
  antibiotic: {
    id: 'antibiotic',
    name: '抗生素',
    category: 'medical',
    color: '#81c784',
    stackable: true,
    maxStack: 3,
    description: '壓制病毒感染症狀、延緩惡化。',
  },
  serum: {
    id: 'serum',
    name: '抗毒血清',
    category: 'medical',
    color: '#ab47bc',
    stackable: true,
    maxStack: 2,
    description: '稀有物資，徹底治療病毒感染。',
  },
  wood_mat: {
    id: 'wood_mat',
    name: '建材木料',
    category: 'material',
    color: '#8d6e63',
    stackable: true,
    maxStack: 10,
    description: '用於安全基地內建造木牆與封窗。',
  },
  sandbag_mat: {
    id: 'sandbag_mat',
    name: '沙包材料',
    category: 'material',
    color: '#bcaaa4',
    stackable: true,
    maxStack: 10,
    description: '用於安全基地內堆疊沙包防禦工事。',
  },
  backpack: {
    id: 'backpack',
    name: '大背包',
    category: 'gear',
    color: '#6d8c54',
    stackable: false,
    maxStack: 1,
    description: '裝備後擴充背包格子上限。',
  },
};

export interface RecipeDef {
  id: string;
  name: string;
  inputs: { itemId: ItemId; count: number }[];
  output: { itemId: ItemId; count: number };
}

export const RECIPES: RecipeDef[] = [
  {
    id: 'craft_spear',
    name: '長矛',
    inputs: [
      { itemId: 'stick', count: 1 },
      { itemId: 'knife', count: 1 },
    ],
    output: { itemId: 'spear', count: 1 },
  },
  {
    id: 'craft_wood_mat',
    name: '建材木料',
    inputs: [{ itemId: 'plank', count: 1 }],
    output: { itemId: 'wood_mat', count: 2 },
  },
];

export type StructureType = 'wood_wall' | 'sandbag' | 'barricade';

export interface StructureDef {
  type: StructureType;
  name: string;
  costItem: ItemId;
  costCount: number;
  hp: number;
  width: number;
  height: number;
  depth: number;
  color: string;
}

export const STRUCTURE_DEFS: Record<StructureType, StructureDef> = {
  wood_wall: {
    type: 'wood_wall',
    name: '木牆',
    costItem: 'wood_mat',
    costCount: 2,
    hp: 160,
    width: 3.0,
    height: 1.9,
    depth: 0.42,
    color: '#8d643d',
  },
  sandbag: {
    type: 'sandbag',
    name: '沙包堆疊',
    costItem: 'sandbag_mat',
    costCount: 2,
    hp: 220,
    width: 2.6,
    height: 0.95,
    depth: 0.9,
    color: '#b8aa8f',
  },
  barricade: {
    type: 'barricade',
    name: '木板拒馬',
    costItem: 'wood_mat',
    costCount: 1,
    hp: 110,
    width: 2.2,
    height: 1.15,
    depth: 0.45,
    color: '#a37b4f',
  },
};
