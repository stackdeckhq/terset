// /try: the converter on its own page, with TOON beside compact JSON and a verdict that
// says when to keep JSON. The TOON encoder loads only with this page.
import { Link, createFileRoute } from '@tanstack/react-router';
import { DocPage, docHead } from '../components/DocPage.tsx';
import { Converter } from '../components/home/Converter.tsx';
import { toonBest } from '../lib/toon.ts';

const TITLE = 'Try Terset on your JSON';
const LEAD = 'Paste JSON records or pick a sample. See the table, its rules line, and its size next to compact JSON and TOON.';

export const Route = createFileRoute('/try')({
  head: () => docHead('/try', TITLE),
  component: TryPage,
});

function TryPage() {
  return (
    <DocPage kicker="Converter" title={TITLE} lead={LEAD}>
      <div className="try">
        <Converter toon={toonBest} />
        <p className="try-next">
          Sizes are in bytes until you show tokens. For token counts on every case, see the <Link to="/benchmark">benchmark</Link>. To use it in code, <Link to="/docs" hash="install">install Terset</Link>.
        </p>
      </div>
    </DocPage>
  );
}
