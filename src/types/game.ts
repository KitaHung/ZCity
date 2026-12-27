import { GameConfig, ItemId, StructureType } from '../config/gameConfig';

export interface InventorySlot {
  itemId: ItemId;
  count: number;
}

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  z: number;
  angle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  hunger: number;
  thirst: number;
  battery: number;
  flashlightOn: boolean;
  flashPulseTimer: number;
  flashCooldown: number;
  infected: boolean;
  infectionProgress: number; // 0..100
  infectionSuppressedTimer: number;
  downed: boolean;
  tempReviveTimer: number; // >0 means temporarily pulled up without medical item
  hasLargeBackpack: boolean;
  equippedWeapon: ItemId | null;
  attackAnim: number;
  color: string;
}

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  x: number;
  z: number;
  angle: number;
  hp: number;
  flashlightOn: boolean;
  flashPulseTimer: number;
  downed: boolean;
  equippedWeapon: ItemId | null;
  attackAnim: number;
  color: string;
}

export interface ZombieState {
  id: string;
  x: number;
  z: number;
  angle: number;
  hp: number;
  maxHp: number;
  isRunner: boolean;
  stunTimer: number;
  alertTimer: number;
  targetX: number;
  targetZ: number;
  attackCooldown: number;
  hitFlash: number;
}

export interface LootItemState {
  id: string;
  itemId: ItemId;
  count: number;
  x: number;
  z: number;
  picked: boolean;
}

export interface StructureState {
  id: string;
  type: StructureType;
  x: number;
  z: number;
  angle: number;
  hp: number;
  maxHp: number;
}

export interface WorldEventState {
  day: number;
  /** 0..1 within current day. 0..0.5 = day, 0.5..1 = night */
  timeOfDay: number;
  powerPlantDestroyed: boolean;
  powerOut: boolean;
  waterOut: boolean;
  broadcastHeard: boolean;
}

export interface SaveData {
  version: number;
  savedAt: number;
  config: GameConfig;
  world: WorldEventState;
  player: PlayerState;
  inventory: (InventorySlot | null)[];
  structures: StructureState[];
  lootPickedIds: string[];
}

export type NetMessage =
  | { type: 'welcome'; players: RemotePlayerSnapshot[]; world: WorldEventState; structures: StructureState[]; pickedLoot: string[] }
  | { type: 'player_update'; player: RemotePlayerSnapshot }
  | { type: 'world_sync'; world: WorldEventState; zombies: { id: string; x: number; z: number; angle: number; hp: number; isRunner: boolean; stunTimer: number }[] }
  | { type: 'loot_pick'; id: string; byId: string }
  | { type: 'structure_place'; structure: StructureState }
  | { type: 'broadcast_trigger' }
  | { type: 'revive_player'; targetId: string; stable: boolean }
  | { type: 'chat_toast'; text: string };
