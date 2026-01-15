import { z } from 'zod';
import type { ClarificationQuestion } from '../../domain/models/clarification-question.js';
import { extractFirstJsonValue } from './json-extract.js';

const QuestionSchema = z.object({
  q: z.string().min(1),
  options: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1)
      })
    )
    .min(1)
});

const QuestionsSchema = z.array(QuestionSchema);

const ClassificationSchema = z.object({
  category: z.string().min(1),
  prompt_strategy: z.string().min(1),
  persona: z.string().min(1)
});

const MetadataSchema = z.object({
  title: z.string().min(1),
  tags: z.array(z.string().min(1)).min(1)
});

export interface ParsedResponse {
  type: 'clarification' | 'final' | 'unknown';
  questions?: ClarificationQuestion[];
  enhancedPrompt?: string;
  rawContent: string;
}

export interface ClassificationResult {
  category: string;
  promptStrategy: string;
  persona: string;
}

export interface PromptMetadata {
  title: string;
  tags: string[];
}

export function parseAiResponse(rawOutput: string): ParsedResponse {
  const blocks = extractFencedBlocks(rawOutput);

  for (const block of blocks) {
    if (block.language === 'json') {
      const parsed = safeJsonParse(block.content);
      const validated = QuestionsSchema.safeParse(parsed);
      if (validated.success) {
        return {
          type: 'clarification',
          questions: validated.data,
          rawContent: rawOutput
        };
      }
    }
  }

  const promptBlock = blocks.find((block) =>
    block.language === 'prompt' || block.language === 'enhanced-prompt'
  );

  if (promptBlock) {
    return {
      type: 'final',
      enhancedPrompt: promptBlock.content.trim(),
      rawContent: rawOutput
    };
  }

  const trimmed = rawOutput.trim();
  if (trimmed.length > 0) {
    return { type: 'final', enhancedPrompt: trimmed, rawContent: rawOutput };
  }

  return { type: 'unknown', rawContent: rawOutput };
}

export function parseClarificationQuestions(rawOutput: string): ClarificationQuestion[] | null {
  const blocks = extractFencedBlocks(rawOutput);
  for (const block of blocks) {
    if (block.language === 'json' || block.language === '') {
      const parsed = safeJsonParse(block.content);
      const validated = QuestionsSchema.safeParse(parsed);
      if (validated.success) {
        return validated.data;
      }
    }
  }
  // Fall back to parsing the first JSON value from the raw output.
  const fallback = extractFirstJsonValue(rawOutput);
  const validated = QuestionsSchema.safeParse(fallback);
  if (validated.success) {
    return validated.data;
  }
  return null;
}

export function parseClassificationResponse(rawOutput: string): ClassificationResult | null {
  const blocks = extractFencedBlocks(rawOutput);
  for (const block of blocks) {
    if (block.language === 'json' || block.language === '') {
      const parsed = safeJsonParse(block.content);
      const validated = ClassificationSchema.safeParse(parsed);
      if (validated.success) {
        return {
          category: validated.data.category,
          promptStrategy: validated.data.prompt_strategy,
          persona: validated.data.persona
        };
      }
    }
  }

  // Fall back to parsing the first JSON value from the raw output.
  const fallback = extractFirstJsonValue(rawOutput);
  const validated = ClassificationSchema.safeParse(fallback);
  if (validated.success) {
    return {
      category: validated.data.category,
      promptStrategy: validated.data.prompt_strategy,
      persona: validated.data.persona
    };
  }
  return null;
}

export function parseMetadataResponse(rawOutput: string): PromptMetadata | null {
  const blocks = extractFencedBlocks(rawOutput);
  for (const block of blocks) {
    if (block.language === 'json' || block.language === '') {
      const parsed = safeJsonParse(block.content);
      const validated = MetadataSchema.safeParse(parsed);
      if (validated.success) {
        return normalizeMetadata(validated.data);
      }
    }
  }

  const fallback = extractFirstJsonValue(rawOutput);
  const validated = MetadataSchema.safeParse(fallback);
  if (validated.success) {
    return normalizeMetadata(validated.data);
  }
  return null;
}

function extractFencedBlocks(input: string): Array<{ language: string; content: string }> {
  const regex = /```(\w+)?\n([\s\S]*?)```/g;
  const blocks: Array<{ language: string; content: string }> = [];
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(input)) !== null) {
    const language = (match[1] ?? '').trim();
    const content = match[2] ?? '';
    blocks.push({ language, content });
  }
  return blocks;
}

function safeJsonParse(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return undefined;
  }
}

function normalizeMetadata(data: PromptMetadata): PromptMetadata {
  const title = data.title.trim();
  const tags = Array.from(new Set(data.tags.map((tag) => tag.trim()).filter(Boolean)));
  return {
    title,
    tags
  };
}
