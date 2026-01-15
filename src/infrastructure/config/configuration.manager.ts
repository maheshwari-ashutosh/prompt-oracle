import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ConfigSchema, type AppConfig } from './config.schema.js';
import { getConfigDir, getLegacyConfigDir } from './paths.js';
const CONFIG_FILE = 'config.json';

export async function loadConfig(): Promise<AppConfig> {
  const raw = await readConfigFile(getConfigPath()) ?? await readConfigFile(getLegacyConfigPath());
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
  const desired = castValue(value);
  const updated = setValueByPath(current, keyPath, desired);
  const validated = ConfigSchema.parse(updated);
  const persisted = getValueByPath(validated as Record<string, unknown>, keyPath);
  if (typeof persisted === 'undefined') {
    throw new Error(`Unknown config key path: ${keyPath}`);
  }
  if (!isSameValue(persisted, desired)) {
    throw new Error(`Config value was not applied (key: ${keyPath}).`);
  }
  await ensureDir(path.dirname(configPath));
  await fs.writeFile(configPath, JSON.stringify(validated, null, 2), 'utf8');
}

export function getConfigPath(): string {
  return path.join(getConfigDir(), CONFIG_FILE);
}

export function getLegacyConfigPath(): string {
  return path.join(getLegacyConfigDir(), CONFIG_FILE);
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

function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== typeof b) {
    return false;
  }
  if (a && b && typeof a === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}
