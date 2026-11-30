---
name: blender-to-bevy
description: Prepare, export, and validate Blender assets for the Gunpash Bevy 0.16 client. Use when bringing models, textures, or animations from Blender into the Rust game.
---

# Blender to Bevy asset workflow

## Before export

1. Inspect `client/Cargo.toml`, `client/src/render/setup.rs`, and the relevant actor, weapon, or location spawning code. Follow the project's actual Bevy 0.16 APIs and current asset conventions.
2. Confirm the target use: static prop, first-person weapon, remote actor, or animated actor. Each has different pivot, visibility, animation, and performance needs.
3. Use meters and match the existing world scale. Set a sensible origin: actor at ground/feet, prop at its placement pivot, and weapon at its intended grip or viewmodel pivot. Apply rotation and scale; check normals and UVs.
4. Keep render meshes separate from simple collision proxies. Do not substitute art meshes for server-side collision, hitboxes, or authoritative gameplay dimensions.
5. Use glTF 2.0 (`.glb` when a self-contained file is useful) as the initial interchange format. Export only intended objects, include required materials/textures, and avoid unsupported shader graphs or Blender-only effects. Keep texture paths portable and verify license metadata separately.

## Export and integrate

- Put source files under the project's agreed art/source directory and runtime exports under the client asset directory; inspect existing conventions first and do not invent duplicate asset roots.
- Use stable file and node names. Avoid changing names that code or animation clips reference without updating the corresponding Bevy loading code.
- For skinned actors, verify armature hierarchy, rest pose, skin weights, animation actions/clips, and root motion expectations. Keep gameplay movement authoritative in the existing client/server movement systems; animation must not silently drive position.
- Load assets through Bevy's asset system and compose them into the existing renderer/spawn systems rather than introducing a second render path.
- For a first-person weapon, verify camera parenting, hand/grip alignment, near-plane clipping, and weapon visibility switching. For remote actors, verify feet alignment, team palette readability, and interpolation.

## Validation checklist

1. Import the exported asset in Blender or a glTF viewer and check missing textures, orientation, scale, normals, and material appearance.
2. Load it in a minimal client scene, then in the real gameplay scene. Check lighting, shadows, culling, animation, and collision alignment.
3. Inspect at intended gameplay distance and in motion, including crowded scenes. Watch frame time, visible mesh count, material count, and texture memory before multiplying an asset across many bots.
4. Record exact asset path, exporter/settings, units, pivot convention, dependencies, license/source, and any client-side code references.

Do not report the asset as integrated until the Bevy client actually loads and displays it. Do not run tests or builds unless the user asks for verification.
