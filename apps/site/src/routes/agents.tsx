import { Link, createFileRoute } from '@tanstack/react-router';
import { useId } from 'react';
import { CopyButton } from '../components/CopyButton.tsx';
import { DocPage, docHead } from '../components/DocPage.tsx';
import { HandlesTechnique } from '../components/HandlesTechnique.tsx';
import { SkillIcon } from '../components/Icons.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PromptCard } from '../components/PromptCard.tsx';
import { BUDGETS_ACCURACY } from '../data/budgets-accuracy.ts';
import { BUDGETS_ANCHOR } from '../data/budgets.ts';
import { sectionTitle } from '../data/docs.ts';
import type { DocsSectionId } from '../data/docs.ts';
import { BENCH, formatCount } from '../data/numbers.ts';
import { RECIPES, RECIPES_TITLE } from '../data/recipes.ts';
import { PACKAGED_SKILL, RAW_FILES, rawUrl } from '../data/site.ts';
import type { RawFile, RawPath } from '../data/site.ts';
import { SIZES } from '../data/sizes.ts';
import { verdictLine, verdictNotLines, verdictNumbers } from '../data/verdict.ts';
import agentsGuide from '../generated/agents.md?raw';
import { parseMarkdown } from '../lib/markdown.ts';

const TITLE = 'Teach your agent Terset';

export const Route = createFileRoute('/agents')({
  head: () => docHead('/agents', TITLE),
  component: AgentsPage,
});

const VERDICT = verdictLine(BENCH, BUDGETS_ACCURACY);
const NUMBERS = verdictNumbers(BENCH, BUDGETS_ACCURACY);
const NOT = verdictNotLines(BENCH);
const WRITE_SECTION: DocsSectionId = 'write';
/** "AI SDK, LangChain JS and LangChain Python", from the recipes themselves. */
const RECIPE_TITLES = RECIPES.map((recipe) => recipe.title);
const RECIPE_NAMES = RECIPE_TITLES.length < 2 ? RECIPE_TITLES.join('') : `${RECIPE_TITLES.slice(0, -1).join(', ')} and ${RECIPE_TITLES.at(-1) ?? ''}`;

const SKILL_PATH: RawPath = '/skill/SKILL.md';
const SKILL_FILE: RawFile | undefined = RAW_FILES.find((file) => file.path === SKILL_PATH);
/** The skill file has its own card below, so the list leaves it out. */
const LISTED_FILES: readonly RawFile[] = RAW_FILES.filter((file) => file.path !== SKILL_PATH);

/** The "How to read it" section of the generated agent guide, so the page and agents.md never drift. */
function readingSection(guide: string): string {
  const start = guide.indexOf('## How to read it');
  if (start < 0) throw new Error('agents.md has no "How to read it" section');
  const end = guide.indexOf('\n## ', start + 1);
  return guide.slice(start, end < 0 ? undefined : end).replace(/^## How to read it\n/u, '');
}
const READING = parseMarkdown(readingSection(agentsGuide));

function tokens(path: RawPath): string {
  return `${formatCount(SIZES.files[path])} tokens`;
}

function FileTools({ path, nameId }: { readonly path: RawPath; readonly nameId: string }) {
  return (
    <div className="card-actions raw-tools">
      <CopyButton getText={() => rawUrl(path)} label="Copy URL" describedBy={nameId} onLight />
      <a className="mini-btn on-light" href={path} aria-describedby={nameId}>
        Open
      </a>
    </div>
  );
}

function RawRow({ file }: { readonly file: RawFile }) {
  const id = useId();
  return (
    <li>
      <code className="raw-name" id={id}>
        {file.label}
      </code>
      <p className="raw-about">{file.about}</p>
      <span className="raw-size">{tokens(file.path)}</span>
      <FileTools path={file.path} nameId={id} />
    </li>
  );
}

function SkillSection() {
  const id = useId();
  if (SKILL_FILE === undefined) return null;
  return (
    <section className="doc-section" aria-labelledby="skill-h">
      <h2 id="skill-h">Skill</h2>
      <div className="skill-card">
        <span className="skill-ic" aria-hidden="true">
          <SkillIcon />
        </span>
        <div className="skill-t">
          <p>
            <code id={id}>{SKILL_FILE.label}</code> <span className="raw-size">{tokens(SKILL_PATH)}</span>
          </p>
          <p>{SKILL_FILE.about}</p>
          <p>
            All three packages ship this file: <code>{PACKAGED_SKILL.js}</code> in JavaScript, <code>{PACKAGED_SKILL.py}</code> in Python, and <code>{PACKAGED_SKILL.rs}</code> in the Rust crate.
          </p>
        </div>
        <FileTools path={SKILL_PATH} nameId={id} />
      </div>
    </section>
  );
}

function AgentsPage() {
  return (
    <DocPage kicker="For agents" title={TITLE} lead={VERDICT}>
      <PromptCard level={2} />
      <section className="doc-section" aria-labelledby="files-h">
        <h2 id="files-h">Text files</h2>
        <p>
          Plain text an agent can fetch without running a page. Start with <code>llms.txt</code>. Every page here links it and <code>llms-full.txt</code> in its head and footer, and a page with a Markdown version links that too. Sizes are token counts from o200k_base, a common tokenizer.
        </p>
        <div className="raw-head" aria-hidden="true">
          <span>File</span>
          <span>What it is for</span>
          <span>Size</span>
          <span />
        </div>
        <ul className="raw-list" aria-label="Text files">
          {LISTED_FILES.map((file) => (
            <RawRow key={file.path} file={file} />
          ))}
        </ul>
      </section>
      <SkillSection />
      <section className="doc-section" aria-labelledby="recipes-h">
        <h2 id="recipes-h">Framework recipes</h2>
        <p>
          Code to copy for {RECIPE_NAMES}, each with the rules line right before the data: <Link to="/recipes">{RECIPES_TITLE}</Link>.
        </p>
      </section>
      <section className="doc-section" aria-labelledby="read-h">
        <h2 id="read-h">How to read a Terset table</h2>
        <Markdown blocks={READING.blocks} />
      </section>
      <section className="doc-section verdict" aria-labelledby="why-h">
        <h2 id="why-h">When to keep something else</h2>
        <ul className="steps-list">
          {NOT.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p>
          When a model must write records, use the write profile.{' '}
          <Link to="/docs" hash={WRITE_SECTION}>
            {sectionTitle(WRITE_SECTION)}
          </Link>
        </p>
        <h3>The numbers</h3>
        <ul className="steps-list">
          {NUMBERS.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p>
          <Link to="/benchmark" hash={BUDGETS_ANCHOR}>Method and every answer</Link>
        </p>
      </section>
      <HandlesTechnique />
    </DocPage>
  );
}
