// The worker entry. It runs the default TanStack Start handler and adds the security headers.
// A path that ends in copied punctuation is sent to the clean path first.
import handler, { createServerEntry } from '@tanstack/react-start/server-entry';
import { checkSiteData } from './data/data-check.ts';
import { cleanLinkRedirect } from './lib/link-cleanup.ts';
import { withSecurityHeaders } from './lib/security-headers.ts';

// The browser gets the site data unparsed. Checking it here fails the prerender, and so
// `pnpm build`, when a data file does not match its schema.
checkSiteData();

export default createServerEntry({
  async fetch(request, opts) {
    const redirect = cleanLinkRedirect(new URL(request.url));
    return withSecurityHeaders(redirect ?? (await handler.fetch(request, opts)));
  },
});
