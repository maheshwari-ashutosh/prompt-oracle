import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ConfigSchema, type AppConfig } from './config.schema.js';
import { getConfigDir } from './paths.js';
const CONFIG_FILE = 'config.json';

export async function loadConfig(): Promise<AppConfig> {
  const configPath = getConfigPath();
  const raw = await readConfigFile(configPath);
  return ConfigSchema.parse(raw ?? {});
}

export async function writeDefaultConfig(): Promise<void> {
  const configPath = getConfigPath();
  await ensureDir(path.dirname(configPath));
  const config = ConfigSchema.parse({});
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf8');
}

export async function setConfigValue(keyPath: string, value: string): Promise<void> {
  const configPath = getConfigPath();
  const current = await loadConfig();
  const updated = setValueByPath(current, keyPath, castValue(value));
  const validated = ConfigSchema.parse(updated);
  await ensureDir(path.dirname(configPath));
  await fs.writeFile(configPath, JSON.stringify(validated, null, 2), 'utf8');
}

export function getConfigPath(): string {
  return path.join(getConfigDir(), CONFIG_FILE);
}

async function readConfigFile(configPath: string): Promise<Record<string, unknown> | undefined> {
  try {
    const content = await fs.readFile(configPath, 'utf8');
    return JSON.parse(content) as Record<string, unknown>;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw err;
  }
}

function setValueByPath<T extends Record<string, unknown>>(
  obj: T,
  keyPath: string,
  value: unknown
): T {
  const keys = keyPath.split('.').filter(Boolean);
  if (keys.length === 0) {
    return obj;
  }
  const cloned = structuredClone(obj);
  let cursor: Record<string, unknown> = cloned as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    if (!cursor[key] || typeof cursor[key] !== 'object') {
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1]] = value;
  return cloned;
}

function castValue(value: string): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (!Number.isNaN(Number(value)) && value.trim() !== '') return Number(value);
  return value;
}

async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}
