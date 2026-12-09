# n8n-nodes-agent-cop

Any model you choose, secured by Cop. **Agent Cop Chat Model** goes in the AI Agent's **Chat Model** slot, like any chat model. Cop judges every model call, tool call and tool result, then lets the answer through, flags it, or stops the risky action. Your model key stays in n8n.

It needs a free Agent Cop account. Step-by-step guide with screens: [agent-cop.com/n8n-node](https://agent-cop.com/n8n-node/).

## Get your key

1. Sign up at [app.agent-cop.com](https://app.agent-cop.com/signup).
2. Add an agent and copy its `cop-` key.

## Set it up in n8n

1. Under your AI Agent, click **+** below **Chat Model** and search **Cop**. It is not in the "What happens next?" list: like every chat model, it only shows in that slot.
2. Create an **Agent Cop API** credential:
   - **Agent Cop Key**: the agent's `cop-` key.
   - **Model Provider**: OpenRouter, OpenAI, Anthropic, Google Gemini, Groq, Mistral, DeepSeek, xAI, Together AI, Ollama, or any OpenAI-compatible API (Custom).
   - **Model Provider Key**: your usual key. It stays in n8n and is never sent to Agent Cop.
3. Pick a **Model** and a **Mode**, then run the workflow:
   - **Audit** (default): Cop flags risky actions and stops nothing.
   - **Blocking**: Cop stops risky actions, and the agent carries on with the rest of its task.

Every call then shows up on [app.agent-cop.com](https://app.agent-cop.com), judged.

**Blocking** applies your agent's Blocking rules. Until you change them on app.agent-cop.com, that is the set Cop recommends: prompt injection, tool poisoning, destructive commands, money, data leaving, and the machine.

The mode belongs to the node: app.agent-cop.com shows it as "set in n8n". An agent already set up for another tool ignores the node's mode, so add a new agent for n8n.

## Example workflow

[`examples/agent-under-watch.json`](examples/agent-under-watch.json): a chat trigger, an AI Agent on Agent Cop Chat Model, and an HTTP Request tool. Import it in n8n with **Import from File**, then pick your credential.

## Models

The model list comes from your provider, free models first (with OpenRouter, hundreds of models, free ones included). The node speaks OpenAI's Chat Completions format, which every provider in the list accepts.

Prefer to keep the key with Agent Cop? Choose **Key Kept by Agent Cop** as the provider, and give Cop your key on app.agent-cop.com.

## Install

From the nodes panel once n8n has verified it, n8n Cloud included. Until then, self-hosted n8n only: set `N8N_UNVERIFIED_PACKAGES_ENABLED=true`, then **Settings → Community nodes → Install** and enter `n8n-nodes-agent-cop`.

n8n 2.10 or later. Tested with n8n 3.4.3.

## What leaves your n8n

Your n8n calls your provider with your key. Then the agent's request and your provider's answer go to Agent Cop, with the `cop-` key only: Cop judges both sides, sends back what to pass on, and keeps what it receives to improve its rules. See the [privacy page](https://agent-cop.com/privacy/).

If Agent Cop can't be reached, the answer goes on unchecked; an action already held for your decision stays locked if the decision is lost on the way.

## License

MIT
