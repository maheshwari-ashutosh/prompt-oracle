export interface AiPromptRequest {
  prompt: string;
  model: string;
  systemPrompt?: string;
  conversationId?: string;
}

export interface AiCliResponse {
  conversationId?: string;
  command?: string;
  rawOutput: string;
  exitCode: number;
}

export interface IAiCliAdapter {
  readonly name: string;
  readonly supportsConversation: boolean;

  isAvailable(): Promise<boolean>;
  sendPrompt(request: AiPromptRequest): Promise<AiCliResponse>;
  continueConversation?(conversationId: string, request: AiPromptRequest): Promise<AiCliResponse>;
}
