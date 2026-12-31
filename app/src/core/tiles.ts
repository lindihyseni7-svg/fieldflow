/** The usual flat picture of the world: x and y go from 0 to 1. */
export type Spot = { x: number; y: number };
export const spotOf = (latitude: number, longitude: number): Spot => {
  const angle = (Math.max(-85, Math.min(85, latitude)) * Math.PI) / 180;
  return { x: (longitude + 180) / 360, y: (1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2 };
};
export const worldSize = (zoom: number) => 256 * 2 ** zoom;

/** The middle and the closest zoom that show every place, with some space around. */
export function fit(spots: Spot[], width: number, height: number, space = 54) {
  if (spots.length === 0) return { center: spotOf(42.6629, 21.1655), zoom: 12 };
  const [left, right] = [Math.min(...spots.map(({ x }) => x)), Math.max(...spots.map(({ x }) => x))];
  const [top, bottom] = [Math.min(...spots.map(({ y }) => y)), Math.max(...spots.map(({ y }) => y))];
  let zoom = 16;
  while (zoom > 2 && ((right - left) * worldSize(zoom) > width - 2 * space || (bottom - top) * worldSize(zoom) > height - 2 * space)) zoom--;
  return { center: { x: (left + right) / 2, y: (top + bottom) / 2 }, zoom };
}

/** The small pictures that a window needs, and where they lie. */
export function tilesFor(center: Spot, zoom: number, width: number, height: number) {
  const size = worldSize(zoom), count = 2 ** zoom;
  const left = center.x * size - width / 2, top = center.y * size - height / 2;
  const tiles: { key: string; url: string; left: number; top: number }[] = [];
  for (let y = Math.max(0, Math.floor(top / 256)); y <= Math.min(count - 1, Math.floor((top + height) / 256)); y++) {
    for (let x = Math.floor(left / 256); x <= Math.floor((left + width) / 256); x++) {
      const around = ((x % count) + count) % count;
      tiles.push({ key: `${zoom}/${x}/${y}`, url: `https://tile.openstreetmap.org/${zoom}/${around}/${y}.png`, left: x * 256 - left, top: y * 256 - top });
    }
  }
  return tiles;
}
