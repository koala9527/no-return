import charBossTraitorArmed from "./char_boss_traitor_armed.json";
import charEliteArmed from "./char_elite_armed.json";
import charGruntArmed from "./char_grunt_armed.json";
import charWuguiArmed from "./char_wugui_armed.json";
import mapHuanlanShrineInk from "./map_huanlan_shrine_ink.json";
import mapTianyueGate from "./map_tianyue_gate.json";
import { commonAssets } from "./common";
import { allPropFiles } from "./props";

export { charBossTraitorArmed, charEliteArmed, charGruntArmed, charWuguiArmed, mapHuanlanShrineInk, mapTianyueGate, commonAssets, allPropFiles };
export { getCommonAssetUrl, type CommonAssetEntry } from "./common";
export {
  getPropData,
  getPropGroupUrl,
  getPropItemUrl,
  type PropData,
  type PropItem,
} from "./props";
 
 export {
  toMapData,
  toArchetype,
  toPlayerSprite,
  type GeneratedMap,
  type GeneratedCharacter,
  type GeneratedSpriteSheet,
  type ToMapDataOptions,
} from "./adapters";

export const allDataFiles = [charBossTraitorArmed, charEliteArmed, charGruntArmed, charWuguiArmed, mapHuanlanShrineInk, mapTianyueGate, commonAssets, ...allPropFiles];
