import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCRIPTS = path.join(ROOT, "skills/data/geo-region-assemble/scripts");
const run = (script, args, cwd) =>
  spawnSync(process.execPath, [path.join(SCRIPTS, script), ...args], {
    cwd,
    encoding: "utf8",
  });
const writeJson = (file, data) => writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");

describe("new geo region setup", () => {
  it("bootstraps Markdown profiles and empty curated files from a district mapping", () => {
    const project = mkdtempSync(path.join(tmpdir(), "geo-bootstrap-"));
    try {
      const regionDir = path.join(project, "geo/test-region");
      mkdirSync(regionDir, { recursive: true });
      const mappingFile = path.join(regionDir, "districts.json");
      const mapping = {
        region: "test-region",
        districts: [{ name: "Test District", slug: "test-district", type: "municipal district" }],
      };
      writeFileSync(mappingFile, JSON.stringify(mapping), "utf8");

      const result = run(
        "bootstrap-region.mjs",
        ["--region", "test-region", "--districts", "geo/test-region/districts.json"],
        project,
      );

      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(path.join(regionDir, "area.md"), "utf8")).toContain("TODO:");
      expect(readFileSync(path.join(regionDir, "test-district/area.md"), "utf8")).toContain("# Test District");
      expect(readFileSync(path.join(regionDir, "test-district/springs.geojson"), "utf8")).toContain('"count": 0');
      expect(existsSync(path.join(regionDir, "area.yaml"))).toBe(false);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });

  it("builds index paths and counts from area.md district files", () => {
    const project = mkdtempSync(path.join(tmpdir(), "geo-index-"));
    try {
      const regionDir = path.join(project, "geo/test-region");
      const districtDir = path.join(regionDir, "test-district");
      const ring = [[30, 60], [31, 60], [31, 61], [30, 61], [30, 60]];
      const boundary = {
        type: "FeatureCollection",
        count: 1,
        features: [{
          type: "Feature",
          id: "test-district",
          geometry: { type: "Polygon", coordinates: [ring] },
          properties: {
            district: "Test District",
            district_slug: "test-district",
            district_type: "municipal district",
            admin_subject: "Test Region",
            osm_relation_id: 123,
          },
        }],
      };
      mkdirSync(districtDir, { recursive: true });
      writeFileSync(path.join(districtDir, "area.md"), "# Test District\n\nA sourced district profile.\n", "utf8");
      writeJson(path.join(districtDir, "springs.geojson"), {
        type: "FeatureCollection",
        count: 1,
        features: [{ type: "Feature", id: "spring-one", geometry: { type: "Point", coordinates: [30.5, 60.5] }, properties: {} }],
      });
      writeJson(path.join(regionDir, "boundaries.geojson"), boundary);

      const result = run("build-index.mjs", ["--region", "test-region"], project);

      expect(result.status, result.stderr).toBe(0);
      const index = JSON.parse(readFileSync(path.join(regionDir, "index.geojson"), "utf8"));
      expect(index.count).toBe(1);
      expect(index.features[0].properties.area_md).toBe("test-district/area.md");
      expect(index.features[0].properties.area_yaml).toBeUndefined();
      expect(index.features[0].properties.springs_count).toBe(1);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });
});
