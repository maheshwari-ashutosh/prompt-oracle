import { COPILOT_MODELS } from '../shared/constants.js';

export function listModels(): string[] {
  return [...COPILOT_MODELS];
}
