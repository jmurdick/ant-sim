import { BuildLink } from './build-link';

/** Name of the `<meta>` tag the CI workflow stamps (.github/workflows/ci.yml, "Stamp" step). */
export const BUILD_COMMIT_META = 'build-commit';

const REPO_URL = 'https://github.com/jmurdick/ant-sim';
const SHORT_SHA_LENGTH = 7;
const COMMIT_SHA = /^[0-9a-f]{7,40}$/;

/**
 * The commit this page was built from, or null for a local build. CI replaces the tag's
 * placeholder content with the full SHA; anything that isn't a SHA means it was never stamped.
 */
export function readBuildCommit(doc: Document): string | null {
  const content = doc.querySelector(`meta[name="${BUILD_COMMIT_META}"]`)?.getAttribute('content');
  return content && COMMIT_SHA.test(content) ? content : null;
}

/** The footer link for the page's build commit, or null for a local build. */
export function readBuildLink(doc: Document): BuildLink | null {
  const sha = readBuildCommit(doc);
  if (sha === null) {
    return null;
  }
  return { label: sha.slice(0, SHORT_SHA_LENGTH), url: `${REPO_URL}/commit/${sha}` };
}
