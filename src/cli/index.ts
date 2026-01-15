#!/usr/bin/env node
import { Command } from 'commander';
import { enhanceCommand } from './commands/enhance.command.js';
import { configCommand } from './commands/config.command.js';
import { modelsCommand } from './commands/models.command.js';
import { dashboardCommand } from './commands/dashboard.command.js';
import { style } from '../shared/utils/terminal-style.js';

const program = new Command();

program
  .name('po')
  .description('Enhance prompts using AI CLI tools')
  .version('0.1.0');

program.addCommand(enhanceCommand());
program.addCommand(configCommand());
program.addCommand(modelsCommand());
program.addCommand(dashboardCommand());

program.parseAsync(process.argv).catch((err) => {
  // Last-resort error handler for unexpected failures.
  console.error(style.error(err?.message ?? String(err)));
  process.exitCode = 1;
});
