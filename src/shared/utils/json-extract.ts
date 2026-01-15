export function extractFirstJsonValue(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  const firstBrace = trimmed.indexOf('{');
  const firstBracket = trimmed.indexOf('[');

  let start = -1;
  if (firstBrace === -1) start = firstBracket;
  else if (firstBracket === -1) start = firstBrace;
  else start = Math.min(firstBrace, firstBracket);

  if (start === -1) return undefined;

  const snippet = extractBalancedJsonSnippet(trimmed, start);
  if (!snippet) return undefined;

  try {
    return JSON.parse(snippet);
  } catch {
    return undefined;
  }
}

function extractBalancedJsonSnippet(text: string, start: number): string | undefined {
  const open = text[start];
  const close = open === '{' ? '}' : open === '[' ? ']' : undefined;
  if (!close) return undefined;

  let depth = 0;
  let inString = false;
  let escaping = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escaping) {
        escaping = false;
        continue;
      }
      if (ch === '\\\\') {
        escaping = true;
        continue;
      }
      if (ch === '\"') {
        inString = false;
      }
      continue;
    }

    if (ch === '\"') {
      inString = true;
      continue;
    }

    if (ch === open) {
      depth += 1;
      continue;
    }

    if (ch === close) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return undefined;
}

