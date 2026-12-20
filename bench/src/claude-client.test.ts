import { describe, expect, it } from 'vitest';
import { claudeArgs, parseClaudeTurn } from './claude-client.ts';

const prompt = { system: 'Read the supplied data.', user: 'How many rows?' };
const turn = (changes = {}) => JSON.stringify({ type: 'result', is_error: false, num_turns: 1,
  result: '42', usage: { input_tokens: 1234, output_tokens: 17 }, ...changes });

describe('Claude subscription turns', () => {
  it('preserves output usage and counts only submitted input', () => {
    expect(parseClaudeTurn(turn(), prompt)).toEqual({ text: '42', inputTokens: 28, outputTokens: 17, toolInvocations: 0 });
  });

  it('isolates benchmark turns from user settings, CLAUDE.md, MCP servers, and default system prompt', () => {
    const args = claudeArgs('claude-sonnet-5-5', prompt);
    expect(args).toContain('--setting-sources');
    expect(args[args.indexOf('--setting-sources') + 1]).toBe('');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--system-prompt');
    expect(args[args.indexOf('--system-prompt') + 1]).toContain(prompt.system);
    expect(args[args.indexOf('--system-prompt') + 1]).toContain('Do NOT use any tools');
    expect(args[args.indexOf('--effort') + 1]).toBe('low');
  });

  it('passes explicit reasoning effort values to the Claude CLI', () => {
    const medium = claudeArgs('claude-opus-5-5', prompt, 'medium');
    expect(medium[medium.indexOf('--effort') + 1]).toBe('medium');
    const high = claudeArgs('claude-opus-5-5', prompt, 'high');
    expect(high[high.indexOf('--effort') + 1]).toBe('high');
  });

  it.each([
    [turn({ type: 'tool_use' }), 'invalid'], [turn({ num_turns: 2 }), 'invalid'],
    [turn({ usage: { output_tokens: 0 } }), 'invalid'], [turn({ result: ' ' }), 'invalid'],
    [turn({ is_error: true }), 'failed'], ['{}', 'invalid'], ['{', 'invalid JSON'],
    [turn({ api_error: 'usage_limit_reached' }), 'Claude rate limit'],
    [turn({ is_error: true, result: '429' }), 'Claude rate limit'],
    [turn({ api_error: 'no_credential' }), 'Claude subscription authentication failed'],
    [turn({ is_error: true, result: 'Not logged in' }), 'Claude subscription authentication failed'],
  ])('rejects failed turns safely', (stdout, reason) => {
    expect(() => parseClaudeTurn(stdout, prompt)).toThrow(reason);
  });
});
