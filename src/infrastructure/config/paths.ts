import envPaths from 'env-paths';
import path from 'node:path';

const APP_NAME = 'prompt-oracle';

export function getConfigDir(): string {
  const paths = envPaths(APP_NAME, { suffix: '' });
  return paths.config;
}

export function getLogDir(): string {
  const paths = envPaths(APP_NAME, { suffix: '' });
  return path.join(paths.config, 'logs');
}
