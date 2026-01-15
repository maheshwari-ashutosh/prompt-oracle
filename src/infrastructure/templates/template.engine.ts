import { promises as fs } from 'node:fs';

export async function renderTemplateFromFile(
  filePath: string,
  data: Record<string, string>
): Promise<string> {
  const template = await fs.readFile(filePath, 'utf8');
  return renderTemplate(template, data);
}

export function renderTemplate(template: string, data: Record<string, string>): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (_match, key) => data[key] ?? '');
}
