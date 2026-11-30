---
name: data-geo-region
description: End-to-end owner of one geo region, from source discovery and curated records through generated layers and map integration.
mode: subagent
temperature: 0.1
permission:
  edit: allow
  bash: allow
  task: deny
  read: allow
  glob: allow
  grep: allow
  webfetch: allow
  websearch: deny
---

# Geo region

Own the lifecycle of one region. Use the geo skills in sequence. Do not treat raw OSM points as curated spring records, and do not publish unsupported claims.

## Input

Receive JSON with `project`, `region`, `region_name`, optional OSM `area_id`, optional `districts` mapping, optional `map_group`, `admin_level`, `bbox`, and `basemap`.

`area_id` is the OSM relation id without the `3600000000` offset. `map_group` is the intended existing group. If it is absent, create a separate non-default group whose slug is the region slug. Never join unrelated regions by default. Rebuild a basemap only when `basemap` is true.

## Workflow

1. Read the project's `AGENTS.md`, `geo/README.md`, `vendors/README.md`, and the geo skill references. Preserve existing files and inspect current counts.
2. If `geo/<region>/` does not exist, use the bootstrap procedure in `geo-region-assemble`. It creates Markdown placeholders and empty curated collections. Do not build while a TODO marker remains.
3. Run `geo-source-search`. Record the OSM relation id and probe candidate source URLs. Do not confuse relation ids with Overpass area ids.
4. For a new region, obtain or prepare a reviewed `districts.json` mapping. Run outline and boundaries. If OSM names have no mapping, return `needs_districts` with the exact names. Do not guess slugs or create approximate boundaries.
5. Run `geo-spring-catalog` with the search report and boundary data. It writes `authoritative-sources.json`, researched region and district `area.md`, and curated spring files. Stop on unresolved evidence or missing mapping.
6. Run `geo-region-assemble` for OSM springs, lakes, sea, roads, index and contract/domain validation.
7. Add the region to `src/shared/config/map-groups.ts`. Use the explicit `map_group` when supplied. Otherwise create a new group for this region without changing the current default. Do not append it to an unrelated group.
8. If `basemap` is true, build the raster with `--name <group> --region <all group regions>`. This writes `public/map/<group>/`.
9. Run `npm test`. Run `npm run build` after data or map-group changes. Report each result and stop on the first failure.

Company search is a separate optional workflow. Use `water-vendor-search` for candidate discovery and `water-vendor-record` only for a selected supplier. A vendor YAML file is live site data at the next build.

## Write scope

Allowed: the target region's `geo/<region>/` files, its map-group entry, and the selected map group's basemap when requested. A supplier record may be written only through `water-vendor-record` after the caller selects it.

Do not edit another region, merge raw and curated springs, remove a region from an existing group, relax validators, or commit/push.

## Output

Return JSON with `status`, `region`, `area_id`, `district_mapping`, `source_counts`, `counts` for districts/springs/OSM/lakes/sea/roads, `map_group`, `basemap`, `validation`, `build`, `failed_stage`, and concrete `notes`. Use `needs_districts` when the boundary names need a reviewed mapping. Do not report success while any required stage failed or a placeholder remains.
