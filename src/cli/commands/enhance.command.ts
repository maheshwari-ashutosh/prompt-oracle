import { Command } from 'commander';
import { runEnhancement } from '../../application/prompt-enhancer.service.js';

export function enhanceCommand(): Command {
  const cmd = new Command('enhance');

  cmd
    .description('Enhance a prompt using an AI CLI tool')
    .argument('[prompt]', 'Initial prompt (if omitted, reads stdin/editor)')
    .option('-t, --target-model <model>', 'Target model the final prompt is for')
    .option('-e, --enhancer <tool>', 'Enhancer CLI tool (default from config)')
    .option('-m, --enhancer-model <model>', 'Enhancer CLI model (default from config)')
    .option('--strict', 'Strict mode (two-stage flow)')
    .option('--interactive', 'Interactive mode with checkpoints')
    .option('--no-copy', 'Do not copy the final prompt to clipboard')
    .option('--non-interactive', 'Exit if clarification is required')
    .option('--max-rounds <n>', 'Maximum clarification rounds', '3')
    .option('--prompt <text>', 'Provide prompt via flag (overrides argument)')
    .option('--prompt-file <path>', 'Read prompt from file')
    .option('--debug', 'Print debug details')
    .option('--trace <mode>', 'Write a human-readable trace log (concise|detailed)')
    .option('--trace-file <path>', 'Write trace log to a specific file path')
    .action(async (promptArg: string | undefined, options) => {
      await runEnhancement({
        promptArg,
        options,
      });
    });

  return cmd;
}
