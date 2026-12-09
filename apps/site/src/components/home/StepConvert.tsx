// Step 2: the live converter. Paste JSON, get the table from the real encoder.
// /try has the same converter with TOON and a verdict added.
import { Link } from '@tanstack/react-router';
import { Converter } from './Converter.tsx';
import { Step } from './Step.tsx';

export { copyable } from './Converter.tsx';

export function StepConvert() {
  return (
    <Step id="b2" title="Paste rows. Get the table.">
      <Converter />
      <p className="conv-more">
        <Link to="/try">Compare with TOON on the full page</Link>
      </p>
    </Step>
  );
}
