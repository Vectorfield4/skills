#!/usr/bin/env node
// Creates the Markdown and GeoJSON skeleton for one new project region.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isEntryPoint, parseFlags, wantsHelp } from "#lib/cli.mjs";

const usage = `Usage:
  node scripts/bootstrap-region.mjs --region kaliningrad-oblast
  node scripts/bootstrap-region.mjs --region kaliningrad-oblast --districts geo/kaliningrad-oblast/districts.json

Flags:
  --region     geo folder slug (required)
  --districts  JSON mapping of district names and slugs
  --force      replace generated placeholders and empty springs files
  --help       print this usage and exit`;

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const emptySprings = () => JSON.stringify({ type: "FeatureCollection", count: 0, features: [] }, null, 2) + "\n";
const regionArea = (region) =>
  `# ${region}

<!-- TODO: Replace this placeholder with a sourced regional profile before publishing. -->

Regional description pending research.
`;
const districtArea = (name, region) =>
  `# ${name}

<!-- TODO: Replace this placeholder with a sourced district profile before publishing. -->

District of ${region}. Description pending research.
`;
const emptyDistricts = (region) => JSON.stringify({ region, admin_subject: region, districts: [] }, null, 2) + "\n";

const main = () => {
  const argv = process.argv.slice(2);
  if (wantsHelp(argv)) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const flags = parseFlags(argv, { region: "string", districts: "string", force: "boolean" });
  if (!flags.region || !slugPattern.test(flags.region)) throw new Error("--region must be a lowercase slug");

  const regionDir = path.join(process.cwd(), "geo", flags.region);
  mkdirSync(regionDir, { recursive: true });
  const writeUnlessPresent = (file, contents) => {
    if (flags.force || !existsSync(file)) writeFileSync(file, contents, "utf8");
  };
  writeUnlessPresent(path.join(regionDir, "area.md"), regionArea(flags.region));

  const districtsFile = flags.districts
    ? path.resolve(process.cwd(), flags.districts)
    : path.join(regionDir, "districts.json");
  if (flags.districts && !existsSync(districtsFile)) {
    throw new Error(`districts file not found: ${districtsFile}`);
  }
  if (!flags.districts && !existsSync(districtsFile)) {
    writeFileSync(districtsFile, emptyDistricts(flags.region), "utf8");
  }

  const mapping = JSON.parse(readFileSync(districtsFile, "utf8"));
  const districts = Array.isArray(mapping) ? mapping : mapping.districts;
  if (!Array.isArray(districts)) throw new Error("districts file must be an array or { districts: [...] }");
  const seen = new Set();
  for (const district of districts) {
    const slug = district.slug ?? district.district_slug;
    const name = district.name ?? district.district;
    if (typeof slug !== "string" || !slugPattern.test(slug) || typeof name !== "string" || !name.trim()) {
      throw new Error("every district needs a valid slug and a non-empty name");
    }
    if (seen.has(slug)) throw new Error(`duplicate district slug: ${slug}`);
    seen.add(slug);
    if (district.omit_from_catalog === true) continue;
    const districtDir = path.join(regionDir, slug);
    mkdirSync(districtDir, { recursive: true });
    writeUnlessPresent(path.join(districtDir, "area.md"), districtArea(name, flags.region));
    writeUnlessPresent(path.join(districtDir, "springs.geojson"), emptySprings());
  }

  process.stdout.write(JSON.stringify({
    region: flags.region,
    region_dir: path.relative(process.cwd(), regionDir),
    districts_file: path.relative(process.cwd(), districtsFile),
    districts: districts.filter((district) => district.omit_from_catalog !== true).length,
    omitted_from_catalog: districts.filter((district) => district.omit_from_catalog === true).length,
    placeholders_created: true,
  }, null, 2) + "\n");
};

if (isEntryPoint(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}
