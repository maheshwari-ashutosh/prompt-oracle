import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getDataDir } from '../config/paths.js';

export interface PromptRecord {
  title: string;
  tags: string[];
  category: string;
  initialPrompt: string;
  finalPrompt: string;
}

const RECORDS_FILE = 'prompts.jsonl';

export async function appendPromptRecord(record: PromptRecord): Promise<void> {
  const dir = getDataDir();
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, RECORDS_FILE);
  const line = `${JSON.stringify(record)}\n`;
  await fs.appendFile(filePath, line, 'utf8');
}
