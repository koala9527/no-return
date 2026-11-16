import rawCommon from './common.json';

/** 单个通用素材条目（由 capybara-mcp 生成并写入 common.json）。 */
export interface CommonAssetEntry {
  name: string;
  url: string;
  description?: string;
}

/** 实际运行资源随构建分发；原生成清单保留作来源记录，不参与联网加载。 */
const local: Record<string, string> = {
  hud_start_screen: '/art/runtime/title.png',
  hud_chapter_select: '/art/runtime/chapters.png',
  music_battle_ink: '/art/runtime/battle.mp3',
  ...Object.fromEntries(['long_saber', 'short_knife', 'dual_blades', 'spear', 'heavy_saber']
    .map((id) => [`prop_${id}`, `/art/weapon-${id}.png`])),
};

/** 通用素材目录；运行中的标题、选章、音乐和武器全部使用本地副本。 */
export const commonAssets: CommonAssetEntry[] = (rawCommon as CommonAssetEntry[])
  .map((asset) => ({ ...asset, url: local[asset.name] ?? asset.url }));

const _byName = new Map<string, string>(commonAssets.map((a) => [a.name, a.url]));

/**
 * 按名称查找素材地址，优先使用本地运行资源。
 */
export function getCommonAssetUrl(name: string): string | undefined {
  return _byName.get(name);
}
