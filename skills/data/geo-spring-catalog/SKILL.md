---
name: geo-spring-catalog
description: "Collects and verifies curated spring records from a region's approved sources and writes district springs.geojson files. Triggers: curate springs, collect regional springs, build curated spring catalog."
---

# Geo spring catalog

Build the curated spring layer for one region. The project loader reads these files at build time, so every record written here becomes site data on the next build.

## Input

- Project root and region slug.
- A reviewed district mapping and built `boundaries.geojson`.
- The source-search report, probe results, and any region notes supplied by the caller.

This skill owns the human-authored region files: `authoritative-sources.json`, region and district `area.md`, and curated district `springs.geojson`. It does not generate OSM geometry.

## Read first

1. `geo/README.md` and `geo/<region>/districts.json`.
2. `geo/<region>/boundaries.geojson`.
3. The source-search report and probe results.
4. The file contracts in `geo-region-assemble/references/formats.md` and source policy in `geo-source-search/references/sources.md`, from the global skills mount.

Stop with `needs_districts` if the mapping or boundaries are missing. Stop with `needs_sources` if no probed, suitable sources remain. A source-search result is a candidate, not an approval.

## Build the source registry and profiles

1. Keep only sources whose coverage and license fit the region data. Record their URL, coverage, supplied fields, reliability, caveats, license, and checked date in `authoritative-sources.json`. Do not record unprobed candidates as usable sources.
2. Write `area.md` for the region and each district from sourced facts. Keep the description factual and leave unknown details out. Do not leave bootstrap TODO markers.
3. If the evidence does not support a usable source registry or a profile, stop and report the missing evidence.

## Collection rules

- Use only source pages approved in `authoritative-sources.json`, or sources the caller explicitly approved for this run.
- Open the page for each point. A search snippet or an aggregator listing is not evidence for a record.
- Preserve the source page URL and source name on every feature. Record the retrieval date in ISO format.
- Copy coordinates only when the source provides them or the caller supplies them with provenance. Do not place a point by reading a map image, inferring an address, or borrowing a nearby OSM node.
- Copy chemistry only when a source publishes the value and unit. Do not fill missing values with estimates. Keep unavailable chemistry null and mark the record `coordinates_only` according to the format.
- Preserve names and addresses as the source gives them. Keep source caveats, such as a named holy spring that may be a well or a chapel, in `note`; do not upgrade the source's claim into a verified hydrological fact.
- Derive classification and warning fields only by the rules documented in the project data contract. Keep the reported laboratory values separate from derived fields.
- Assign the district from the point coordinates and `boundaries.geojson`. If the point is outside all district polygons, lies ambiguously on a boundary, or the geometry is unavailable, report it for review and do not assign it by locality name alone.
- Keep this curated layer separate from `osm-springs.geojson`. Do not copy OSM-only records into the curated layer.

## Write

Write one FeatureCollection per district to `geo/<region>/<district>/springs.geojson`, using the exact properties and coordinate order in the format reference. Set `count` to the number of features.

Preserve existing records. If an incoming record has the same `id` and identical source facts, leave the existing record unchanged. If the same `id` has conflicting facts, stop and report the conflict instead of choosing a winner. Add only records whose evidence is sufficient to populate their source facts.

Do not edit boundaries, `index.geojson`, OSM layers, `vendors/`, or map configuration. The region assembly pipeline owns generated geometry and index counts. After writing, tell the caller to run `geo-region-assemble` so it can rebuild counts and validate the region.

## Report

Return a concise JSON result with:

- `status`: `ok`, `needs_sources`, `needs_review`, or `failed`;
- `region` and the district slugs processed;
- counts of added, unchanged, and unresolved records;
- unresolved items with source URL and a concrete reason;
- files written and validation errors.

Do not report `ok` while unresolved records or validation errors remain.
