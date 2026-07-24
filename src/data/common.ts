import rawCommon from './common.json';

/** 单个通用素材条目（由 capybara-mcp 生成并写入 common.json）。 */
export interface CommonAssetEntry {
  name: string;
  url: string;
  description?: string;
}

/** 所有通用 CDN 素材（角色立绘、武器、HUD 小组件、背景音乐等）。 */
export const commonAssets: CommonAssetEntry[] = rawCommon as CommonAssetEntry[];

const _byName = new Map<string, string>(commonAssets.map((a) => [a.name, a.url]));

/**
 * 按名称查找 CDN URL。
 * @example getCommonAssetUrl('char_wugui_armed') → 'https://assets.capybara.build/...'
 */
export function getCommonAssetUrl(name: string): string | undefined {
  return _byName.get(name);
}
