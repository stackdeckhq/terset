import { describe, expect, it } from 'vitest';
import { codexPrompt, parseCodexTurn } from './codex-client.ts';

const prompt = { system: 'Read the supplied data.', user: 'How many rows?' };
const start = [{ type: 'thread.started', thread_id: 'fixture' }, { type: 'turn.started' }];
const message = { type: 'item.completed', item: { type: 'agent_message', id: 'message', text: '42' } };
const complete = { type: 'turn.completed', usage: { input_tokens: 23_000, cached_input_tokens: 10_000, output_tokens: 17 } };
const lines = (...events: object[]) => events.map(event => JSON.stringify(event)).join('\r\n') + '\r\n';

describe('Codex subscription turns', () => {
  it('counts the submitted prompt separately and preserves reported output usage', () => {
    expect(codexPrompt(prompt)).toBe('Do NOT use any tools, shell commands, or files. Answer ONLY from the prompt text.\n\nRead the supplied data.\n\nHow many rows?');
    const reasoning = { type: 'item.completed', item: { type: 'reasoning', id: 'reasoning', text: 'ignored' } };
    expect(parseCodexTurn(lines(...start, reasoning, message, complete), prompt)).toEqual({
      text: '42', inputTokens: 28, outputTokens: 17, toolInvocations: 0,
    });
  });

  it('ignores pre-turn config deprecation warnings while still rejecting tool items', () => {
    const deprecation = { type: 'item.completed', item: { id: 'item_0', type: 'error', message: '`[features].multi_agent` is deprecated.' } };
    const threadStart = start[0]!;
    const turnStart = start[1]!;
    expect(parseCodexTurn(lines(threadStart, deprecation, turnStart, message, complete), prompt)).toEqual({
      text: '42', inputTokens: 28, outputTokens: 17, toolInvocations: 0,
    });
  });

  it.each(['command_execution', 'file_change', 'mcp_tool_call', 'web_search', 'todo_list', 'future_tool'])(
    'rejects a %s item even if it only started or arrived after the answer',
    type => {
      const tool = { type: 'item.started', item: { id: 'tool', type } };
      expect(() => parseCodexTurn(lines(...start, message, tool, complete), prompt)).toThrow('tool activity');
    },
  );

  it.each([
    [lines(...start, message), 'incomplete'],
    [lines(...start, message, { type: 'turn.completed', usage: { output_tokens: 0 } }), 'invalid usage'],
    [lines(...start, message, message, complete), 'multiple answers'],
    [lines(...start, message, complete, { type: 'tool_call' }), 'unexpected event'],
    [lines(...start, message, complete) + 'truncated JSON', 'invalid JSON'],
    [lines(...start, { type: 'turn.failed', error: { message: '429 rate limit' } }), 'rate limit'],
  ])('rejects invalid or failed turns with a safe diagnostic', (stdout, reason) => {
    expect(() => parseCodexTurn(stdout, prompt)).toThrow(reason);
  });
});
