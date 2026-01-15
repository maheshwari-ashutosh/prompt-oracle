import { editor, input } from '@inquirer/prompts';
import { promises as fs } from 'node:fs';

export interface PromptInputOptions {
  promptArg?: string;
  promptFlag?: string;
  promptFile?: string;
}

export async function readInitialPrompt(options: PromptInputOptions): Promise<string> {
  if (options.promptFlag) {
    return options.promptFlag.trim();
  }

  if (options.promptFile) {
    const content = await fs.readFile(options.promptFile, 'utf8');
    return content.trim();
  }

  if (options.promptArg) {
    return options.promptArg.trim();
  }

  if (!process.stdin.isTTY) {
    const stdin = await readStdin();
    if (stdin.trim().length > 0) {
      return stdin.trim();
    }
  }

  try {
    const content = await editor({
      message: 'Enter your prompt (editor will open):'
    });
    if (content.trim().length > 0) {
      return content.trim();
    }
  } catch {
    // Fall back to simple input prompt.
  }

  const fallback = await input({
    message: 'Enter your prompt:'
  });

  return fallback.trim();
}

async function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}
