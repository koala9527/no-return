function containsPixel(polygon, x, y) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi)
            inside = !inside;
    }
    return inside;
}
/**
 * 逐片提取二值遮罩指向的源色。只返回需绘制的前景裁片；不会移动像素、
 * 覆写底图、从遮罩推导碰撞或改变人物。整章配对和哈希由导出清单校验。
 */
export function extractTileOcclusion(map, colour, mask, groups) {
    const grid = 4;
    if (!positiveGridSize(map.width) || !positiveGridSize(map.height)) {
        throw new Error('Map pixel dimensions must be positive integers divisible by 4');
    }
    const world = map.worldBounds;
    if (![world.x, world.y, world.width, world.height, world.x + world.width, world.y + world.height].every(Number.isFinite)
        || world.width <= 0 || world.height <= 0)
        throw new Error('Invalid world bounds');
    const { row, col } = colour, width = map.width / grid, height = map.height / grid;
    if (![row, col, mask.row, mask.col].every(n => Number.isInteger(n) && n >= 0 && n < grid)) {
        throw new Error('Tile row and col must be integers from 0 to 3');
    }
    if (row !== mask.row || col !== mask.col)
        throw new Error('Colour and mask must be from the same tile');
    if (colour.width !== width || colour.height !== height)
        throw new Error('Colour dimensions do not match the 4x4 grid');
    if (mask.width !== width || mask.height !== height)
        throw new Error('Mask dimensions do not match the 4x4 grid');
    const pixelCount = width * height;
    if ((colour.channels !== 3 && colour.channels !== 4) || !isByteArray(colour.pixels)
        || colour.pixels.length !== pixelCount * colour.channels)
        throw new Error('Invalid RGB(A) colour byte length or encoding');
    if (!isByteArray(mask.pixels) || mask.pixels.length !== pixelCount)
        throw new Error('Invalid single-channel mask byte length or encoding');
    const tileX = col * width, tileY = row * height;
    const ids = new Set();
    const candidates = groups.flatMap(group => {
        if (typeof group.id !== 'string' || !group.id.trim() || ids.has(group.id))
            throw new Error(`Missing or duplicate group ID: ${group.id}`);
        ids.add(group.id);
        const { depthAnchorY, polygon } = group;
        if (!Number.isFinite(depthAnchorY) || depthAnchorY < 0 || depthAnchorY > map.height) {
            throw new Error(`Invalid depth anchor: ${group.id}`);
        }
        if (polygon.length < 3)
            throw new Error(`Degenerate polygon: ${group.id}`);
        let left = map.width, top = map.height, right = 0, bottom = 0, area2 = 0;
        for (const point of polygon) {
            const [x, y] = point;
            if (point.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > map.width || y < 0 || y > map.height) {
                throw new Error(`Polygon vertex invalid or outside mother image: ${group.id}`);
            }
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
        }
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const [x, y] = polygon[i], [px, py] = polygon[j];
            area2 += px * y - x * py;
        }
        if (area2 === 0)
            throw new Error(`Degenerate polygon: ${group.id}`);
        if (left >= tileX + width || right <= tileX || top >= tileY + height || bottom <= tileY)
            return [];
        return [{ group, left, top, right, bottom, minX: width, minY: height, maxX: -1, maxY: -1, count: 0 }];
    });
    // 零表示黑区；仅遇到首个有效白点才为这一个瓦片分配归属缓冲。
    let owners;
    for (let i = 0; i < pixelCount; i++) {
        const value = mask.pixels[i];
        if (value === 0)
            continue;
        const x = i % width, y = Math.floor(i / width), px = tileX + x, py = tileY + y;
        if (value !== 255)
            throw new Error(`Non-binary mask pixel (${px}, ${py}): ${value}`);
        let match = -1;
        for (let j = 0; j < candidates.length; j++) {
            const { group, left, top, right, bottom } = candidates[j];
            if (px + 0.5 < left || px + 0.5 > right || py + 0.5 < top || py + 0.5 > bottom
                || !containsPixel(group.polygon, px + 0.5, py + 0.5))
                continue;
            if (match !== -1)
                throw new Error(`White pixel claimed by multiple groups at (${px}, ${py}): ${candidates[match].group.id}, ${group.id}`);
            match = j;
        }
        if (match === -1)
            throw new Error(`Unassigned white pixel (${px}, ${py})`);
        const owner = candidates[match];
        owner.minX = Math.min(owner.minX, x);
        owner.minY = Math.min(owner.minY, y);
        owner.maxX = Math.max(owner.maxX, x);
        owner.maxY = Math.max(owner.maxY, y);
        owner.count++;
        (owners ??= new Uint32Array(pixelCount))[i] = match + 1;
    }
    if (!owners)
        return [];
    const labels = owners;
    const worldX = (x) => world.x + world.width * (x / map.width);
    const worldY = (y) => world.y + world.height * (y / map.height);
    return candidates.flatMap(({ group, minX, minY, maxX, maxY, count }, j) => {
        if (count === 0)
            return [];
        const x = tileX + minX, y = tileY + minY;
        const cropWidth = maxX - minX + 1, cropHeight = maxY - minY + 1;
        const rgba = new Uint8Array(cropWidth * cropHeight * 4);
        const { pixels, channels } = colour;
        for (let iy = minY; iy <= maxY; iy++) {
            for (let ix = minX; ix <= maxX; ix++) {
                const i = iy * width + ix;
                if (labels[i] !== j + 1)
                    continue;
                const src = i * channels, dst = ((iy - minY) * cropWidth + ix - minX) * 4;
                rgba[dst] = pixels[src];
                rgba[dst + 1] = pixels[src + 1];
                rgba[dst + 2] = pixels[src + 2];
                rgba[dst + 3] = channels === 4 ? pixels[src + 3] : 255;
            }
        }
        const wx = worldX(x), wy = worldY(y);
        return [{ groupId: group.id, row, col, pixelBounds: { x, y, width: cropWidth, height: cropHeight },
                worldBounds: { x: wx, y: wy, width: worldX(x + cropWidth) - wx, height: worldY(y + cropHeight) - wy },
                depthAnchorY: worldY(group.depthAnchorY), whitePixels: count, rgba }];
    });
}
function positiveGridSize(n) {
    return Number.isSafeInteger(n) && n > 0 && n % 4 === 0;
}
function isByteArray(value) {
    return value instanceof Uint8Array || value instanceof Uint8ClampedArray;
}
/** 后绘覆盖前绘。等 Y 时前景先绘，角色不被该前景遮挡。 */
export function compareOcclusionDepth(a, b) {
    if (!Number.isFinite(a.worldY) || !Number.isFinite(b.worldY)) {
        throw new Error('Occlusion sort depth must be a finite world Y');
    }
    if (a.worldY !== b.worldY)
        return a.worldY - b.worldY;
    return Number(a.kind === 'actor') - Number(b.kind === 'actor');
}
export { containsPixel as auditContainsPixel };
