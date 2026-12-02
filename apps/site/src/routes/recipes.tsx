import { Link, createFileRoute } from '@tanstack/react-router';
import { CodeBlock } from '../components/CodeBlock.tsx';
import { DocPage, docHead } from '../components/DocPage.tsx';
import { LANG_LABELS, sectionTitle } from '../data/docs.ts';
import type { DocsSectionId } from '../data/docs.ts';
import { RECIPES, RECIPES_KICKER, RECIPES_LEAD, RECIPES_STEPS, RECIPES_TESTED, RECIPES_TITLE } from '../data/recipes.ts';
import type { Recipe } from '../data/recipes.ts';
import { inline } from '../lib/markdown.ts';
import type { Heading } from '../lib/markdown.ts';

export const Route = createFileRoute('/recipes')({
  head: () => docHead('/recipes', RECIPES_TITLE),
  component: RecipesPage,
});

const HOW_ID = 'how';
const HEADINGS: readonly Heading[] = [{ id: HOW_ID, text: 'How each recipe works' }, ...RECIPES.map((recipe) => ({ id: recipe.id, text: recipe.title }))];
const WRITE_SECTION: DocsSectionId = 'write';

function RecipeSection({ recipe }: { readonly recipe: Recipe }) {
  const headingId = `${recipe.id}-h`;
  return (
    <section className="doc-section recipe" id={recipe.id} aria-labelledby={headingId}>
      <h2 id={headingId}>{recipe.title}</h2>
      <p>
        {LANG_LABELS[recipe.lang]}. <span dangerouslySetInnerHTML={{ __html: inline(recipe.about) }} />
      </p>
      <CodeBlock label="Install" text={recipe.install} />
      <CodeBlock label={recipe.filename} text={recipe.code} wrap={false} />
      <p>
        Framework docs:{' '}
        {recipe.docs.map((doc, index) => (
          <span key={doc.href}>
            {index === 0 ? null : ', '}
            <a href={doc.href}>{doc.label}</a>
          </span>
        ))}
        .
      </p>
    </section>
  );
}

function RecipesPage() {
  return (
    <DocPage kicker={RECIPES_KICKER} title={RECIPES_TITLE} lead={RECIPES_LEAD} headings={HEADINGS}>
      <section className="doc-section recipe" id={HOW_ID} aria-labelledby="how-h">
        <h2 id="how-h">How each recipe works</h2>
        <ul className="steps-list">
          {RECIPES_STEPS.map((step) => (
            <li key={step} dangerouslySetInnerHTML={{ __html: inline(step) }} />
          ))}
        </ul>
        <p>
          Every call and error: <Link to="/docs">the docs</Link>. The write profile in full:{' '}
          <Link to="/docs" hash={WRITE_SECTION}>
            {sectionTitle(WRITE_SECTION)}
          </Link>
          .
        </p>
      </section>
      {RECIPES.map((recipe) => (
        <RecipeSection key={recipe.id} recipe={recipe} />
      ))}
      <section className="doc-section" aria-labelledby="tested-h">
        <h2 id="tested-h">How these are checked</h2>
        <p>{RECIPES_TESTED}</p>
      </section>
    </DocPage>
  );
}
