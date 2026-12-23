# Changelog

## 1.9.0

- Agent Cop starts its checks while your provider answers: the node sends the request to Agent Cop at the same time as to your provider, so a blocked answer comes back sooner. Never in the way: if that early copy fails, nothing changes.

## 1.8.1

- Node codex file: only the fields n8n supports.

## 1.8.0

- Your model key stays in n8n: pick your provider in the Agent Cop credential (OpenRouter, OpenAI, Anthropic, Google Gemini, Groq, Mistral, DeepSeek, xAI, Together AI, Ollama, or any OpenAI-compatible API) and paste your key there. The node calls your provider, then Agent Cop judges the request and the answer.
- "Key Kept by Agent Cop" keeps the 1.7.4 way.
- The model list comes from your provider.

## 1.7.4

- The credential says an Agent Cop account is needed, with a sign-up link.
- Shorter node description: any model you choose, secured by Cop.
- Free models first in the model list.
- README: where to add the node (the AI Agent's Chat Model slot) and how to install it before n8n verifies it.

## 0.1.0

- Agent Cop Chat Model: a chat model for the AI Agent, judged by Cop, in Audit or Blocking.
