import type { AskQuestionRequest } from '@crm/shared';
import type { ToolOutcome } from './ai-tools.js';

export type Step = Record<string, unknown>;

export const textStep = (type: string, text: string): Step => ({ type, content: [{ type: 'text', text }] });

export const historyInput = (request: AskQuestionRequest): Step[] => {
  const input: Step[] = [];
  for (const turn of request.history ?? []) {
    input.push(textStep('user_input', turn.question));
    input.push(textStep('model_output', turn.answer));
  }
  return input;
};

/** All text of the model_output steps, trimmed; empty when there is none. */
export const answerText = (steps: Step[]): string => {
  const parts: string[] = [];
  for (const step of steps) {
    if (step.type !== 'model_output' || !Array.isArray(step.content)) {
      continue;
    }
    for (const part of step.content as Step[]) {
      if (part.type === 'text' && typeof part.text === 'string') {
        parts.push(part.text);
      }
    }
  }
  return parts.join('\n').trim();
};

export const toFunctionResult = (call: Step, outcome: ToolOutcome): Step => {
  const base = { type: 'function_result', call_id: call.id, name: call.name };
  if (outcome.ok) {
    return { ...base, result: JSON.stringify(outcome.result) };
  }
  return { ...base, is_error: true, result: JSON.stringify({ error: outcome.error }) };
};
