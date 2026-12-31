import { expect, test } from "vitest";
import { fit, spotOf, tilesFor, worldSize } from "./tiles";

test("a place lies on the tile where OpenStreetMap has it", () => {
  // Prishtina at zoom 12, from the formula in the OpenStreetMap wiki.
  const { x, y } = spotOf(42.6629, 21.1655);
  expect([Math.floor(x * 4096), Math.floor(y * 4096)]).toEqual([2288, 1510]);
  expect(spotOf(0, 0)).toEqual({ x: 0.5, y: 0.5 });
});

test("the map shows every pin, and only the tiles that it needs", () => {
  const spots = [spotOf(42.66, 21.16), spotOf(42.68, 21.2)];
  const { center, zoom } = fit(spots, 400, 300);
  for (const { x, y } of spots) {
    expect(Math.abs(x - center.x) * worldSize(zoom)).toBeLessThan(200 - 40);
    expect(Math.abs(y - center.y) * worldSize(zoom)).toBeLessThan(150 - 40);
  }
  const tiles = tilesFor(center, zoom, 400, 300);
  expect(tiles.length).toBeLessThanOrEqual(9);
  expect(Math.min(...tiles.map(({ left }) => left))).toBeLessThanOrEqual(0);
  expect(fit([], 400, 300).zoom).toBe(12);
});
