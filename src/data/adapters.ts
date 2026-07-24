/**
 * 生成素材适配器 — 将 capybara-mcp 输出的 JSON 结构转换为游戏引擎可用格式。
 * 目前为存根占位，随地图/角色系统深度集成时扩展。
 */

export interface GeneratedMap {
  name: string;
  url: string;
  masks?: unknown[];
}

export interface GeneratedSpriteSheet {
  name: string;
  url: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
}

export interface GeneratedCharacter {
  name?: string;
  url?: string;
  spriteSheets?: GeneratedSpriteSheet[];
}

export interface ToMapDataOptions {
  /** 逻辑像素与世界像素之间的缩放比（默认 1）。 */
  scale?: number;
}

/** 透传地图 JSON；后续可在此注入碰撞数据合并逻辑。 */
export function toMapData(map: GeneratedMap, _opts?: ToMapDataOptions): GeneratedMap {
  return map;
}

/** 透传角色 JSON；后续可在此注入动画帧分割逻辑。 */
export function toArchetype(char: GeneratedCharacter): GeneratedCharacter {
  return char;
}

/** 取角色的首个精灵表（通常为行走循环）。 */
export function toPlayerSprite(char: GeneratedCharacter): GeneratedSpriteSheet | undefined {
  return char.spriteSheets?.[0];
}
