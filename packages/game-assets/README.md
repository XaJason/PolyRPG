# Game Assets Package

This package is the canonical source of truth for shared game tile assets and pure asset metadata.

## Structure

- assets/tiles: canonical tile image files
- src/manifest: terrain and object metadata manifests
- src/paths: pure path helpers

## Rules

- Keep this package framework-agnostic.
- Do not add Angular or NestJS services here.
- Keep runtime preview generation orchestration in the server layer.
- Keep shared contracts and enums in common/.
