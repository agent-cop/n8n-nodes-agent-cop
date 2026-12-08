import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

const COP_URL = 'https://app.agent-cop.com/v1';

const trim = (url: string) => url.trim().replace(/\/+$/, '');

export class AgentCopApi implements ICredentialType {
	name = 'agentCopApi';

	displayName = 'Agent Cop API';

	icon: Icon = { light: 'file:../icons/agent-cop.svg', dark: 'file:../icons/agent-cop.dark.svg' };

	documentationUrl = 'https://github.com/agent-cop/n8n-nodes-agent-cop#get-your-key';

	properties: INodeProperties[] = [
		{
			displayName:
				'Needs a free Agent Cop account: <a href="https://app.agent-cop.com/signup" target="_blank">sign up</a>, add an agent, then paste its key below. Your model key stays in n8n.',
			name: 'notice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'Agent Cop Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. cop-...',
			hint: 'Starts with cop-',
		},
		{
			displayName: 'Model Provider',
			name: 'provider',
			type: 'options',
			default: 'openrouter',
			options: [
				{ name: 'Anthropic', value: 'anthropic' },
				{ name: 'Custom (OpenAI-Compatible)', value: 'custom' },
				{ name: 'DeepSeek', value: 'deepseek' },
				{ name: 'Google Gemini', value: 'gemini' },
				{ name: 'Groq', value: 'groq' },
				{
					name: 'Key Kept by Agent Cop',
					value: 'agentcop',
					description: 'Cop calls your model with the key you gave it on app.agent-cop.com',
				},
				{ name: 'Mistral', value: 'mistral' },
				{ name: 'Ollama', value: 'ollama' },
				{ name: 'OpenAI', value: 'openai' },
				{ name: 'OpenRouter', value: 'openrouter' },
				{ name: 'Together AI', value: 'together' },
				{ name: 'xAI', value: 'xai' },
			],
		},
		{
			displayName: 'Model Provider Key',
			name: 'providerApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			hint: 'Stays in n8n: never sent to Agent Cop',
			displayOptions: { hide: { provider: ['agentcop'] } },
		},
		{
			displayName: 'Model Provider URL',
			name: 'providerUrl',
			type: 'string',
			default: '',
			placeholder: 'e.g. http://localhost:11434/v1',
			description: 'The address of an OpenAI-compatible API, ending in /v1',
			displayOptions: { show: { provider: ['custom', 'ollama'] } },
		},
		{
			displayName: 'Agent Cop URL',
			name: 'url',
			type: 'string',
			default: COP_URL,
			description: 'Change it only for Cop self-hosted',
		},
	];

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.url}}',
			url: '/cop/status',
		},
	};

	/** The cop- key goes to Agent Cop only, the provider key to the provider only. */
	async authenticate(
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		requestOptions.headers ??= {};
		const cop = trim(String(credentials.url || COP_URL));
		const url = trim(String(requestOptions.baseURL ?? '') + String(requestOptions.url ?? ''));
		if (url === cop || url.startsWith(cop + '/')) {
			requestOptions.headers['Authorization'] = `Bearer ${credentials.apiKey}`;
			return requestOptions;
		}
		const key = String(credentials.providerApiKey || '');
		if (key) {
			requestOptions.headers['Authorization'] = `Bearer ${key}`;
			if (credentials.provider === 'anthropic') {
				requestOptions.headers['x-api-key'] = key;
				requestOptions.headers['anthropic-version'] = '2023-06-01';
			}
		}
		return requestOptions;
	}
}
