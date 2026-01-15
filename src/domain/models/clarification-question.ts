export interface ClarificationQuestion {
  readonly q: string;
  readonly options: ReadonlyArray<QuestionOption>;
}

export interface QuestionOption {
  readonly name: string;
  readonly description: string;
}

export interface UserAnswer {
  readonly questionIndex: number;
  readonly selectedOption?: string;
  readonly skipped: boolean;
  readonly additionalComment?: string;
}
