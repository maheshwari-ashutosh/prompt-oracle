import envPaths from 'env-paths';
import os from 'node:os';
import path from 'node:path';

export const APP_NAME = 'po';
export const LEGACY_APP_NAME = 'prompt-oracle';

export function getConfigDir(): string {
  const paths = envPaths(APP_NAME, { suffix: '' });
  return paths.config;
}

export function getLogDir(): string {
  const paths = envPaths(APP_NAME, { suffix: '' });
  return path.join(paths.config, 'logs');
}

export function getDataDir(): string {
  return path.join(os.homedir(), '.po', 'db');
}

export function getLegacyConfigDir(): string {
  const paths = envPaths(LEGACY_APP_NAME, { suffix: '' });
  return paths.config;
}
