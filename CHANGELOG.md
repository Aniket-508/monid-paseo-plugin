# monid-paseo-plugin

## 0.2.2

### Patch Changes

- a795690: Planning a Flow with OpenCode no longer starts the MCP servers in your OpenCode configuration. OpenCode now plans with an empty configuration directory and a policy that removes every MCP server, so it can use providers you are signed in to but not providers defined only in your OpenCode config file.

## 0.2.1

### Patch Changes

- 6982d40: Flow planning accepts a model answer that wraps its JSON in a sentence before or after it, which Claude models sometimes add.

## 0.2.0

### Minor Changes

- Flow can plan with Claude Code and OpenCode as well as Oh My Pi. The picker shows each agent Paseo reports as available, with its icon. Every model call runs the agent's CLI once with all tools, MCP servers, skills and saved sessions turned off: Claude Code with `--tools ""`, an empty `--strict-mcp-config` and no setting sources; OpenCode with a private agent whose tools are all disabled and permissions denied.
- The interface follows Paseo's design: its spacing, type, pill buttons, segmented tabs and filled inputs, with Monid blue as the accent and a lighter shade on dark themes. The Monid mark appears in the sidebar and screen header.
- Find a tool: catalog cards line up across a row and lead with the price per call, health badges are tinted by meaning, and endpoints Paseo can't quote explain why.
- Flow: a searchable model picker with maker icons, Saved Flows rows that open with one click, a shorter plan page (stages, step cards with their price and inputs, a closable result panel) and Plan again for expired plans.
- Skeletons replace loading text, shaped like the content that replaces them.

### Patch Changes

- Clicking a control no longer leaves a focus ring on it; the ring shows for keyboard focus only.
- Opening a step's input JSON no longer removes the divider above it.

## 0.1.0

### Minor Changes

- First release, listed in the Paseo plugin registry as `aniket-508/monid`.
- Find a tool: search the Monid catalog, inspect an endpoint's input schema and price, fill in its input and get a free quote.
- Approve and run a quote once, with a receipt showing the run status, result cards and the reported charge.
- Flow: plan a multi-step workflow with Oh My Pi in restricted mode, review its steps, bindings and combined estimate, and approve it with Run all.
- Free `monid_discover`, `monid_inspect` and `monid_quote` tools for agents launched with `--label monid/enabled=true`.
