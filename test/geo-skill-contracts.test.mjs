import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (relative) => readFileSync(path.join(ROOT, relative), "utf8");

describe("geo workflow skill contracts", () => {
  it.each([
    "geo-spring-catalog",
    "water-vendor-search",
    "water-vendor-record",
  ])("has valid frontmatter and a single documented job: %s", (name) => {
    const skill = read(`skills/data/${name}/SKILL.md`);
    expect(skill.startsWith(`---\nname: ${name}\n`)).toBe(true);
    expect(skill).toMatch(/description: .*Triggers:/);
  });

  it("uses the project's Markdown area-file contract throughout the pipeline", () => {
    const buildIndex = read("skills/data/geo-region-assemble/scripts/build-index.mjs");
    const validate = read("skills/data/geo-region-assemble/scripts/validate-region.mjs");
    const formats = read("skills/data/geo-region-assemble/references/formats.md");
    expect(buildIndex).toContain('"area.md"');
    expect(buildIndex).toContain("area_md:");
    expect(buildIndex).not.toContain("area.yaml");
    expect(validate).toContain("area_md");
    expect(validate).not.toContain("area.yaml");
    expect(formats).toContain("area.md");
  });

  it("keeps map groups separate by default and documents group basemaps", () => {
    const agent = read("agent/data/geo-region.md");
    const basemap = read("skills/data/geo-region-assemble/references/basemap.md");
    expect(agent).toContain("create a separate non-default group");
    expect(agent).toContain("Never join unrelated regions by default");
    expect(basemap).toContain("public/map/<group>/basemap.json");
    expect(basemap).toContain("--name <group>");
  });

  it("keeps supplier discovery read-only and warns that vendor records are live", () => {
    const search = read("skills/data/water-vendor-search/SKILL.md");
    const record = read("skills/data/water-vendor-record/SKILL.md");
    expect(search).toContain("Do not create or edit vendor records");
    expect(search).toContain("Do not write files or change project data");
    expect(record).toContain("There is no draft status");
    expect(record).toContain("vendors/<slug>.yaml");
  });
});
