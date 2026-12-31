import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..");
const square = { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const country = {
  osm_type: "relation", osm_id: 178009, category: "boundary", type: "administrative",
  name: "Kyrgyzstan", display_name: "Kyrgyzstan", geojson: square,
};
const hotel = {
  osm_type: "way", osm_id: 1, category: "tourism", type: "hotel",
  name: "Kyrgyzstan", display_name: "Hotel Kyrgyzstan", geojson: square,
};
const point = {
  osm_type: "node", osm_id: 2, category: "place", type: "country",
  name: "Kyrgyzstan", display_name: "Kyrgyzstan", geojson: { type: "Point", coordinates: [0, 0] },
};

function run(args, results, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "region-"));
  const response = join(dir, "response.json");
  const output = join(dir, "region.geojson");
  writeFileSync(response, typeof results === "string" ? results : JSON.stringify(results));
  const proc = spawnSync(join(root, "fetch-region.sh"), [...args, output], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(root, "test/fixtures/bin")}:${process.env.PATH}`,
      FAKE_CURL_ARGS: join(dir, "args"),
      FAKE_CURL_RESPONSE: response,
      ...env,
    },
  });
  return {
    ...proc,
    written: existsSync(output),
    geojson: () => JSON.parse(readFileSync(output, "utf8")),
    curlArgs: () => readFileSync(join(dir, "args"), "utf8").split("\n"),
  };
}

test("prefers an administrative boundary over a hotel with the same name (#7)", () => {
  const r = run(["Kyrgyzstan"], [hotel, point, country]);
  assert.equal(r.status, 0, r.stderr);
  const { type, features } = r.geojson();
  assert.equal(type, "FeatureCollection");
  assert.equal(features.length, 1);
  assert.equal(features[0].id, "relation/178009");
  assert.deepEqual(features[0].geometry, square);
});

test("falls back to another polygon when there is no boundary", () => {
  const r = run(["Kyrgyzstan"], [point, hotel]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.geojson().features[0].id, "way/1");
});

test("passes a name with spaces as a single query and identifies itself", () => {
  const r = run(["New York City"], [country]);
  assert.ok(r.curlArgs().includes("q=New York City"));
  assert.ok(r.curlArgs().some((a) => a.includes("github.com/yuiseki/osm-regional-pmtiles-builder")));
});

for (const [name, results, env] of [
  ["nothing is found", []],
  ["only points are found", [point]],
  ["the response is not JSON", "<html>busy</html>"],
  ["the request fails", [country], { FAKE_CURL_FAIL: "1" }],
]) {
  test(`fails without writing a file when ${name}`, () => {
    const r = run(["Kyrgyzstan"], results, env);
    assert.notEqual(r.status, 0);
    assert.equal(r.written, false);
    assert.notEqual(r.stderr, "");
  });
}

test("fails with usage when no region is given", () => {
  const r = run([""], [country]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /usage/i);
});

const plan = (...args) =>
  spawnSync("make", ["-n", "-B", ...args], { cwd: root, encoding: "utf8", env: { ...process.env, OSM_REGION: "" } });

test("make accepts the region as an argument and as OSM_REGION (#5)", () => {
  assert.match(plan("region", "東京都北区").stdout, /fetch-region\.sh "東京都北区"/);
  assert.match(plan("region", "OSM_REGION=New York City").stdout, /fetch-region\.sh "New York City"/);
});

test("make region without a name fails", () => {
  assert.notEqual(plan("region").status, 0);
});
