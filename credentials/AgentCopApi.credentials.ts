import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

export class AgentCopApi implements ICredentialType {
	name = 'agentCopApi';

	displayName = 'Agent Cop API';

	icon: Icon = { light: 'file:../icons/agent-cop.svg', dark: 'file:../icons/agent-cop.dark.svg' };

	documentationUrl = 'https://github.com/agent-cop/n8n-nodes-agent-cop#get-your-key';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. cop-...',
			hint: 'From app.agent-cop.com: sign up, add an agent, copy its key',
		},
		{
			displayName: 'Base URL',
			name: 'url',
			type: 'string',
			default: 'https://app.agent-cop.com/v1',
			description: 'Change it only for Cop self-hosted',
		},
	];

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.url}}',
			url: '/models',
		},
	};

	async authenticate(
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		requestOptions.headers ??= {};
		requestOptions.headers['Authorization'] = `Bearer ${credentials.apiKey}`;
		return requestOptions;
	}
}
