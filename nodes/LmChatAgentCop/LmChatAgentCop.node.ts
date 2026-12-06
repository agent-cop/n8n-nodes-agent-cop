import type {
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodeType,
	INodeTypeDescription,
	ISupplyDataFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { supplyModel } from '@n8n/ai-node-sdk';

const CLIENT = 'n8n';

// Free models first: OpenRouter names them "...:free".
const isFree = (id: string) => /:free$/i.test(id);

type Options = {
	temperature?: number;
	maxTokens?: number;
	timeout?: number;
	maxRetries?: number;
};

async function getModels(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const credentials = await this.getCredentials('agentCopApi');
	const base = String(credentials.url || 'https://app.agent-cop.com/v1').replace(/\/+$/, '');
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'agentCopApi', {
		method: 'GET',
		url: `${base}/models`,
		json: true,
	})) as { data?: Array<{ id?: string }> };
	const ids = (response.data ?? [])
		.map((model) => model.id)
		.filter((id): id is string => typeof id === 'string' && id.length > 0)
		.filter((id) => !filter || id.toLowerCase().includes(filter.toLowerCase()))
		.sort((a, b) => Number(!isFree(a)) - Number(!isFree(b)) || a.localeCompare(b));
	return { results: ids.map((id) => ({ name: id, value: id })) };
}

export class LmChatAgentCop implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Agent Cop Chat Model',
		name: 'lmChatAgentCop',
		icon: { light: 'file:../../icons/agent-cop.svg', dark: 'file:../../icons/agent-cop.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{$parameter["mode"] === "blocking" ? "Blocking" : "Audit"}}',
		description: 'Any model you choose, secured by Cop',
		defaults: {
			name: 'Agent Cop Chat Model',
		},
		codex: {
			categories: ['AI'],
			subcategories: {
				AI: ['Language Models', 'Root Nodes'],
				'Language Models': ['Chat Models (Recommended)'],
			},
			resources: {
				primaryDocumentation: [{ url: 'https://github.com/agent-cop/n8n-nodes-agent-cop#readme' }],
			},
		},
		inputs: [],
		outputs: [NodeConnectionTypes.AiLanguageModel],
		outputNames: ['Model'],
		credentials: [
			{
				name: 'agentCopApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Mode',
				name: 'mode',
				type: 'options',
				options: [
					{
						name: 'Audit',
						value: 'audit',
						description: 'Cop flags risky actions and stops nothing',
					},
					{
						name: 'Blocking',
						value: 'blocking',
						description: 'Cop stops risky actions and the agent carries on with the rest',
					},
				],
				default: 'audit',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'resourceLocator',
				default: { mode: 'list', value: 'gpt-4.1-mini' },
				required: true,
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'getModels',
							searchable: true,
						},
					},
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
						placeholder: 'e.g. gpt-4.1-mini',
					},
				],
				description: "A model of the provider you gave Cop for this agent",
			},
			{
				displayName: 'Options',
				name: 'options',
				placeholder: 'Add Option',
				type: 'collection',
				default: {},
				options: [
					{
						displayName: 'Max Retries',
						name: 'maxRetries',
						type: 'number',
						default: 2,
						typeOptions: { minValue: 0 },
					},
					{
						displayName: 'Maximum Number of Tokens',
						name: 'maxTokens',
						type: 'number',
						default: -1,
						description: 'The most tokens the answer may use. -1 leaves it to the model.',
					},
					{
						displayName: 'Sampling Temperature',
						name: 'temperature',
						type: 'number',
						default: 0.7,
						typeOptions: { maxValue: 2, minValue: 0, numberPrecision: 1 },
						description: 'Lower is more focused and repeatable, higher is more varied',
					},
					{
						displayName: 'Timeout',
						name: 'timeout',
						type: 'number',
						default: 120000,
						description: 'How long to wait for an answer, in milliseconds',
					},
				],
			},
		],
	};

	methods = {
		listSearch: {
			getModels,
		},
	};

	async supplyData(this: ISupplyDataFunctions, itemIndex: number) {
		const credentials = await this.getCredentials('agentCopApi');
		const mode = this.getNodeParameter('mode', itemIndex, 'audit') as string;
		const model = this.getNodeParameter('model', itemIndex, '', { extractValue: true }) as string;
		const options = this.getNodeParameter('options', itemIndex, {}) as Options;

		return supplyModel(this, {
			type: 'openai',
			baseUrl: String(credentials.url || 'https://app.agent-cop.com/v1').replace(/\/+$/, ''),
			apiKey: credentials.apiKey as string,
			model,
			useResponsesApi: false,
			defaultHeaders: { 'X-Cop-Mode': mode, 'X-Cop-Client': CLIENT },
			temperature: options.temperature,
			maxTokens: options.maxTokens !== undefined && options.maxTokens > 0 ? options.maxTokens : undefined,
			timeout: options.timeout ?? 120000,
			maxRetries: options.maxRetries ?? 2,
		});
	}
}
