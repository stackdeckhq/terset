// A link copied out of Markdown or a sentence can keep the punctuation that came after it,
// such as "/llms.txt)" or "/format).". No page or file ends in one of these marks, so the
// worker sends such a request to the clean path, where it would otherwise be a 404.

/** The marks that follow a link in prose or Markdown, at the end of the path. */
const COPIED_TAIL = /[).,:;]+$/u;

/** A permanent redirect to the path without its copied punctuation, or null for a clean path. */
export function cleanLinkRedirect(url: URL): Response | null {
  const clean = url.pathname.replace(COPIED_TAIL, '');
  if (clean === url.pathname) return null;
  return new Response(null, { status: 301, headers: { location: `${clean === '' ? '/' : clean}${url.search}` } });
}
