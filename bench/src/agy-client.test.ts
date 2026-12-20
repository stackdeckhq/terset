import { describe, expect, it } from 'vitest';
import { parseAgyTurn } from './agy-client.ts';

const prompt = { system: 'Read the supplied data.', user: 'How many rows?' };
const init = { event: 'init', init: { model: 'gemini-helium' } };
const step = (step_type: string, extra = {}) => ({ event: 'step_update', step_update: { step_type, ...extra } });
const result = { status: 'SUCCESS', num_turns: 1, response: '42\n', usage: { input_tokens: 16495, output_tokens: 38 } };
const end = (changes = {}) => ({ event: 'result', result: { ...result, ...changes } });
const lines = (...events: object[]) => events.map(event => JSON.stringify(event)).join('\r\n');

describe('Antigravity subscription turns', () => {
  it('uses the final response and counts only submitted input', () => {
    expect(parseAgyTurn(lines(init, step('user_input'), step('thinking'), step('agent_response'), end()), prompt))
      .toEqual({ text: '42\n', inputTokens: 28, outputTokens: 38, toolInvocations: 0 });
  });

  it.each([step('command_execution'), step('unknown'), step('thought', { tool_call: {} }), { event: 'tool_call' }])(
    'rejects tools and unknown events', event => {
      expect(() => parseAgyTurn(lines(init, event, end()), prompt)).toThrow('tool');
    });

  it.each([
    [lines(init), 'incomplete'], [lines(init, end(), end()), 'unexpected'],
    [lines(init, end({ num_turns: 2 })), 'invalid'], [lines(init, end({ response: ' ' })), 'invalid'],
    [lines(init, end({ usage: { output_tokens: 0 } })), 'invalid'], ['{', 'invalid JSON'],
    [lines(init, end({ status: 'ERROR', error: '429' })), 'rate limit'],
    [lines(init, { event: 'error', error: 'Not logged in' }), 'authentication failed'],
  ])('rejects failed turns safely', (stdout, reason) => {
    expect(() => parseAgyTurn(stdout, prompt)).toThrow(reason);
  });
});
