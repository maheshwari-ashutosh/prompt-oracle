import { Command } from 'commander';
import { listModels } from '../../application/models.service.js';

export function modelsCommand(): Command {
  const cmd = new Command('models');

  cmd
    .description('List available enhancer CLI models')
    .action(() => {
      const models = listModels();
      for (const model of models) {
        console.log(model);
      }
    });

  return cmd;
}
