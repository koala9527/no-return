import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getCommonAssetUrl } from '@/data/common';
import manifest from '../../../public/art/runtime/manifest.json';

const root = resolve(__dirname, '../../..');

test('shipped copies of runtime backgrounds and music match the recorded bytes', () => {
  for (const asset of manifest) {
    const bytes = readFileSync(resolve(root, `public${asset.local}`));
    expect(bytes.byteLength).toBe(asset.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
  }
});

test('all common assets used by the playable route resolve to actual local files', () => {
  const names = ['hud_start_screen', 'hud_chapter_select', 'music_battle_ink',
    ...['long_saber', 'short_knife', 'dual_blades', 'spear', 'heavy_saber'].map((id) => `prop_${id}`)];
  for (const name of names) {
    const url = getCommonAssetUrl(name);
    expect(url).toMatch(/^\/art\//);
    expect(existsSync(resolve(root, `public${url}`))).toBe(true);
  }
});
