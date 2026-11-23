import {
  compareOcclusionDepth, extractTileOcclusion,
  type OcclusionColourTile, type OcclusionGroup, type OcclusionMap,
  type OcclusionMaskTile,
} from '@/gameplay/level/campaign-occlusion';

const map: OcclusionMap = { width: 16, height: 12, worldBounds: { x: -4, y: 100, width: 40, height: 48 } };

const group = (id: string, left: number, top: number, right: number, bottom: number, depthAnchorY: number): OcclusionGroup => ({
  id, polygon: [[left, top], [right, top], [right, bottom], [left, bottom]], depthAnchorY,
});

function tile(row: number, col: number, white: number[], channels: 3 | 4 = 4): [OcclusionColourTile, OcclusionMaskTile] {
  const bounds = { row, col, width: 4, height: 3 };
  const colour = Uint8Array.from({ length: 12 * channels }, (_, i) => i + 1);
  const mask = Uint8ClampedArray.from({ length: 12 }, (_, i) => (white.includes(i) ? 255 : 0));
  return [{ ...bounds, pixels: colour, channels }, { ...bounds, pixels: mask }];
}

describe('extractTileOcclusion', () => {
  it('copies the selected source RGBA exactly, with a tight crop and transparent holes; leaves both inputs untouched', () => {
    const [colour, mask] = tile(2, 1, [5, 10]);
    const rgbaBefore = colour.pixels.slice(), maskBefore = mask.pixels.slice();
    const fragments = extractTileOcclusion(map, colour, mask, [group('roof', 4, 6, 8, 9, 8.5)]);
    expect(fragments).toEqual([{
      groupId: 'roof', row: 2, col: 1,
      pixelBounds: { x: 5, y: 7, width: 2, height: 2 },
      worldBounds: { x: 8.5, y: 128, width: 5, height: 8 },
      depthAnchorY: 134, whitePixels: 2,
      rgba: Uint8Array.of(21, 22, 23, 24, 0, 0, 0, 0, 0, 0, 0, 0, 41, 42, 43, 44),
    }]);
    fragments[0].rgba[0] = 0;
    expect(colour.pixels).toEqual(rgbaBefore);
    expect(mask.pixels).toEqual(maskBefore);
  });

  it('adds opaque alpha to selected RGB pixels and omits groups with no white pixels in the tile', () => {
    const [colour, mask] = tile(0, 0, [0], 3);
    const fragments = extractTileOcclusion(map, colour, mask, [group('other', 2, 0, 4, 3, 2), group('tree', 0, 0, 2, 3, 1)]);
    expect(fragments).toHaveLength(1);
    expect(fragments[0]).toMatchObject({ groupId: 'tree', rgba: Uint8Array.of(1, 2, 3, 255) });
  });

  it('does not allocate foreground fragments on an all-black tile, even where a polygon covers it', () => {
    expect(extractTileOcclusion(map, ...tile(0, 0, []), [group('wall', 0, 0, 4, 3, 3)])).toEqual([]);
  });

  it('keeps a group’s two adjacent tile fragments contiguous, including noninteger world scales', () => {
    const fractionalMap = { ...map, worldBounds: { x: 0.15, y: 0.35, width: 10.7, height: 10.3 } };
    const across = [group('wall', 2, 1, 6, 2, 2)];
    const [left] = extractTileOcclusion(fractionalMap, ...tile(0, 0, [6, 7]), across);
    const [right] = extractTileOcclusion(fractionalMap, ...tile(0, 1, [4, 5]), across);
    expect(left.pixelBounds).toEqual({ x: 2, y: 1, width: 2, height: 1 });
    expect(right.pixelBounds).toEqual({ x: 4, y: 1, width: 2, height: 1 });
    expect(left.worldBounds.x + left.worldBounds.width).toBe(right.worldBounds.x);
    expect(left.worldBounds.y).toBe(right.worldBounds.y);
    expect(left.groupId).toBe(right.groupId);
    expect(left.depthAnchorY).toBe(right.depthAnchorY);
    expect(left.rgba).toEqual(Uint8Array.of(25, 26, 27, 28, 29, 30, 31, 32));
    expect(right.rgba).toEqual(Uint8Array.of(17, 18, 19, 20, 21, 22, 23, 24));
  });

  it('does not copy another group’s white pixel within a fragment crop', () => {
    const [a, b] = extractTileOcclusion(map, ...tile(0, 0, [0, 1, 2, 4]), [
      { id: 'bend', polygon: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]], depthAnchorY: 2 },
      group('separate', 1, 1, 3, 2, 2.5),
    ]);
    // Replace the polygon's vacant interior by the second group in a second run with a white pixel there.
    expect(a.whitePixels).toBe(4);
    expect(b).toBeUndefined();
    const [bend, separate] = extractTileOcclusion(map, ...tile(0, 0, [0, 1, 2, 4, 5]), [
      { id: 'bend', polygon: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]], depthAnchorY: 2 },
      group('separate', 1, 1, 3, 2, 2.5),
    ]);
    expect(bend.rgba.slice(16, 20)).toEqual(new Uint8Array(4));
    expect(separate.rgba).toEqual(Uint8Array.of(21, 22, 23, 24));
  });

  it('matches the mask generator’s half-open pixel centre rule on a diagonal edge', () => {
    const triangle = { id: 'roof', polygon: [[0, 0], [2, 0], [0, 2]], depthAnchorY: 2 } as const;
    expect(extractTileOcclusion(map, ...tile(0, 0, [0]), [triangle])[0].whitePixels).toBe(1);
    expect(() => extractTileOcclusion(map, ...tile(0, 0, [1]), [triangle])).toThrow(/unassigned white pixel \(1, 0\)/i);
  });

  it('rejects an equal-size colour and mask at different rows and rejects a transposed mask with equal byte count', () => {
    const [colour, mask] = tile(2, 1, []);
    expect(() => extractTileOcclusion(map, colour, { ...mask, row: 1 }, [])).toThrow(/same tile/i);
    expect(() => extractTileOcclusion(map, colour, { ...mask, width: 3, height: 4 }, [])).toThrow(/mask dimensions/i);
  });

  it('rejects nonbinary values and truncated raw colour or mask buffers', () => {
    const [colour, mask] = tile(1, 2, []);
    expect(() => extractTileOcclusion(map, { ...colour, pixels: colour.pixels.subarray(1) }, mask, [])).toThrow(/colour byte length/i);
    expect(() => extractTileOcclusion(map, colour, { ...mask, pixels: mask.pixels.subarray(1) }, [])).toThrow(/mask byte length/i);
    mask.pixels[4] = 128;
    expect(() => extractTileOcclusion(map, colour, mask, [])).toThrow(/binary.*\(8, 4\).*128/i);
  });

  it('rejects white pixels with no owner, including outside any polygon', () => {
    expect(() => extractTileOcclusion(map, ...tile(1, 2, [5]), [group('roof', 1, 1, 2, 2, 2)])).toThrow(/unassigned white pixel \(9, 4\)/i);
  });

  it('rejects a white pixel claimed by two groups regardless of group order', () => {
    const args = tile(0, 0, [5]);
    const groups = [group('roof', 0, 0, 3, 2, 2), group('wall', 1, 0, 4, 3, 3)];
    expect(() => extractTileOcclusion(map, ...args, groups)).toThrow(/multiple groups.*\(1, 1\)/i);
    expect(() => extractTileOcclusion(map, ...args, groups.reverse())).toThrow(/multiple groups.*\(1, 1\)/i);
  });

  it('rejects duplicate IDs, invalid or out-of-bounds polygons, and invalid depth anchors', () => {
    const args = tile(0, 0, []);
    const valid = group('wall', 0, 0, 4, 3, 3);
    expect(() => extractTileOcclusion(map, ...args, [valid, valid])).toThrow(/duplicate group ID/i);
    expect(() => extractTileOcclusion(map, ...args, [{ ...valid, polygon: [[1, 1], [2, 1], [3, 1]] }])).toThrow(/degenerate polygon/i);
    expect(() => extractTileOcclusion(map, ...args, [group('wall', -1, 0, 4, 3, 3)])).toThrow(/polygon vertex.*outside/i);
    expect(() => extractTileOcclusion(map, ...args, [{ ...valid, depthAnchorY: Number.NaN }])).toThrow(/depth anchor/i);
    expect(() => extractTileOcclusion(map, ...args, [{ ...valid, depthAnchorY: 12.1 }])).toThrow(/depth anchor/i);
  });

  it('enforces a positive 4×4 geometry, tile indices and world bounds', () => {
    expect(() => extractTileOcclusion({ ...map, width: 15 }, ...tile(0, 0, []), [])).toThrow(/divisible by 4/i);
    expect(() => extractTileOcclusion(map, ...tile(4, 0, []), [])).toThrow(/row and col/i);
    expect(() => extractTileOcclusion({ ...map, worldBounds: { ...map.worldBounds, width: 0 } }, ...tile(0, 0, []), [])).toThrow(/world bounds/i);
  });
});

describe('compareOcclusionDepth', () => {
  it('draws in ascending world Y including fractional values, drawing the actor after the foreground at exact ties', () => {
    const objects = [
      { id: 'ahead', kind: 'actor', worldY: 120.01 },
      { id: 'wall', kind: 'foreground', worldY: 120.01 },
      { id: 'behind', kind: 'actor', worldY: 120 },
      { id: 'tree', kind: 'foreground', worldY: 120.001 },
      { id: 'other-actor', kind: 'actor', worldY: 120.006 },
    ] as const;
    expect([...objects].sort(compareOcclusionDepth).map(({ id }) => id)).toEqual(['behind', 'tree', 'other-actor', 'wall', 'ahead']);
  });

  it('returns zero for equal kinds at identical anchors, including fragments of the same group', () => {
    expect(compareOcclusionDepth({ kind: 'foreground', worldY: 2 }, { kind: 'foreground', worldY: 2 })).toBe(0);
    expect(compareOcclusionDepth({ kind: 'actor', worldY: 2 }, { kind: 'actor', worldY: 2 })).toBe(0);
  });

  it('rejects non-finite world depths before they can corrupt display ordering', () => {
    expect(() => compareOcclusionDepth({ kind: 'actor', worldY: Number.NaN }, { kind: 'foreground', worldY: 1 }))
      .toThrow(/finite world y/i);
    expect(() => compareOcclusionDepth({ kind: 'foreground', worldY: 1 }, { kind: 'actor', worldY: Number.POSITIVE_INFINITY }))
      .toThrow(/finite world y/i);
  });
});
