import { Command } from 'commander';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { execa } from 'execa';
import { style } from '../../shared/utils/terminal-style.js';

export function dashboardCommand(): Command {
  const cmd = new Command('dashboard');

  cmd
    .description('Launch the prompt dashboard')
    .option('--port <port>', 'Dashboard dev server port', '5174')
    .option('--host <host>', 'Dashboard dev server host', '127.0.0.1')
    .option('--no-open', 'Do not open a browser automatically')
    .action(async (options) => {
      const port = options.port;
      const host = options.host;
      const open = options.open !== false;

      const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
      const dashboardDir = path.join(rootDir, 'dashboard');
      const pkgPath = path.join(dashboardDir, 'package.json');

      if (!fs.existsSync(pkgPath)) {
        throw new Error(`Dashboard not found at ${dashboardDir}`);
      }

      const nodeModulesPath = path.join(dashboardDir, 'node_modules');
      if (!fs.existsSync(nodeModulesPath)) {
        console.log(style.warn('Dashboard dependencies are not installed.'));
        console.log(style.info(`Run: npm --prefix ${dashboardDir} install`));
        return;
      }

      console.log(style.info(`Starting dashboard at http://${host}:${port}`));
      console.log(style.dim('Prompt records: ~/.po/db/prompts.jsonl'));

      const args = ['run', 'dev', '--', '--port', String(port), '--host', String(host)];
      if (open) {
        args.push('--open');
      }

      await execa('npm', args, {
        cwd: dashboardDir,
        stdio: 'inherit'
      });
    });

  return cmd;
}
