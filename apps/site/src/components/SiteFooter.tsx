// The shared footer: lockup, tagline, the StackDeck attribution and three link columns.
// The "For agents" column puts every plain text route in the HTML of every page, so an
// agent that reads any page without script can find the text versions.
import { Link } from '@tanstack/react-router';
import { CRATES_URL, GO_PKG_URL, MORE_NAV, NAV, NPM_URL, PACKAGE_LICENSE, PYPI_URL, RAW_FILES, REPO_URL, TAGLINE } from '../data/site.ts';
import type { RawFile } from '../data/site.ts';
import { BrandLockup } from './BrandMark.tsx';

const PROJECT_LINKS: readonly { readonly label: string; readonly href: string }[] = [
  { label: 'npm package', href: NPM_URL },
  { label: 'PyPI package', href: PYPI_URL },
  { label: 'crates.io package', href: CRATES_URL },
  { label: 'Go package', href: GO_PKG_URL },
  { label: 'GitHub repository', href: REPO_URL },
];

/** Every text route, in the reading order RAW_FILES keeps. */
export const FOOTER_AGENT_FILES: readonly RawFile[] = RAW_FILES;

export function SiteFooter() {
  return (
    <footer className="wrap footer">
      <div className="foot">
        <div>
          <Link to="/" className="brand" aria-label="Terset home">
            <BrandLockup size={26} />
          </Link>
          <p>{TAGLINE}</p>
          <a href="https://stackdeck.dev/builders" className="pwr group mt-5 inline-flex items-center gap-2 text-faint" aria-label="Powered by StackDeck">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em]">Powered by</span>
            <img src="/stackdeck-mark.png" alt="" width="15" height="15" loading="lazy" decoding="async" className="size-[15px] opacity-85 group-hover:opacity-100" />
            <span className="text-[12.5px] font-medium text-muted group-hover:text-fg">StackDeck</span>
          </a>
        </div>
        <div>
          <h2>Pages</h2>
          <ul>
            {[...NAV, ...MORE_NAV].map((item) => (
              <li key={item.label}>
                <Link to={item.to} {...(item.hash === undefined ? {} : { hash: item.hash })}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Project</h2>
          <ul>
            {PROJECT_LINKS.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>For agents</h2>
          <ul className="foot-files">
            {FOOTER_AGENT_FILES.map((file) => (
              <li key={file.path}>
                <a href={file.path}>{file.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="bottom">
        <span>© 2026 TrueWear, LLC. {PACKAGE_LICENSE} license.</span>
      </div>
    </footer>
  );
}
