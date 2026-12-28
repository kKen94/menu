import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import GithubSlugger from 'github-slugger';
import type { Nodes, Root } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString as plainText } from 'mdast-util-to-string';
import { describe, expect, it } from 'vitest';
import { REPO_FILES } from '../mocks/repo.mock.ts';
import { REPO_ROOT } from '../support/paths.ts';
import { repoFiles } from './_helpers.ts';
import { WEB_LINK } from './_rules.ts';

// The links of every Markdown file in the repo, not only the api's: the api is the workspace with the test runner. A
// link breaks when a file or a heading is renamed, and nothing else notices: GitHub shows the page with a dead link.

/** What the check needs to know of a repo. Paths are relative to its root, with forward slashes. */
interface Repo {
  files: ReadonlySet<string>;
  folders: ReadonlySet<string>;
  anchorsOf: (file: string) => ReadonlySet<string>;
}

/**
 * Lists the folders that hold some files, since a link may point to a folder.
 *
 * @param files - paths relative to the repo's root, with forward slashes.
 * @returns every folder on the way to each file, and `''` for the root itself.
 */
function foldersOf(files: Iterable<string>): Set<string> {
  const folders = new Set(['']);
  for (const file of files) {
    for (let folder = posix.dirname(file); folder !== '.'; folder = posix.dirname(folder)) folders.add(folder);
  }
  return folders;
}

/**
 * Visits a node and everything under it, depth first.
 *
 * @param node - where to start.
 * @param onNode - called once for each node.
 */
function walk(node: Nodes, onNode: (node: Nodes) => void): void {
  onNode(node);
  if ('children' in node) for (const child of node.children) walk(child, onNode);
}

/**
 * Lists the anchors GitHub gives the headings of a Markdown file, by its own rule (github-slugger): `## 6. Decisions`
 * becomes `#6-decisions`, and a repeated heading gets `-1`, `-2`.
 *
 * @param tree - the file's syntax tree.
 * @returns the anchors, without the `#`.
 */
function anchorsIn(tree: Root): Set<string> {
  const slugger = new GithubSlugger();
  const anchors = new Set<string>();
  walk(tree, node => {
    if (node.type === 'heading') anchors.add(slugger.slug(plainText(node)));
  });
  return anchors;
}

/**
 * @param text - a piece of a URL.
 * @returns the text with its `%XX` escapes decoded, or `undefined` when they are malformed.
 */
function decoded(text: string): string | undefined {
  try {
    return decodeURIComponent(text);
  } catch {
    return undefined;
  }
}

/**
 * Says what is wrong with a link, if anything. The target is resolved as GitHub does: relative to the file, or to the
 * repo's root when it starts with `/`. Names are compared as written, case included: macOS ignores case, GitHub does not.
 *
 * @param file - the file the link is in.
 * @param url - the link's target, as written.
 * @param repo - the files, folders and anchors the link may point to.
 * @returns the problem, or `undefined` when the link works.
 */
function problemWith(file: string, url: string, repo: Repo): string | undefined {
  if (WEB_LINK.test(url)) return undefined;
  const hashAt = url.indexOf('#');
  const [rawPath = ''] = (hashAt === -1 ? url : url.slice(0, hashAt)).split('?');
  const fragment = hashAt === -1 ? '' : url.slice(hashAt + 1);
  const path = decoded(rawPath);
  if (path === undefined) return 'malformed escape in the path';
  const joined = path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(file), path);
  const normalized = path === '' ? file : posix.normalize(joined).replace(/\/$/, '');
  const target = normalized === '.' ? '' : normalized;
  if (target === '..' || target.startsWith('../')) return 'outside the repo';
  if (!repo.files.has(target) && !repo.folders.has(target)) return 'no such file in the repo';
  if (fragment === '' || !target.endsWith('.md')) return undefined;
  const anchor = decoded(fragment);
  return anchor !== undefined && repo.anchorsOf(target).has(anchor)
    ? undefined
    : `no heading #${fragment} in ${target}`;
}

/**
 * Lists the links of a Markdown file that would break on GitHub: links, images and link definitions. Web links are not
 * followed: the check runs offline.
 *
 * @param file - the Markdown file.
 * @param tree - its syntax tree.
 * @param repo - the files, folders and anchors its links may point to.
 * @returns one line per broken link, with its line number; empty when every link works.
 */
function brokenLinks(file: string, tree: Root, repo: Repo): string[] {
  const broken: string[] = [];
  walk(tree, node => {
    if (node.type !== 'link' && node.type !== 'image' && node.type !== 'definition') return;
    const problem = problemWith(file, node.url, repo);
    if (problem !== undefined) broken.push(`line ${node.position?.start.line ?? '?'}: ${node.url} (${problem})`);
  });
  return broken;
}

describe('Given the rule that every link in the documentation works', () => {
  const fakeRepo: Repo = {
    files: new Set(REPO_FILES),
    folders: foldersOf(REPO_FILES),
    anchorsOf: () => new Set(['setup', 'setup-1']),
  };

  describe('When the rule checks links written to pass it, from docs/guide.md', () => {
    it.each([
      ['a file in a subfolder', 'adr/0001-first.md'],
      ['a file from the root, with a leading slash', '/README.md'],
      ['a folder', 'adr/'],
      ['the root', '..'],
      ['a heading in another file', 'adr/0001-first.md#setup'],
      ['a repeated heading in the same file', '#setup-1'],
      ['a name with an escaped space', 'my%20notes.md'],
      ['a line of a file that is not Markdown', '../package.json#L3'],
      ['a web page, which is not followed', 'https://example.com/missing#nowhere'],
      ['an email address', 'mailto:someone@example.com'],
    ])('Then %s passes', (_case, url) => {
      expect.assertions(1);

      expect(problemWith('docs/guide.md', url, fakeRepo)).toBeUndefined();
    });
  });

  describe('When the rule checks links written to break it, from docs/guide.md', () => {
    it.each([
      ['a file that does not exist', 'adr/0002-missing.md', 'no such file in the repo'],
      ['a name in the wrong case', '../readme.md', 'no such file in the repo'],
      ['a file git ignores, such as a local .env', '../.env', 'no such file in the repo'],
      ['a heading that does not exist', 'adr/0001-first.md#nowhere', 'no heading #nowhere in docs/adr/0001-first.md'],
      ['a path out of the repo', '../../outside.md', 'outside the repo'],
      ['a malformed escape', 'my%zznotes.md', 'malformed escape in the path'],
    ])('Then %s is reported', (_case, url, expected) => {
      expect.assertions(1);

      expect(problemWith('docs/guide.md', url, fakeRepo)).toBe(expected);
    });

    it('Then links, images and link definitions are all checked, each with its line', () => {
      expect.assertions(1);

      const tree = fromMarkdown('[a](gone.md)\n\n![b](gone.png)\n\n[c]: gone.txt\n\n[d](https://example.com)\n');

      expect(brokenLinks('docs/guide.md', tree, fakeRepo)).toEqual([
        'line 1: gone.md (no such file in the repo)',
        'line 3: gone.png (no such file in the repo)',
        'line 5: gone.txt (no such file in the repo)',
      ]);
    });

    it('Then headings get the anchors GitHub gives them', () => {
      expect.assertions(1);

      const tree = fromMarkdown('# Setup\n\n## Setup\n\n## 6. Decisions on `npm ci`\n');

      expect([...anchorsIn(tree)]).toEqual(['setup', 'setup-1', '6-decisions-on-npm-ci']);
    });
  });

  describe('When the rule checks the repo', () => {
    const files = repoFiles();
    const markdownFiles = files.filter(file => file.endsWith('.md')).toSorted();
    const trees = new Map(markdownFiles.map(file => [file, fromMarkdown(readFileSync(join(REPO_ROOT, file), 'utf8'))]));
    const repo: Repo = {
      files: new Set(files),
      folders: foldersOf(files),
      anchorsOf: file => {
        const tree = trees.get(file);
        return tree === undefined ? new Set() : anchorsIn(tree);
      },
    };

    it('Then git lists its Markdown files, the READMEs among them', () => {
      expect.assertions(1);

      // A wrong list would check nothing and pass.
      expect(markdownFiles).toEqual(expect.arrayContaining(['README.md', 'api/README.md', 'docs/adr/README.md']));
    });

    it.each([...trees])('Then %s has no broken link', (file, tree) => {
      expect.assertions(1);

      expect(brokenLinks(file, tree, repo), 'fix the link, or the name it points to').toEqual([]);
    });
  });
});
