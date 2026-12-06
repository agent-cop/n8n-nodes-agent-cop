# n8n-nodes-agent-cop

Any model you choose, secured by Cop. **Agent Cop Chat Model** goes in the AI Agent's **Chat Model** slot, like any chat model. Cop judges every model call, tool call and tool result, then lets the answer through, flags it, or stops the risky action.

It needs a free Agent Cop account.

## Get your key

1. Sign up at [app.agent-cop.com](https://app.agent-cop.com/signup).
2. Add an agent and give Cop your provider key (OpenAI, OpenRouter, Groq, or any OpenAI-compatible API). With OpenRouter, you can pick from hundreds of models, free ones included.
3. Copy the agent's `cop-` key.

## Set it up in n8n

1. Under your AI Agent, click **+** below **Chat Model** and search **Cop**. It is not in the "What happens next?" list: like every chat model, it only shows in that slot.
2. Create an **Agent Cop API** credential and paste the `cop-` key. Leave **Base URL** as it is, unless you run Cop self-hosted: then use your Cop's address, ending in `/v1`.
3. Choose the **Mode**, then run the workflow:
   - **Audit** (default): Cop flags risky actions and stops nothing.
   - **Blocking**: Cop stops risky actions, and the agent carries on with the rest of its task.

Every call then shows up on [app.agent-cop.com](https://app.agent-cop.com), judged.

**Blocking** applies your agent's Blocking rules. Until you change them on app.agent-cop.com, that is the set Cop recommends: prompt injection, tool poisoning, destructive commands, money, data leaving, and the machine.

The mode belongs to the node: app.agent-cop.com shows it as "set in n8n". An agent already set up for another tool ignores the node's mode, so add a new agent for n8n.

## Example workflow

[`examples/agent-under-watch.json`](examples/agent-under-watch.json): a chat trigger, an AI Agent on Agent Cop Chat Model, and an HTTP Request tool. Import it in n8n with **Import from File**, then pick your credential.

## Models

Cop forwards each call to the provider you gave it for the agent, in the OpenAI Chat Completions format. The model list comes from that provider, free models first. To use Claude, give Cop an OpenRouter key.

## Install

From the nodes panel once n8n has verified it, n8n Cloud included. Until then, self-hosted n8n only: set `N8N_UNVERIFIED_PACKAGES_ENABLED=true`, then **Settings → Community nodes → Install** and enter `n8n-nodes-agent-cop`.

n8n 2.10 or later. Tested with n8n 3.4.3.

## What leaves your n8n

The agent's requests and your provider's answers go to Agent Cop. Cop calls your provider with the key you gave it, judges both sides, and keeps what it receives to improve its rules. See the [privacy page](https://agent-cop.com/privacy/).

## License

MIT
