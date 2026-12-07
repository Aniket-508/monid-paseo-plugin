---
"monid-paseo-plugin": patch
---

Planning a Flow with OpenCode no longer starts the MCP servers in your OpenCode configuration. OpenCode now plans with an empty configuration directory and a policy that removes every MCP server, so it can use providers you are signed in to but not providers defined only in your OpenCode config file.
