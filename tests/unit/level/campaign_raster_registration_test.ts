import {
  createCampaignRasterRegistration,
  pixelToWorld,
  worldToPixel,
} from '@/gameplay/level/campaign-raster-registration';

const validInput = {
  mapId: 'A01',
  imageWidth: 1600,
  imageHeight: 1200,
  layout: { columns: 4, rows: 4 },
  worldBounds: { x: -20, y: 30, width: 80, height: 60 },
} as const;

describe('campaign raster coordinate registration', () => {
  it('maps all four raster boundaries to the matching world bounds', () => {
    const registration = createCampaignRasterRegistration(validInput);

    expect(pixelToWorld(registration, 'A01', { x: 0, y: 0 })).toEqual({ x: -20, y: 30 });
    expect(pixelToWorld(registration, 'A01', { x: 1600, y: 1200 })).toEqual({ x: 60, y: 90 });
    expect(worldToPixel(registration, 'A01', { x: -20, y: 30 })).toEqual({ x: 0, y: 0 });
    expect(worldToPixel(registration, 'A01', { x: 60, y: 90 })).toEqual({ x: 1600, y: 1200 });
  });

  it('round-trips points when pixel-to-world scaling is noninteger', () => {
    const registration = createCampaignRasterRegistration({
      ...validInput,
      imageWidth: 1012,
      imageHeight: 804,
      worldBounds: { x: 0.15, y: -3.7, width: 17.3, height: 12.1 },
    });
    const pixel = { x: 251.75, y: 613.2 };

    const world = pixelToWorld(registration, 'A01', pixel);
    expect(world.x).toBeCloseTo(4.453631422924902, 10);
    expect(world.y).toBeCloseTo(5.528507462686567, 10);
    expect(worldToPixel(registration, 'A01', world).x).toBeCloseTo(pixel.x, 10);
    expect(worldToPixel(registration, 'A01', world).y).toBeCloseTo(pixel.y, 10);
  });

  it('requires a nonempty map ID and a positive finite 4-divisible raster size', () => {
    expect(() => createCampaignRasterRegistration({ ...validInput, mapId: '' })).toThrow(/map id/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageWidth: 0 })).toThrow(/image width/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageHeight: -4 })).toThrow(/image height/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageWidth: Number.POSITIVE_INFINITY })).toThrow(/image width/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageHeight: Number.NaN })).toThrow(/image height/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageWidth: 1599 })).toThrow(/divisible by 4/i);
    expect(() => createCampaignRasterRegistration({ ...validInput, imageHeight: 1198 })).toThrow(/divisible by 4/i);
  });

  it('requires a 4-by-4 layout and finite positive world-bound dimensions', () => {
    expect(() => createCampaignRasterRegistration({
      ...validInput,
      layout: { columns: 2, rows: 8 },
    })).toThrow(/4.by.4/i);
    expect(() => createCampaignRasterRegistration({
      ...validInput,
      worldBounds: { x: 0, y: 0, width: 0, height: 1 },
    })).toThrow(/world bounds/i);
    expect(() => createCampaignRasterRegistration({
      ...validInput,
      worldBounds: { x: 0, y: 0, width: -1, height: 1 },
    })).toThrow(/world bounds/i);
    expect(() => createCampaignRasterRegistration({
      ...validInput,
      worldBounds: { x: 0, y: Number.NaN, width: 1, height: 1 },
    })).toThrow(/world bounds/i);
    expect(() => createCampaignRasterRegistration({
      ...validInput,
      worldBounds: { x: Number.MAX_VALUE, y: 0, width: Number.MAX_VALUE, height: 1 },
    })).toThrow(/world bounds/i);
  });

  it('rejects a mismatched map ID and nonfinite or out-of-range pixel points', () => {
    const registration = createCampaignRasterRegistration(validInput);

    expect(() => pixelToWorld(registration, 'A02', { x: 1, y: 1 })).toThrow(/map id/i);
    expect(() => pixelToWorld(registration, 'A01', { x: -0.01, y: 1 })).toThrow(/pixel point/i);
    expect(() => pixelToWorld(registration, 'A01', { x: 1600.01, y: 1 })).toThrow(/pixel point/i);
    expect(() => pixelToWorld(registration, 'A01', { x: 1, y: Number.POSITIVE_INFINITY })).toThrow(/pixel point/i);
  });

  it('rejects nonfinite or out-of-range world points', () => {
    const registration = createCampaignRasterRegistration(validInput);

    expect(() => worldToPixel(registration, 'A01', { x: -20.01, y: 30 })).toThrow(/world point/i);
    expect(() => worldToPixel(registration, 'A01', { x: 60, y: 90.01 })).toThrow(/world point/i);
    expect(() => worldToPixel(registration, 'A01', { x: Number.NaN, y: 30 })).toThrow(/world point/i);
  });
});
