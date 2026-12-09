import { readBuildCommit, readBuildLink } from './build-commit';

const SHA = '25a7533f0c1d2e3b4a5968778695a4b3c2d1e0f9';

function pageWith(metaContent?: string): Document {
  const doc = document.implementation.createHTMLDocument();
  if (metaContent !== undefined) {
    const meta = doc.createElement('meta');
    meta.name = 'build-commit';
    meta.content = metaContent;
    doc.head.append(meta);
  }
  return doc;
}

describe('readBuildCommit', () => {
  it.each([[SHA], ['25a7533']])('readBuildCommit_stampedSha%s_returnsSha', (sha) => {
    expect(readBuildCommit(pageWith(sha))).toBe(sha);
  });

  it.each([['local'], [''], ['not-a-sha!'], ['25a753'], [SHA + 'a'], [SHA.toUpperCase()]])(
    'readBuildCommit_unstampedContent%j_returnsNull',
    (content) => {
      expect(readBuildCommit(pageWith(content))).toBeNull();
    },
  );

  it('readBuildCommit_noMetaTag_returnsNull', () => {
    expect(readBuildCommit(pageWith())).toBeNull();
  });
});

describe('readBuildLink', () => {
  it('readBuildLink_stampedSha_linksShortShaToCommit', () => {
    expect(readBuildLink(pageWith(SHA))).toEqual({
      label: 'deliberately-wrong',
      url: `https://github.com/jmurdick/ant-sim/commit/${SHA}`,
    });
  });

  it('readBuildLink_unstamped_returnsNull', () => {
    expect(readBuildLink(pageWith('local'))).toBeNull();
  });
});
