import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../infrastructure/config/configuration.manager.js';
import { createAdapter } from '../infrastructure/adapters/adapter.factory.js';
import {
  parseAiResponse,
  parseClarificationQuestions,
  parseClassificationResponse,
  parseMetadataResponse
} from '../shared/utils/response-parser.js';
import { renderTemplateFromFile } from '../infrastructure/templates/template.engine.js';
import { presentQuestions } from './question.presenter.js';
import { readInitialPrompt } from './prompt-input.js';
import { DefaultClipboardService } from '../infrastructure/clipboard/clipboard.service.js';
import type { ClarificationQuestion, UserAnswer } from '../domain/models/clarification-question.js';
import { TraceLogger, type TraceMode } from '../shared/utils/trace-logger.js';
import { style } from '../shared/utils/terminal-style.js';
import ora from 'ora';
import { appendPromptRecord } from '../infrastructure/storage/prompt-record.store.js';

const ANALYSIS_MODEL = 'gpt-5-mini';

type TemplateKind = 'clarify' | 'classify' | 'metadata' | 'final';

export interface EnhanceCommandInput {
  promptArg?: string;
  options: Record<string, unknown>;
}

export async function runEnhancement(input: EnhanceCommandInput): Promise<void> {
  const config = await loadConfig();
  const traceMode = parseTraceMode(input.options.trace);
  const traceFile = stringOption(input.options.traceFile);
  const tracer = traceMode ? await TraceLogger.create(traceMode, traceFile) : undefined;
  if (tracer) {
    console.error(`${style.dim('Trace log:')} ${style.info(tracer.filePath)}`);
    await tracer.log('Trace started', { mode: traceMode });
  }

  const prompt = await readInitialPrompt({
    promptArg: input.promptArg,
    promptFlag: stringOption(input.options.prompt),
    promptFile: stringOption(input.options.promptFile)
  });
  await tracer?.log('Loaded initial prompt', { length: prompt.length });

  const enhancerTool = stringOption(input.options.enhancer) ?? config.defaults.enhancer;
  const enhancerModel = stringOption(input.options.enhancerModel)
    ?? config.adapters.copilot?.defaultModel
    ?? config.defaults.enhancerModel;
  const targetModel = stringOption(input.options.targetModel) ?? config.defaults.targetModel;
  const nonInteractive = Boolean(input.options.nonInteractive);
  const debug = Boolean(input.options.debug);

  await tracer?.log('Resolved options', {
    enhancerTool,
    enhancerModel,
    targetModel,
    analysisModel: ANALYSIS_MODEL,
    nonInteractive
  });

  const adapter = createAdapter(enhancerTool, config);
  const clipboard = new DefaultClipboardService();

  if (!(await adapter.isAvailable())) {
    throw new Error(`Enhancer tool not found: ${enhancerTool}`);
  }
  await tracer?.log('Enhancer tool available', { enhancerTool });

  const clarifyPrompt = await buildPromptFromTemplate('clarify', { targetModel }, prompt);
  const classifyPrompt = await buildPromptFromTemplate('classify', { targetModel }, prompt);
  const metadataPrompt = await buildPromptFromTemplate('metadata', { targetModel }, prompt);

  await tracer?.log('Built analysis prompts', {
    clarifyTemplate: resolveTemplatePath('clarify'),
    classifyTemplate: resolveTemplatePath('classify'),
    metadataTemplate: resolveTemplatePath('metadata'),
    clarifyPreview: traceMode === 'detailed' ? clarifyPrompt : undefined,
    classifyPreview: traceMode === 'detailed' ? classifyPrompt : undefined,
    metadataPreview: traceMode === 'detailed' ? metadataPrompt : undefined
  });

  if (debug) {
    console.log('--- Clarify Prompt ---');
    console.log(clarifyPrompt);
    console.log('--- Classify Prompt ---');
    console.log(classifyPrompt);
    console.log('--- Metadata Prompt ---');
    console.log(metadataPrompt);
    console.log('-----------------------');
  }

  const analysisSpinner = startThinkingSpinner();
  let clarifyResponse;
  let classifyResponse;
  let metadataResponse;
  try {
    [clarifyResponse, classifyResponse, metadataResponse] = await Promise.all([
      sendToEnhancer({ adapter, prompt: clarifyPrompt, model: ANALYSIS_MODEL }),
      sendToEnhancer({ adapter, prompt: classifyPrompt, model: ANALYSIS_MODEL }),
      sendToEnhancer({ adapter, prompt: metadataPrompt, model: ANALYSIS_MODEL })
    ]);
  } finally {
    analysisSpinner?.stop();
  }

  if (clarifyResponse.exitCode !== 0) {
    throw new Error(`Clarification command failed with exit code ${clarifyResponse.exitCode}`);
  }
  if (classifyResponse.exitCode !== 0) {
    throw new Error(`Classification command failed with exit code ${classifyResponse.exitCode}`);
  }
  if (metadataResponse.exitCode !== 0) {
    throw new Error(`Metadata command failed with exit code ${metadataResponse.exitCode}`);
  }

  await tracer?.log('Received analysis responses', {
    clarifierCommand: clarifyResponse.command,
    classifierCommand: classifyResponse.command,
    metadataCommand: metadataResponse.command,
    clarifierRaw: traceMode === 'detailed' ? clarifyResponse.rawOutput : undefined,
    classifierRaw: traceMode === 'detailed' ? classifyResponse.rawOutput : undefined,
    metadataRaw: traceMode === 'detailed' ? metadataResponse.rawOutput : undefined
  });

  const questions = parseClarificationQuestions(clarifyResponse.rawOutput);
  if (!questions) {
    throw new Error('Could not parse clarification response.');
  }

  const classification = parseClassificationResponse(classifyResponse.rawOutput);
  if (!classification) {
    await tracer?.log('Classification parse failed', {
      rawOutput: traceMode === 'detailed' ? classifyResponse.rawOutput : undefined
    });
    throw new Error('Could not parse classification response.');
  }

  const metadata = parseMetadataResponse(metadataResponse.rawOutput);
  if (!metadata) {
    await tracer?.log('Metadata parse failed', {
      rawOutput: traceMode === 'detailed' ? metadataResponse.rawOutput : undefined
    });
    throw new Error('Could not parse metadata response.');
  }

  await tracer?.log('Parsed analysis results', {
    questionCount: questions.length,
    category: classification.category,
    promptStrategy: classification.promptStrategy,
    persona: classification.persona,
    title: metadata.title,
    tags: metadata.tags
  });

  let answers: UserAnswer[] = [];
  let additionalComments: string | undefined;

  if (questions.length > 0) {
    if (nonInteractive) {
      console.log(JSON.stringify(questions, null, 2));
      process.exitCode = 2;
      return;
    }

    await tracer?.log('Presenting clarification questions', {
      count: questions.length,
      questions: traceMode === 'detailed' ? questions : undefined
    });

    const result = await presentQuestions(questions);
    answers = result.answers;
    additionalComments = result.additionalComments;

    await tracer?.log('Collected clarification answers', {
      answers: traceMode === 'detailed' ? answers : undefined,
      additionalComments
    });
  }

  const finalPrompt = await buildFinalPrompt({
    targetModel,
    originalPrompt: prompt,
    questions,
    answers,
    additionalComments,
    category: classification.category,
    promptStrategy: classification.promptStrategy,
    persona: classification.persona
  });

  await tracer?.log('Built final prompt request', {
    templatePath: resolveTemplatePath('final'),
    promptPreview: traceMode === 'detailed' ? finalPrompt : undefined
  });

  if (debug) {
    console.log('--- Final Prompt Request ---');
    console.log(finalPrompt);
    console.log('----------------------------');
  }

  const finalSpinner = startThinkingSpinner();
  let finalResponse;
  try {
    finalResponse = await sendToEnhancer({
      adapter,
      prompt: finalPrompt,
      model: enhancerModel
    });
  } finally {
    finalSpinner?.stop();
  }

  if (finalResponse.exitCode !== 0) {
    throw new Error(`Enhancer command failed with exit code ${finalResponse.exitCode}`);
  }

  await tracer?.log('Received final response', {
    command: finalResponse.command,
    rawOutput: traceMode === 'detailed' ? finalResponse.rawOutput : undefined
  });

  const parsed = parseAiResponse(finalResponse.rawOutput);
  if (parsed.type !== 'final' || !parsed.enhancedPrompt) {
    throw new Error('Could not parse final prompt response.');
  }

  await appendPromptRecord({
    title: metadata.title,
    tags: metadata.tags,
    category: classification.category,
    initialPrompt: prompt,
    finalPrompt: parsed.enhancedPrompt
  });
  await tracer?.log('Prompt record stored', {
    title: metadata.title,
    tagCount: metadata.tags.length,
    category: classification.category
  });

  console.log(parsed.enhancedPrompt);
  if (input.options.copy !== false && config.output.autoCopyToClipboard) {
    await clipboard.copy(parsed.enhancedPrompt);
  }
  await tracer?.log('Final prompt delivered', {
    copiedToClipboard: input.options.copy !== false && config.output.autoCopyToClipboard
  });
}

function resolveTemplatePath(kind: TemplateKind): string {
  const baseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates/meta-prompts');

  switch (kind) {
    case 'clarify':
      return path.join(baseDir, 'clarify-only.md');
    case 'classify':
      return path.join(baseDir, 'classify-only.md');
    case 'metadata':
      return path.join(baseDir, 'metadata-only.md');
    case 'final':
      return path.join(baseDir, 'final-prompt.md');
    default:
      return path.join(baseDir, 'final-prompt.md');
  }
}

async function buildPromptFromTemplate(
  kind: TemplateKind,
  data: Record<string, string>,
  originalPrompt: string
): Promise<string> {
  const templatePath = resolveTemplatePath(kind);
  const template = await renderTemplateFromFile(templatePath, data);
  return `${template}\n\nUser prompt:\n${originalPrompt}`.trim();
}

async function buildFinalPrompt(params: {
  targetModel: string;
  originalPrompt: string;
  questions: ClarificationQuestion[];
  answers: UserAnswer[];
  additionalComments?: string;
  category: string;
  promptStrategy: string;
  persona: string;
}): Promise<string> {
  const template = await renderTemplateFromFile(resolveTemplatePath('final'), {
    targetModel: params.targetModel,
    originalPrompt: params.originalPrompt,
    answers: formatAnswers(params.questions, params.answers),
    additionalComments: params.additionalComments ?? 'None',
    category: params.category,
    promptStrategy: params.promptStrategy,
    persona: params.persona,
    clarifications: formatClarifications(params.questions, params.answers, params.additionalComments)
  });

  return template.trim();
}

async function sendToEnhancer(params: {
  adapter: ReturnType<typeof createAdapter>;
  prompt: string;
  model: string;
  conversationId?: string;
}) {
  if (params.conversationId && params.adapter.supportsConversation && params.adapter.continueConversation) {
    return params.adapter.continueConversation(params.conversationId, {
      prompt: params.prompt,
      model: params.model,
      conversationId: params.conversationId
    });
  }

  return params.adapter.sendPrompt({
    prompt: params.prompt,
    model: params.model
  });
}

function formatAnswers(questions: ClarificationQuestion[], answers: UserAnswer[]): string {
  if (questions.length === 0) {
    return 'None';
  }

  return questions
    .map((question, index) => {
      const answer = answers.find((item) => item.questionIndex === index);
      if (!answer || answer.skipped) {
        return `Q${index + 1}: ${question.q}\nA: Skipped`;
      }
      const detail = answer.additionalComment ? ` (${answer.additionalComment})` : '';
      return `Q${index + 1}: ${question.q}\nA: ${answer.selectedOption}${detail}`;
    })
    .join('\n\n');
}

function formatClarifications(
  questions: ClarificationQuestion[],
  answers: UserAnswer[],
  additionalComments?: string
): string {
  if (questions.length === 0) {
    return additionalComments?.trim()
      ? `additional comments: ${additionalComments.trim()}`
      : 'None';
  }

  const lines = questions
    .map((question, index) => {
      const answer = answers.find((item) => item.questionIndex === index);
      if (!answer || answer.skipped) {
        return `${question.q}: Skipped`;
      }
      const detail = answer.additionalComment ? ` (${answer.additionalComment})` : '';
      return `${question.q}: ${answer.selectedOption ?? ''}${detail}`.trim();
    });

  if (additionalComments?.trim()) {
    lines.push(`additional comments: ${additionalComments.trim()}`);
  }

  return lines.join('\n');
}

function stringOption(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return undefined;
}

function parseTraceMode(value: unknown): TraceMode | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === 'concise' || normalized === 'detailed') {
    return normalized;
  }
  return undefined;
}

function startThinkingSpinner(): { spinner: ReturnType<typeof ora>; stop: () => void } | undefined {
  if (!process.stderr.isTTY) {
    return undefined;
  }

  const phrase = 'Thinking';
  let dotCount = 0;

  const spinner = ora({
    text: `${phrase}.`,
    color: 'cyan',
    isEnabled: true
  }).start();

  const timer = setInterval(() => {
    dotCount = (dotCount % 3) + 1;
    const dots = '.'.repeat(dotCount);
    spinner.text = `${phrase}${dots}`;
  }, 450);

  return {
    spinner,
    stop: () => {
      clearInterval(timer);
      spinner.stop();
    }
  };
}
