import { input, select } from '@inquirer/prompts';
import type { ClarificationQuestion, UserAnswer } from '../domain/models/clarification-question.js';

export interface QuestionResult {
  answers: UserAnswer[];
  additionalComments?: string;
}

export async function presentQuestions(
  questions: ClarificationQuestion[]
): Promise<QuestionResult> {
  const answers: UserAnswer[] = [];

  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i];
    const choices = question.options.map((option) => ({
      name: `${option.name} - ${option.description}`,
      value: option.name
    }));

    choices.push({ name: 'Skip', value: '__skip__' });

    const selection = await select({
      message: question.q,
      choices
    });

    answers.push({
      questionIndex: i,
      selectedOption: selection === '__skip__' ? undefined : selection,
      skipped: selection === '__skip__'
    });
  }

  const additionalComments = await input({
    message: 'Additional comments (optional):',
    default: ''
  });

  return {
    answers,
    additionalComments: additionalComments.trim() ? additionalComments.trim() : undefined
  };
}
