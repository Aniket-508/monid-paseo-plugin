![Monid for Paseo: every tool, a price first, your approval](assets/banner.png)

# Monid for Paseo

Search the [Monid catalog](https://monid.ai/tools), see what a call will cost, and run nothing until you approve it. Plan multi-step workflows with Claude Code, OpenCode or Oh My Pi. Requires Paseo 0.19.2 or later.

## Install

1. On the daemon host, install the Monid CLI and add an API key from the [Monid dashboard](https://app.monid.ai/access/api-keys):

   ```sh
   npm install -g @monid-ai/cli@0.2.0
   monid keys add
   ```

2. Enable plugins in **Paseo → Settings → Plugins**, then install Monid:

   ```sh
   paseo plugin add aniket-508/monid
   ```

3. Open **Monid** from the sidebar.

If the CLI isn't on the daemon's PATH, set `MONID_CLI_PATH` to its full path before starting the daemon.

## Find a tool

![Find a tool: catalog results with price per call, health and typical run time](assets/catalog.png)

Search by task or provider, open a tool, fill in its input and create a free quote. **Approve and run** sends that exact input once and shows the result and the reported charge. Tools without a fixed per-call price can be inspected but not run.

Agents launched with `--label monid/enabled=true` can search and quote tools too; the quote appears in their conversation for you to approve.

## Flow

![Planning a Flow with Claude](assets/flow-planner.png)

Describe a task with several steps, pick a planning agent and model, and select **Plan Flow**. The agent runs with every tool turned off, so it can only read the catalog results the plugin gives it.

![A planned Flow: two parallel searches with their inputs and a result](assets/flow-board.png)

Review each step's tool, inputs and price, then select **Run all**. Steps in the same stage run in parallel; later stages use earlier results. Saved Flows keep every plan and its results.

## Good to know

- Quotes are estimates, not spending caps. Approved calls charge your Monid workspace.
- Quoted inputs and receipts are stored on the daemon host. Use **Hide IDs** before recording your screen.

MIT, see [LICENSE](LICENSE). An independent integration, not affiliated with Paseo or Monid; the Monid mark belongs to Monid.
