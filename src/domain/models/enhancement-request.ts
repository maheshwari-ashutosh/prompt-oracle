export interface EnhancementRequest {
  readonly initialPrompt: string;
  readonly targetModel: string;
  readonly enhancerTool: string;
  readonly enhancerModel: string;
  readonly additionalContext?: string;
}

export type EnhancementMode = 'fast' | 'strict' | 'interactive';
