// The agent prompt card, shared by home step 8 and /agents: a title, who it is
// for, the prompt as wrapping prose with its URLs, command and paths marked, its size
// in tokens and one strong copy button. The prompt points at the SKILL.md inside the installed
// package, not at a hosted URL.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { formatCount } from '../data/numbers.ts';
import { AGENT_PROMPT, AGENT_PROMPT_FOR, AGENT_PROMPT_TITLE, INSTALL_COMMANDS, PACKAGED_SKILL } from '../data/site.ts';
import { SIZES } from '../data/sizes.ts';
import { CopyButton } from './CopyButton.tsx';

const escapeRegExp = (text: string): string => text.replace(/[.*+?^$()|[\]\\{}/]/gu, '\\$&');
const URL_PATTERN = String.raw`https://\S+?(?=[.,]?(?:\s|$))`;
/** A URL, minus a closing period, the install command or a packaged skill path. The capture group keeps them in split(). */
const CODE = [INSTALL_COMMANDS.pnpm, PACKAGED_SKILL.js, PACKAGED_SKILL.py, PACKAGED_SKILL.rs, PACKAGED_SKILL.go].map(escapeRegExp).join('|');
const MARKS = new RegExp(`(${URL_PATTERN}|${CODE})`, 'u');

function marked(line: string): ReactNode[] {
  return line.split(MARKS).map((part, i) => {
    if (i % 2 === 0) return part;
    return part.startsWith('https://') ? (
      <span key={part} className="url">
        {part}
      </span>
    ) : (
      <code key={part}>{part}</code>
    );
  });
}

const LINES = AGENT_PROMPT.split('\n');

export interface PromptCardProps {
  /** The heading level that fits the page outline. */
  readonly level?: 2 | 3;
}

export function PromptCard({ level = 3 }: PromptCardProps) {
  const id = useId();
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className="pcard" aria-labelledby={`${id}-t`}>
      <div className="pcard-h">
        <div>
          <Heading id={`${id}-t`}>{AGENT_PROMPT_TITLE}</Heading>
          <p>{AGENT_PROMPT_FOR}</p>
        </div>
        <span className="pcard-tok">
          <b>{formatCount(SIZES.prompt)}</b> tokens
        </span>
      </div>
      <div className="pcard-b">
        {LINES.map((line) => (
          <p key={line}>{marked(line)}</p>
        ))}
      </div>
      <div className="card-actions">
        <CopyButton getText={() => AGENT_PROMPT} label="Copy prompt" describedBy={`${id}-t`} strong />
      </div>
    </section>
  );
}
