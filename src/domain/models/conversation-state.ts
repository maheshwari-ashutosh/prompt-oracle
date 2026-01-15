import type { ClarificationQuestion, UserAnswer } from './clarification-question.js';

export interface ConversationState {
  readonly conversationId?: string;
  readonly round: number;
  readonly questions: ClarificationQuestion[];
  readonly answers: UserAnswer[];
  readonly isComplete: boolean;
  readonly finalPrompt?: string;
}
