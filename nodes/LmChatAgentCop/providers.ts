// The model providers the node can call itself, the provider key staying in n8n. All of them take OpenAI's Chat
// Completions format at this address. "agentcop" is the 1.7.4 way: Cop calls the provider with the key it keeps.

export type ProviderId =
	| 'openrouter'
	| 'openai'
	| 'anthropic'
	| 'gemini'
	| 'groq'
	| 'mistral'
	| 'deepseek'
	| 'xai'
	| 'together'
	| 'ollama'
	| 'custom'
	| 'agentcop';

export const PROVIDER_URLS: Record<string, string> = {
	openrouter: 'https://openrouter.ai/api/v1',
	openai: 'https://api.openai.com/v1',
	anthropic: 'https://api.anthropic.com/v1',
	gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
	groq: 'https://api.groq.com/openai/v1',
	mistral: 'https://api.mistral.ai/v1',
	deepseek: 'https://api.deepseek.com/v1',
	xai: 'https://api.x.ai/v1',
	together: 'https://api.together.xyz/v1',
	ollama: 'http://localhost:11434/v1',
};

export const COP_URL = 'https://app.agent-cop.com/v1';

const trim = (url: string) => url.trim().replace(/\/+$/, '');

/** The address of the provider's API for these credentials. */
export function providerUrl(credentials: Record<string, unknown>): string {
	const provider = String(credentials.provider || 'openrouter');
	if (provider === 'agentcop') return copUrl(credentials);
	if (provider === 'custom' || provider === 'ollama') {
		return trim(String(credentials.providerUrl || PROVIDER_URLS[provider] || ''));
	}
	return PROVIDER_URLS[provider] ?? PROVIDER_URLS.openrouter;
}

export function copUrl(credentials: Record<string, unknown>): string {
	return trim(String(credentials.url || COP_URL));
}

/** True when this request goes to Agent Cop, which takes the cop- key; anything else goes to the provider. */
export function goesToCop(credentials: Record<string, unknown>, url: string): boolean {
	const cop = copUrl(credentials);
	return url === cop || url.startsWith(cop + '/');
}
