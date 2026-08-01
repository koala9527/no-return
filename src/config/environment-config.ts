export const SHRINE_PROP_ASSETS = {
  shrine_stone: '/art/props/huanlan-shrine/shrine-stone/prop.png',
  lamp: '/art/props/huanlan-shrine/lamp/prop.png',
  crate: '/art/props/huanlan-shrine/crate/prop.png',
  moss_rock: '/art/props/huanlan-shrine/moss-rock/prop.png',
  sign: '/art/props/huanlan-shrine/sign/prop.png',
  flower: '/art/props/huanlan-shrine/flower/prop.png',
  stump: '/art/props/huanlan-shrine/stump/prop.png',
  log: '/art/props/huanlan-shrine/log/prop.png',
  reed: '/art/props/huanlan-shrine/reed/prop.png',
} as const;

export type ShrinePropId = keyof typeof SHRINE_PROP_ASSETS;

export interface EnvironmentPropPlacement {
  id: ShrinePropId;
  x: number;
  y: number;
  scale: number;
  layer: 'foreground' | 'background';
  flipX?: boolean;
}

/** 道具只压场地边缘，中央交战阅读区保留留白。 */
export const ENVIRONMENT_PROP_PLACEMENTS: readonly EnvironmentPropPlacement[] = [
  { id: 'shrine_stone', x: 240, y: 330, scale: 0.42, layer: 'background' },
  { id: 'lamp', x: 520, y: 310, scale: 0.36, layer: 'background' },
  { id: 'reed', x: 840, y: 270, scale: 0.32, layer: 'background', flipX: true },
  { id: 'moss_rock', x: 1160, y: 1250, scale: 0.4, layer: 'foreground' },
  { id: 'flower', x: 1540, y: 1220, scale: 0.3, layer: 'foreground' },
  { id: 'sign', x: 1820, y: 335, scale: 0.38, layer: 'background' },
  { id: 'crate', x: 2150, y: 1225, scale: 0.36, layer: 'foreground' },
  { id: 'lamp', x: 2460, y: 300, scale: 0.37, layer: 'background' },
  { id: 'log', x: 2790, y: 1240, scale: 0.4, layer: 'foreground', flipX: true },
  { id: 'reed', x: 3090, y: 275, scale: 0.31, layer: 'background' },
  { id: 'stump', x: 3440, y: 1245, scale: 0.38, layer: 'foreground' },
  { id: 'moss_rock', x: 3720, y: 320, scale: 0.36, layer: 'background' },
  { id: 'lamp', x: 4070, y: 310, scale: 0.39, layer: 'background' },
  { id: 'crate', x: 4400, y: 1240, scale: 0.34, layer: 'foreground' },
  { id: 'flower', x: 4680, y: 285, scale: 0.28, layer: 'background', flipX: true },
  { id: 'shrine_stone', x: 5010, y: 330, scale: 0.43, layer: 'background' },
  { id: 'reed', x: 5320, y: 1235, scale: 0.32, layer: 'foreground' },
  { id: 'lamp', x: 5650, y: 305, scale: 0.4, layer: 'background' },
  { id: 'sign', x: 5790, y: 1220, scale: 0.36, layer: 'foreground', flipX: true },
] as const;
