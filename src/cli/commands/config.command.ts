import { Command } from 'commander';
import { runConfigCommand } from '../../application/config.service.js';

export function configCommand(): Command {
  const cmd = new Command('config');

  cmd
    .description('Manage configuration')
    .option('--set <key=value>', 'Set a configuration value')
    .option('--get <key>', 'Get a configuration value')
    .option('--list', 'List configuration')
    .option('--init', 'Initialize config file')
    .action(async (options) => {
      await runConfigCommand(options);
    });

  return cmd;
}
