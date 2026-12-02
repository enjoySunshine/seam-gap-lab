import assert from "node:assert";
import {it} from "vitest";
import {Delaunay} from "d3-delaunay";

const lamps = [
  [2, 2], // first lamp
  [4, 2], // second lamp
  [4, 8], // third lamp
  [2, 10] // fourth lamp
];
const floor = [0, 0, 12, 12];

const expectedCells = [
  [[0, 0], [3, 0], [3, 5], [0, 6], [0, 0]],
  [[12, 0], [12, 5], [3, 5], [3, 0], [12, 0]],
  [[12, 12], [6, 12], [0, 6], [3, 5], [12, 5], [12, 12]],
  [[0, 12], [0, 6], [6, 12], [0, 12]]
];

const expectedAreas = [16.5, 45, 64.5, 18];

const expectedPartitionNeighbors = [
  [1, 2], // first block: second and third blocks
  [0, 2], // second block: first and third blocks
  [0, 1, 3], // third block: all other blocks
  [2] // fourth block: only third block
];

function polygonArea(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length - 1; ++i) {
    const [x0, y0] = polygon[i];
    const [x1, y1] = polygon[i + 1];
    twiceArea += x0 * y1 - y0 * x1;
  }
  return Math.abs(twiceArea) / 2;
}

function hasVertex(polygon, x, y) {
  return polygon.some(([px, py]) => px === x && py === y);
}

it("constructs the four clipped floor partitions", () => {
  const voronoi = Delaunay.from(lamps).voronoi(floor);

  for (let i = 0; i < lamps.length; ++i) {
    assert.deepStrictEqual(voronoi.cellPolygon(i), expectedCells[i]);
    assert.strictEqual(polygonArea(voronoi.cellPolygon(i)), expectedAreas[i]);
  }

  const totalArea = [...voronoi.cellPolygons()]
    .reduce((area, cell) => area + polygonArea(cell), 0);
  assert.strictEqual(totalArea, 144);
});

it("uses shared seams rather than Delaunay edges for partition adjacency", () => {
  const delaunay = Delaunay.from(lamps);
  const voronoi = delaunay.voronoi(floor);

  // The Delaunay network still contains the first-to-fourth edge.
  assert.deepStrictEqual([...delaunay.neighbors(0)].sort(), [1, 2, 3]);
  assert.deepStrictEqual([...delaunay.neighbors(3)].sort(), [0, 2]);

  for (let i = 0; i < lamps.length; ++i) {
    assert.deepStrictEqual([...voronoi.neighbors(i)].sort(), expectedPartitionNeighbors[i]);
  }

  // Lamps one and four meet the third partition only at (0, 6).
  assert.ok(hasVertex(voronoi.cellPolygon(0), 0, 6));
  assert.ok(hasVertex(voronoi.cellPolygon(2), 0, 6));
  assert.ok(hasVertex(voronoi.cellPolygon(3), 0, 6));
  assert.ok(!hasVertex(voronoi.cellPolygon(1), 0, 6));

  // A point contact is not a shared edge, so the first and fourth cells
  // must not report each other as Voronoi neighbors.
  assert.ok(![...voronoi.neighbors(0)].includes(3));
  assert.ok(![...voronoi.neighbors(3)].includes(0));
});

it("places the triple seam vertices at the stated equidistant locations", () => {
  const voronoi = Delaunay.from(lamps).voronoi(floor);

  assert.ok(hasVertex(voronoi.cellPolygon(0), 3, 5));
  assert.ok(hasVertex(voronoi.cellPolygon(1), 3, 5));
  assert.ok(hasVertex(voronoi.cellPolygon(2), 3, 5));

  assert.ok(hasVertex(voronoi.cellPolygon(2), 6, 12));
  assert.ok(hasVertex(voronoi.cellPolygon(3), 6, 12));
});
