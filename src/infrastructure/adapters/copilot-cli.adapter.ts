import type { IAiCliAdapter, AiPromptRequest, AiCliResponse } from '../../domain/interfaces/ai-cli-adapter.interface.js';
import type { IProcessExecutor } from '../process/process.executor.js';

export interface CopilotCliConfig {
  commandTemplate: string;
  continueTemplate?: string;
  supportsConversation: boolean;
  conversationIdRegex?: string;
}

export class CopilotCliAdapter implements IAiCliAdapter {
  readonly name = 'copilot';
  readonly supportsConversation: boolean;

  constructor(
    private readonly processExecutor: IProcessExecutor,
    private readonly config: CopilotCliConfig
  ) {
    this.supportsConversation = config.supportsConversation;
  }

  async isAvailable(): Promise<boolean> {
    const token = this.config.commandTemplate.trim().split(/\s+/)[0];
    if (!token) {
      return false;
    }
    const result = await this.processExecutor.run(`command -v ${token}`);
    return result.exitCode === 0;
  }

  async sendPrompt(request: AiPromptRequest): Promise<AiCliResponse> {
    const command = buildCommand(this.config.commandTemplate, request);
    const usesStdin = !this.config.commandTemplate.includes('{{prompt}}');
    const result = await this.processExecutor.run(command, {
      input: usesStdin ? request.prompt : undefined
    });

    return {
      conversationId: extractConversationId(result.stdout + result.stderr, this.config.conversationIdRegex),
      command,
      rawOutput: result.stdout || result.stderr,
      exitCode: result.exitCode
    };
  }

  async continueConversation(conversationId: string, request: AiPromptRequest): Promise<AiCliResponse> {
    const template = this.config.continueTemplate ?? this.config.commandTemplate;
    const command = buildCommand(template, { ...request, conversationId });
    const usesStdin = !template.includes('{{prompt}}');
    const result = await this.processExecutor.run(command, {
      input: usesStdin ? request.prompt : undefined
    });

    return {
      conversationId: extractConversationId(result.stdout + result.stderr, this.config.conversationIdRegex) ?? conversationId,
      command,
      rawOutput: result.stdout || result.stderr,
      exitCode: result.exitCode
    };
  }
}

function buildCommand(template: string, request: AiPromptRequest): string {
  const values: Record<string, string> = {
    prompt: shellEscape(request.prompt),
    model: shellEscape(request.model),
    systemPrompt: shellEscape(request.systemPrompt ?? ''),
    conversationId: shellEscape(request.conversationId ?? '')
  };

  return template.replace(/{{\s*(\w+)\s*}}/g, (_match, key) => values[key] ?? '');
}

function extractConversationId(output: string, regexString?: string): string | undefined {
  if (!regexString) {
    return undefined;
  }
  try {
    const regex = new RegExp(regexString);
    const match = regex.exec(output);
    return match?.[1] ?? undefined;
  } catch {
    return undefined;
  }
}

function shellEscape(value: string): string {
  if (value.length === 0) {
    return "''";
  }
  // Wrap in single quotes and escape existing single quotes.
  return `'${value.replace(/'/g, `'\"'\"'`)}'`;
}
