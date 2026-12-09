// The home FAQ: short answers that search engines and LLMs can quote as written.
import { HOME_FAQ } from '../../data/home-faq.ts';

export function HomeFaq() {
  return (
    <section className="step faq" id="faq" aria-labelledby="h-faq">
      <h2 id="h-faq">Questions, answered.</h2>
      <dl className="faq-list">
        {HOME_FAQ.map((item) => (
          <div key={item.question}>
            <dt>{item.question}</dt>
            <dd>{item.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
