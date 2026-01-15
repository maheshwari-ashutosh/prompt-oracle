import { loadConfig, setConfigValue, writeDefaultConfig } from '../infrastructure/config/configuration.manager.js';
import { style } from '../shared/utils/terminal-style.js';

export async function runConfigCommand(options: { set?: string; get?: string; list?: boolean; init?: boolean }): Promise<void> {
  if (options.init) {
    await writeDefaultConfig();
    console.log(style.success('Initialized config.'));
    return;
  }

  if (options.set) {
    const [key, ...valueParts] = options.set.split('=');
    if (!key || valueParts.length === 0) {
      throw new Error('Invalid --set format. Use key=value');
    }
    await setConfigValue(normalizeConfigKeyPath(key), valueParts.join('='));
    console.log(style.success('Config updated.'));
    return;
  }

  const config = await loadConfig();

  if (options.get) {
    const value = getValueByPath(config, options.get);
    if (typeof value === 'undefined') {
      console.log('');
    } else {
      console.log(formatValue(value));
    }
    return;
  }

  if (options.list) {
    console.log(JSON.stringify(config, null, 2));
    return;
  }

  console.log(JSON.stringify(config, null, 2));
}

function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

function normalizeConfigKeyPath(keyPath: string): string {
  const trimmed = keyPath.trim();
  if (!trimmed) {
    return trimmed;
  }

  if (!trimmed.includes('.')) {
    if (trimmed === 'enhancer' || trimmed === 'enhancerModel' || trimmed === 'targetModel') {
      return `defaults.${trimmed}`;
    }
    if (trimmed === 'autoCopyToClipboard') {
      return `output.${trimmed}`;
    }
  }

  return trimmed;
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  return JSON.stringify(value);
}
