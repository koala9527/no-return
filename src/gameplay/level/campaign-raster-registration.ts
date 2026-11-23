/** A two-dimensional point independent of the rendering engine. */
export interface RasterCoordinate {
  readonly x: number;
  readonly y: number;
}

export interface RasterWorldBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CampaignRasterLayout {
  readonly columns: number;
  readonly rows: number;
}

export interface CampaignRasterRegistrationInput {
  readonly mapId: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly layout: CampaignRasterLayout;
  readonly worldBounds: RasterWorldBounds;
}

export interface CampaignRasterRegistration {
  readonly mapId: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly layout: CampaignRasterLayout;
  readonly worldBounds: RasterWorldBounds;
}

function assertFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be finite and positive`);
  }
}

function assertImageDimension(value: number, label: string): void {
  assertFinitePositive(value, label);
  if (!Number.isInteger(value) || value % 4 !== 0) {
    throw new RangeError(`${label} must be an integer divisible by 4`);
  }
}

function assertWorldBounds(bounds: RasterWorldBounds): void {
  if (
    !Number.isFinite(bounds.x)
    || !Number.isFinite(bounds.y)
    || !Number.isFinite(bounds.width)
    || !Number.isFinite(bounds.height)
    || !Number.isFinite(bounds.x + bounds.width)
    || !Number.isFinite(bounds.y + bounds.height)
    || bounds.width <= 0
    || bounds.height <= 0
  ) {
    throw new RangeError('world bounds must have finite origins and finite positive dimensions');
  }
}

function assertMapId(registration: CampaignRasterRegistration, mapId: string): void {
  if (typeof mapId !== 'string' || mapId !== registration.mapId) {
    throw new Error(`map ID mismatch: expected ${registration.mapId}, received ${String(mapId)}`);
  }
}

function assertFinitePoint(point: RasterCoordinate, label: string): void {
  if (
    point === null
    || typeof point !== 'object'
    || !Number.isFinite(point.x)
    || !Number.isFinite(point.y)
  ) {
    throw new RangeError(`${label} coordinates must be finite numbers`);
  }
}

/** Creates a registration for one map's 4-by-4 raster and world rectangle. */
export function createCampaignRasterRegistration(
  input: CampaignRasterRegistrationInput,
): CampaignRasterRegistration {
  if (typeof input.mapId !== 'string' || input.mapId.trim().length === 0) {
    throw new Error('map ID must be a nonempty string');
  }
  assertImageDimension(input.imageWidth, 'image width');
  assertImageDimension(input.imageHeight, 'image height');
  if (input.layout.columns !== 4 || input.layout.rows !== 4) {
    throw new RangeError('raster layout must be 4-by-4');
  }
  assertWorldBounds(input.worldBounds);

  return {
    mapId: input.mapId,
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    layout: { columns: 4, rows: 4 },
    worldBounds: { ...input.worldBounds },
  };
}

/** Converts a continuous source-image pixel coordinate to world coordinates. */
export function pixelToWorld(
  registration: CampaignRasterRegistration,
  mapId: string,
  pixel: RasterCoordinate,
): RasterCoordinate {
  assertMapId(registration, mapId);
  assertFinitePoint(pixel, 'pixel point');
  if (pixel.x < 0 || pixel.x > registration.imageWidth || pixel.y < 0 || pixel.y > registration.imageHeight) {
    throw new RangeError('pixel point is outside the raster image bounds');
  }

  const { worldBounds, imageWidth, imageHeight } = registration;
  return {
    x: worldBounds.x + (pixel.x / imageWidth) * worldBounds.width,
    y: worldBounds.y + (pixel.y / imageHeight) * worldBounds.height,
  };
}

/** Converts a world coordinate to the corresponding continuous image pixel. */
export function worldToPixel(
  registration: CampaignRasterRegistration,
  mapId: string,
  world: RasterCoordinate,
): RasterCoordinate {
  assertMapId(registration, mapId);
  assertFinitePoint(world, 'world point');
  const { worldBounds, imageWidth, imageHeight } = registration;
  const right = worldBounds.x + worldBounds.width;
  const bottom = worldBounds.y + worldBounds.height;
  if (world.x < worldBounds.x || world.x > right || world.y < worldBounds.y || world.y > bottom) {
    throw new RangeError('world point is outside the world bounds');
  }

  return {
    x: ((world.x - worldBounds.x) / worldBounds.width) * imageWidth,
    y: ((world.y - worldBounds.y) / worldBounds.height) * imageHeight,
  };
}
