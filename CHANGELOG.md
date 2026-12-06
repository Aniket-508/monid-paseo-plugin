# Changelog

All notable changes to Monid for Paseo are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/). Before 1.0, fixes go in a patch release (0.2.x), and new
features or behavior changes go in a minor release (0.3.0).

## [Unreleased]

## [0.2.0] - 2026-12-07

### Added

- Flow can plan with Claude Code and OpenCode as well as Oh My Pi. The picker shows each agent Paseo reports as available, with its icon. Every model call runs the agent's CLI once with all tools, MCP servers, skills and saved sessions turned off: Claude Code with `--tools ""`, an empty `--strict-mcp-config` and no setting sources; OpenCode with a private agent whose tools are all disabled and permissions denied.
- A searchable model picker with each model's maker icon and ID.
- Plan again on an expired Flow, which returns to the planner with the same task.
- An explanation on endpoints Paseo can't quote, naming their pricing type.
- Skeletons in place of loading text, shaped like the content that replaces them.
- The Monid mark in the sidebar and screen header.

### Changed

- The interface follows Paseo's design: its spacing, type, pill buttons, segmented tabs and filled inputs, with Monid blue as the accent and a lighter shade on dark themes.
- Catalog cards line up across a row and lead with the price per call. Health and status badges are tinted by meaning.
- Saved Flows rows open the plan with one click and show its estimate.
- The plan page is shorter: stages with their order, step cards with their price and inputs (including values passed from an earlier step), actions at the bottom of each card and a closable result panel.

### Fixed

- Clicking a control no longer leaves a focus ring on it; the ring shows for keyboard focus only.
- Opening a step's input JSON no longer removes the divider above it.

## [0.1.0] - 2026-12-06

First release, listed in the Paseo plugin registry as `aniket-508/monid`.

### Added

- Find a tool: search the Monid catalog, inspect an endpoint's input schema and price, fill in its input and get a free quote.
- Approve and run a quote once, with a receipt showing the run status, result cards and the reported charge.
- Flow: plan a multi-step workflow with Oh My Pi in restricted mode, review its steps, bindings and combined estimate, and approve it with Run all.
- Free `monid_discover`, `monid_inspect` and `monid_quote` tools for agents launched with `--label monid/enabled=true`.

[Unreleased]: https://github.com/Aniket-508/monid-paseo-plugin/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Aniket-508/monid-paseo-plugin/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Aniket-508/monid-paseo-plugin/releases/tag/v0.1.0
