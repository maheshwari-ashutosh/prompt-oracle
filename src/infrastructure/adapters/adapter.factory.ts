import type { IAiCliAdapter } from '../../domain/interfaces/ai-cli-adapter.interface.js';
import type { AppConfig } from '../config/config.schema.js';
import { CopilotCliAdapter } from './copilot-cli.adapter.js';
import { ProcessExecutor } from '../process/process.executor.js';

export function createAdapter(name: string, config: AppConfig): IAiCliAdapter {
  const executor = new ProcessExecutor();

  if (name === 'copilot') {
    const copilotConfig = config.adapters.copilot ?? {
      commandTemplate: 'copilot -p {{prompt}} --model {{model}} --silent',
      supportsConversation: false
    };

    return new CopilotCliAdapter(executor, {
      commandTemplate: copilotConfig.commandTemplate,
      continueTemplate: copilotConfig.continueTemplate,
      supportsConversation: copilotConfig.supportsConversation ?? false,
      conversationIdRegex: copilotConfig.conversationIdRegex
    });
  }

  throw new Error(`Unknown enhancer tool: ${name}`);
}
