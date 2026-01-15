import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getLogDir } from '../../infrastructure/config/paths.js';

export type TraceMode = 'concise' | 'detailed';

export class TraceLogger {
  private constructor(
    private readonly mode: TraceMode,
    public readonly filePath: string
  ) {}

  static async create(mode: TraceMode, filePath?: string): Promise<TraceLogger> {
    const targetPath = filePath ?? buildDefaultTracePath();
    await ensureDir(path.dirname(targetPath));
    await fs.appendFile(targetPath, '');
    return new TraceLogger(mode, targetPath);
  }

  async log(message: string, data?: unknown): Promise<void> {
    const timestamp = new Date().toISOString();
    let entry = `[${timestamp}] ${message}\n`;

    if (this.mode === 'detailed' && typeof data !== 'undefined') {
      const formatted = safeStringify(data);
      entry += `${formatted}\n`;
    }

    await fs.appendFile(this.filePath, entry, 'utf8');
  }
}

function buildDefaultTracePath(): string {
  const logDir = getLogDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.join(logDir, `trace-${stamp}.log`);
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}
