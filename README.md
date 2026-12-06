# Monid for Paseo

A community plugin for browsing the [Monid catalog](https://monid.ai/tools), reviewing estimated costs, and approving individual calls or multi-step workflows in Paseo. Requires Paseo 0.19.2 or later.

![A Monid Flow in Paseo: two parallel TinyFish searches with their inputs and the first step's result](assets/flow-board.png)

[Find a tool](assets/catalog.png) · [Plan a Flow](assets/flow-planner.png)

## Install and connect

1. On the **daemon host**, install the pinned CLI and add a workspace API key from the [Monid dashboard](https://app.monid.ai/access/api-keys) in your own terminal:

   ```sh
   npm install -g @monid-ai/cli@0.2.0
   monid keys add
   ```

2. Enable plugins for the host in **Paseo → Settings → Plugins**, then install the reviewed listing from the Paseo plugin registry:

   ```sh
   paseo plugin add aniket-508/monid
   ```

   To follow `main` instead, install from Git with `paseo plugin add git:Aniket-508/monid-paseo-plugin`. To develop locally, use `paseo plugin install /absolute/path/to/monid-paseo-plugin`.

3. Allow this plugin in the Paseo app and open **Monid** from the sidebar.

The CLI needs to be on the daemon's PATH. For a custom installation, set `MONID_CLI_PATH` to its absolute executable path in the daemon's environment before starting it. The app does not collect API keys; the CLI reads its own login.

## Quote and run

Open **Find a tool** and search the catalog. Cards show published pricing, health, and typical run time when Monid reports them. Select a tool and fill in the form; switch to **Raw JSON** for advanced inputs (`body`, `queryParams`, and/or `pathParams`). **Create quote** is free. Only fixed per-call pricing is supported for execution; other endpoints can still be inspected.

**Approve and run** submits the saved input once. Quotes expire after 30 minutes. A changed estimate or Monid workspace requires a fresh quote. The receipt shows the Monid run ID, status, result, and actual charge when reported. If submission can't be confirmed, check Monid run history before trying again; the plugin will not retry it automatically.

Recognized results render as cards in the receipt and in chat. You can still inspect the original output as JSON. When recording a quote or receipt, hide workspace names and run IDs using its privacy control; the approval price and result contents remain visible.

For a supported agent, opt in at launch with `--label monid/enabled=true` (for example, `paseo run --label monid/enabled=true "Use Monid to find and quote a tool for my task"`). The agent can call the free `monid_discover`, `monid_inspect`, and `monid_quote` tools. The quote appears in its conversation for you to approve. No paid tool is exposed to the agent by this plugin.

## Flow

Open **Monid → Flow**, choose a planning agent and model, and describe a task with two or more steps. Flow can plan with Oh My Pi (19.4.1 or later), Claude Code, or OpenCode when the agent is available in Paseo and its CLI is on the daemon PATH. Each model call runs the agent's CLI once with every built-in tool, MCP server, skill, and saved session turned off, so the model can only answer. The plugin performs free Monid catalog searches and inspections between model calls. Your model provider’s normal usage may apply. Review the inputs, bindings, and combined estimate before selecting **Run all**.

Independent steps in a stage run in parallel. A later stage waits for the earlier results it is wired to; if the upstream step or binding fails, it will not make an unapproved substitute run. Open **Result** on a step to see its output. **Saved Flows** reopens earlier plans and receipts, and an expired plan offers **Plan again** with the same task. If Paseo stops tracking an approved Flow, check the existing receipts and Monid run history; nothing is automatically resubmitted.

Each step lists its inputs, including values passed from an earlier step; open **JSON** to see the complete request before approving. Use **Receipt** to inspect run IDs and **Hide IDs** before recording. Prompts and inputs remain visible, and result details require an extra reveal while identifiers are hidden.

## Pricing and privacy

- Monid quotes are estimates, not provider-enforced spending caps. Approved requests are sent to Monid and its tool provider and can charge your prepaid Monid workspace.
- The daemon stores the exact quoted inputs and run receipts under `$PASEO_HOME/plugin-data/monid`. Only enter inputs you're comfortable keeping on that host.
- Result links open only when selected. Showing a remote media preview makes a request to the provider's URL from the app.
- Paseo plugins are trusted code. This approval gate covers runs submitted through this plugin, not an agent's independent Monid access.

## Development

```sh
npm ci
npm run typecheck
npm test
paseo plugin reload monid
```

## Releasing

Versions follow [Semantic Versioning](https://semver.org/); before 1.0, fixes are patch releases (0.2.x) and new features or behavior changes are minor releases (0.3.0). Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

1. Move the `Unreleased` entries in `CHANGELOG.md` under the new version and date, and set the same version in `package.json`.
2. Refresh the screenshots in `assets/` if the interface changed. Capture them in English with sample data, and crop or redact account details, workspace names, run IDs, and private inputs. The first image in `media` is the listing thumbnail.
3. Run `npm run typecheck` and `npm test`, commit, and tag the commit `vX.Y.Z`. Push `main` and the tag, then publish a GitHub release from the tag with the changelog entry.
4. On a test host, install the tag with `paseo plugin add git:Aniket-508/monid-paseo-plugin --ref vX.Y.Z` and check that it reaches `running`.
5. Git listings do not update on their own. Open a [registry submission](https://github.com/getpaseo/plugins/issues/new?template=submit-plugin.yml) titled `Update Monid to vX.Y.Z` with the tag URL, the commit, the categories **Orchestration** and **Utils**, and what changed since the last listed version, including any change to data access.

This is an independent integration, not affiliated with Paseo or Monid. MIT; see [LICENSE](LICENSE).

The [Monid icon](https://monid.ai/android-icon-192x192.png) identifies the service and is not part of the plugin's MIT license.
