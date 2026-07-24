

export interface PropItem {
  name: string;
  label?: string;
  description?: string;
  url: string;
  box_2d?: number[];
}

export interface PropData {
  name: string;
  url: string;
  items?: PropItem[];
}

/** All `prop_*.json` manifests — updated when prop assets are generated. */
export const allPropFiles: PropData[] = [];

const byGroup = new Map<string, PropData>();
for (const prop of allPropFiles) {
  if (prop.name) byGroup.set(prop.name, prop);
}

export function getPropData(groupName: string): PropData | undefined {
  return byGroup.get(groupName);
}

/** Sheet / group image URL (e.g. `prop_crops`). */
export function getPropGroupUrl(groupName: string): string | undefined {
  return byGroup.get(groupName)?.url;
}

/** Stage or variant URL inside a prop group (e.g. `prop_crops` + `bare_soil_patch`). */
export function getPropItemUrl(
  groupName: string,
  itemName: string,
): string | undefined {
  return byGroup
    .get(groupName)
    ?.items?.find((item) => item.name === itemName)?.url;
}
