import {
	BaseChatModel,
	getParametersJsonSchema,
	type ChatModelConfig,
	type FinishReason,
	type GenerateResult,
	type Message,
	type MessageContent,
	type StreamChunk,
	type TokenUsage,
} from '@n8n/ai-node-sdk';

// The provider key stays in n8n: the node calls the provider itself, then sends the request and the provider's answer to
// Agent Cop's /v1/cop/judge, the same contract as the public relay (github.com/agent-cop/cop). Agent Cop sends back the
// answer to pass on, with the blocked actions taken out, and sometimes what to ask the model again so the agent carries
// on with the rest of its task. The request also goes to Agent Cop's /v1/cop/presend as it goes to the provider, so
// Agent Cop's checks start while the provider answers (1.9.0, as relay 0.5.0).

const CONTINUE_MAX = 2; // times the model is asked again after Agent Cop blocked every action of an answer
const HELD_AFTER = 20_000; // ms: a judgement lost after this long was an action held for its owner, never let through

type Json = Record<string, unknown>;

export type Reply = { status: number; body: unknown };

export interface CopModelSettings extends ChatModelConfig {
	providerUrl: string;
	copUrl: string;
	mode: string;
	client: string;
	/** Sends one request with the credential's key for that address (the cop- key for Agent Cop only). */
	send: (url: string, body: Json, timeout: number) => Promise<Reply>;
	/** Makes the message the workflow shows when something must be fixed. */
	fail: (message: string) => Error;
}

type OpenAIMessage = {
	role: string;
	content?: unknown;
	tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
	tool_call_id?: string;
};

type OpenAIAnswer = {
	id?: string;
	model?: string;
	choices?: Array<{ message?: OpenAIMessage; finish_reason?: string }>;
	usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
	error?: { message?: string } | string;
};

type Verdict = { response?: OpenAIAnswer; continue?: { messages?: OpenAIMessage[]; note?: string } };

const text = (parts: MessageContent[]) =>
	parts
		.filter((p) => p.type === 'text')
		.map((p) => (p as { text: string }).text)
		.join('');

function userContent(parts: MessageContent[]): unknown {
	const files = parts.filter((p) => p.type === 'file');
	if (!files.length) return text(parts);
	const out: Json[] = [];
	for (const p of parts) {
		if (p.type === 'text') out.push({ type: 'text', text: p.text });
		if (p.type === 'file' && typeof p.data === 'string' && (p.mediaType ?? '').startsWith('image/')) {
			const url = p.data.startsWith('data:') || p.data.startsWith('http') ? p.data : `data:${p.mediaType};base64,${p.data}`;
			out.push({ type: 'image_url', image_url: { url } });
		}
	}
	return out;
}

/** n8n's messages in OpenAI's Chat Completions format. */
export function toOpenAI(messages: Message[]): OpenAIMessage[] {
	const out: OpenAIMessage[] = [];
	for (const m of messages) {
		if (m.role === 'system') out.push({ role: 'system', content: text(m.content) });
		else if (m.role === 'user') out.push({ role: 'user', content: userContent(m.content) });
		else if (m.role === 'assistant') {
			const calls = m.content
				.filter((p) => p.type === 'tool-call')
				.map((p, i) => {
					const c = p as { toolCallId?: string; toolName: string; input: string };
					return {
						id: c.toolCallId || `call_${i}`,
						type: 'function' as const,
						function: { name: c.toolName, arguments: c.input || '{}' },
					};
				});
			const msg: OpenAIMessage = { role: 'assistant', content: text(m.content) || null };
			if (calls.length) msg.tool_calls = calls;
			out.push(msg);
		} else if (m.role === 'tool') {
			for (const p of m.content) {
				if (p.type !== 'tool-result') continue;
				const result = typeof p.result === 'string' ? p.result : JSON.stringify(p.result);
				out.push({ role: 'tool', tool_call_id: p.toolCallId, content: result });
			}
		}
	}
	return out;
}

const FINISH: Record<string, FinishReason> = {
	stop: 'stop',
	tool_calls: 'tool-calls',
	function_call: 'tool-calls',
	length: 'length',
	content_filter: 'content-filter',
};

/** An OpenAI answer as n8n's message. */
export function fromOpenAI(answer: OpenAIAnswer): GenerateResult {
	const choice = answer.choices?.[0] ?? {};
	const msg = choice.message ?? { role: 'assistant' };
	const content: MessageContent[] = [];
	for (const call of msg.tool_calls ?? []) {
		content.push({
			type: 'tool-call',
			toolCallId: call.id,
			toolName: call.function?.name ?? '',
			input: call.function?.arguments || '{}',
		});
	}
	const said = typeof msg.content === 'string' ? msg.content : '';
	content.push({ type: 'text', text: said });
	const u = answer.usage;
	const usage: TokenUsage | undefined = u
		? {
				promptTokens: u.prompt_tokens ?? 0,
				completionTokens: u.completion_tokens ?? 0,
				totalTokens: u.total_tokens ?? 0,
			}
		: undefined;
	return {
		id: answer.id,
		finishReason: FINISH[choice.finish_reason ?? ''] ?? (msg.tool_calls?.length ? 'tool-calls' : 'stop'),
		usage,
		message: { role: 'assistant', content, id: answer.id },
		rawResponse: answer,
		providerMetadata: { model_provider: 'agent-cop', model: answer.model },
	};
}

function withNote(answer: OpenAIAnswer, note: string): OpenAIAnswer {
	if (!note) return answer;
	return {
		...answer,
		choices: (answer.choices ?? []).map((c) => {
			const before = typeof c.message?.content === 'string' ? c.message.content : '';
			return { ...c, message: { role: 'assistant', ...c.message, content: note + (before ? '\n\n' + before : '') } };
		}),
	};
}

/** Agent Cop's decision was lost after a hold: the actions stay locked, the rest of the answer goes on. */
function locked(answer: OpenAIAnswer): OpenAIAnswer {
	const tools = (answer.choices ?? []).flatMap((c) => (c.message?.tool_calls ?? []).map((t) => t.function?.name));
	if (!tools.length) return answer;
	const note = `Cop held ${[...new Set(tools)].sort().join(', ')} and got no decision, so it kept it locked.`;
	return {
		...answer,
		choices: (answer.choices ?? []).map((c) => {
			const rest: OpenAIMessage = { ...(c.message ?? { role: 'assistant' }) };
			delete rest.tool_calls;
			const before = typeof rest.content === 'string' ? rest.content : '';
			return { ...c, finish_reason: 'stop', message: { ...rest, role: 'assistant', content: note + (before ? '\n\n' + before : '') } };
		}),
	};
}

function why(body: unknown): string {
	const b = body as OpenAIAnswer & { message?: string };
	const e = b?.error;
	return (typeof e === 'string' ? e : e?.message) || b?.message || '';
}

export class AgentCopChatModel extends BaseChatModel<ChatModelConfig> {
	constructor(
		modelId: string,
		private settings: CopModelSettings,
	) {
		super('agent-cop', modelId, {
			temperature: settings.temperature,
			maxTokens: settings.maxTokens,
			topP: settings.topP,
			stopSequences: settings.stopSequences,
		});
	}

	private body(messages: Message[], config?: ChatModelConfig): Json {
		const merged = this.mergeConfig(config);
		const tools = this.tools
			.filter((t) => t.type === 'function')
			.map((t) => ({
				type: 'function',
				function: { name: t.name, description: t.description ?? '', parameters: getParametersJsonSchema(t) },
			}));
		const body: Json = { model: this.modelId, messages: toOpenAI(messages) };
		if (tools.length) body.tools = tools;
		if (merged.temperature !== undefined) body.temperature = merged.temperature;
		if (merged.maxTokens) body.max_tokens = merged.maxTokens;
		if (merged.topP !== undefined) body.top_p = merged.topP;
		if (merged.stopSequences?.length) body.stop = merged.stopSequences;
		return body;
	}

	private async callProvider(body: Json): Promise<OpenAIAnswer> {
		const s = this.settings;
		const tries = Math.max(0, s.maxRetries ?? 2) + 1;
		let last: Reply = { status: 0, body: {} };
		for (let i = 0; i < tries; i++) {
			try {
				last = await s.send(`${s.providerUrl}/chat/completions`, body, s.timeout ?? 120_000);
			} catch (e) {
				last = { status: 0, body: { error: (e as Error).message } };
			}
			if (last.status === 200) return last.body as OpenAIAnswer;
			if (last.status && last.status !== 429 && last.status < 500) break;
		}
		const said = why(last.body);
		if (last.status === 401 || last.status === 403) {
			throw s.fail(`Your model provider refused the key${said ? ` (${said})` : ''}. Check the model provider key in the Agent Cop credential.`);
		}
		if (last.status === 404) {
			throw s.fail(`Your model provider doesn't know this model${said ? ` (${said})` : ''}. Pick one from the list.`);
		}
		throw s.fail(`Your model provider didn't answer${last.status ? ` (${last.status})` : ''}${said ? `: ${said}` : ''}. Try again in a moment.`);
	}

	/** The request goes to Agent Cop as it goes to the provider: its checks start now. Never in the way: not awaited, and a
	 * failure here changes nothing, the judge decides. */
	private presend(request: Json): void {
		const s = this.settings;
		s.send(`${s.copUrl}/cop/presend`, { format: 'openai', request }, 5_000).catch(() => undefined);
	}

	private async judge(request: Json, answer: OpenAIAnswer): Promise<Verdict | 'unchecked'> {
		const s = this.settings;
		let reply: Reply;
		try {
			reply = await s.send(`${s.copUrl}/cop/judge`, { format: 'openai', request, response: answer }, 600_000);
		} catch {
			return 'unchecked';
		}
		if (reply.status === 200) return reply.body as Verdict;
		if (reply.status === 401) {
			throw s.fail("Agent Cop doesn't know this key. Copy your agent's key from app.agent-cop.com into the Agent Cop credential.");
		}
		return 'unchecked';
	}

	async generate(messages: Message[], config?: ChatModelConfig): Promise<GenerateResult> {
		let sent = this.body(messages, config);
		this.presend(sent);
		const answer = await this.callProvider(sent);
		const t0 = Date.now();
		let verdict = await this.judge(sent, answer);
		if (verdict === 'unchecked') {
			// Agent Cop unreachable or over a limit: the answer goes on unchecked, as with the public relay; a decision lost
			// after a hold keeps the actions locked
			return fromOpenAI(Date.now() - t0 < HELD_AFTER ? answer : locked(answer));
		}
		let out = verdict.response ?? answer;
		for (let tries = 0; tries < CONTINUE_MAX && verdict.continue; tries++) {
			const cont: { messages?: OpenAIMessage[]; note?: string } = verdict.continue;
			sent = { ...sent, messages: [...(sent.messages as OpenAIMessage[]), ...(cont.messages ?? [])] };
			let again: OpenAIAnswer;
			try {
				again = await this.callProvider(sent);
			} catch {
				break;
			}
			const next = await this.judge(sent, again);
			if (next === 'unchecked') break;
			verdict = next;
			out = withNote(next.response ?? again, String(cont.note ?? ''));
		}
		return fromOpenAI(out);
	}

	/** Agent Cop judges a whole answer, so it comes in one piece. */
	async *stream(messages: Message[], config?: ChatModelConfig): AsyncIterable<StreamChunk> {
		const result = await this.generate(messages, config);
		for (const part of result.message.content) {
			if (part.type === 'tool-call') {
				yield { type: 'tool-call-delta', id: part.toolCallId, name: part.toolName, argumentsDelta: part.input };
			} else if (part.type === 'text' && part.text) {
				yield { type: 'text-delta', delta: part.text };
			}
		}
		yield { type: 'finish', finishReason: result.finishReason ?? 'stop', usage: result.usage };
	}
}
