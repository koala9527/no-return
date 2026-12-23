import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';

const ROOT = resolve(process.cwd());
const MAPS_ROOT = join(ROOT, 'public/art/maps');

describe('M03/M04 production water-ink tile & occlusion assets for all 10 chapters', () => {
  test('every chapter has a valid production 4x4 manifest and non-empty occlusion-groups covering roof/canopy/wall-edge', () => {
    for (const meta of CAMPAIGN_CHAPTER_CATALOG) {
      const dir = join(MAPS_ROOT, meta.id);
      const manifestPath = join(dir, 'manifest.json');
      const groupsPath = join(dir, 'occlusion-groups.json');
      expect(existsSync(manifestPath)).toBe(true);
      expect(existsSync(groupsPath)).toBe(true);

      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      expect(manifest.chapterId).toBe(meta.id);
      expect(manifest.rows).toBe(4);
      expect(manifest.columns).toBe(4);
      expect(manifest.tiles).toHaveLength(16);
      expect(manifest.metadata.purpose).toBe('production');
      expect(manifest.metadata.notFinal).toBe(false);
      expect(manifest.metadata.userApproval).toBe('approved');
      expect(manifest.metadata.maskMethod).toBe('pixel-authored');

      for (const tile of manifest.tiles) {
        expect(existsSync(join(dir, tile.colour.file))).toBe(true);
        expect(existsSync(join(dir, tile.mask.file))).toBe(true);
      }

      const groupsDoc = JSON.parse(readFileSync(groupsPath, 'utf8'));
      expect(groupsDoc.ownership.kind).toBe('mask-intersect-polygons');
      const types = new Set(groupsDoc.groups.map((g: { type: string }) => g.type));
      expect(types.has('roof')).toBe(true);
      expect(types.has('canopy')).toBe(true);
      expect(types.has('wall-edge')).toBe(true);
      for (const g of groupsDoc.groups) {
        expect(g.depthAnchorY).toBeGreaterThanOrEqual(0);
        expect(g.depthAnchorY).toBeLessThanOrEqual(manifest.worldBounds.height);
        expect(g.pixelDepthAnchorY).toBeGreaterThanOrEqual(0);
        expect(g.pixelDepthAnchorY).toBeLessThanOrEqual(manifest.height);
      }
    }
  });
});
