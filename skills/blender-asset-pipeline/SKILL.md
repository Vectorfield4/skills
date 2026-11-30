---
name: blender-asset-pipeline
description: Plan and create production-ready Blender assets for Gunpash. Use when modeling or reviewing characters, weapons, props, environments, materials, or animations for the game.
---

# Blender asset pipeline for Gunpash

## Workflow

1. Identify the asset's in-game purpose, camera distance, gameplay readability needs, and style. Reuse the Roman factions and existing arena locations as visual references where relevant.
2. Inspect the current client implementation and asset tree before changing a Blender scene. Keep a clean source `.blend`; export delivery files separately.
3. Build a small blockout and check silhouette, scale, pivot, and readability at actual gameplay distance before adding detail.
4. Use deliberate object names and collections. Separate render geometry, collision proxies, rig, and export-only helpers. Apply transforms and use consistent real-world scale.
5. Prefer efficient topology and reusable materials. Keep texture dimensions, material count, draw calls, and polygon budget appropriate to expected simultaneous visibility; measure in the client rather than guessing.
6. Before using external or generated assets, record source, license, attribution requirements, and allowed commercial use in an asset manifest. Do not commit API keys or credentials.
7. Save a version before destructive edits. After each meaningful pass, inspect the result in Blender and capture a preview or explain remaining visual issues.

## Multiplayer presentation constraints

- Preserve clear team and enemy recognition. Do not let faction colors obscure team colors, hit feedback, or status cues.
- Coordinate visual scale with the existing shared gameplay dimensions and server-owned hitboxes. Never infer authoritative collision from detailed render meshes.
- Keep animations and effects legible under network interpolation and with many visible actors.
- Avoid unique high-cost materials or geometry for every actor when shared assets or instancing can work.

## MCP operation

- Treat Blender MCP actions as edits to the open project. Work in a dedicated copy or branch and save before execution.
- Break large requests into small steps; inspect scene state and rendered previews between steps.
- Review any generated Python before execution when possible. Never run unknown scripts, expose secrets, or permit asset downloads without checking their origin and license.
- Keep MCP local to the workstation and do not expose its control socket to a network.

## Deliverables

Provide the source `.blend`, exported game asset, preview, and a short manifest containing asset name, scale/pivot, dependencies, license/source, and known limitations. Do not claim an asset is game-ready until it has been imported and viewed in the client.
