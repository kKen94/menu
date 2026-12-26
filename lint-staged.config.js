/**
 * What the pre-commit hook does, on the staged files only. Prettier comes first and rewrites what is out of place: its
 * changes go into the commit. The other tools only report, and what they find is the author's to fix and to stage. The
 * hook runs one task at a time (`--concurrent false`), so none reads a file that Prettier is still writing.
 */
export default {
  '*': ['prettier --write --ignore-unknown', 'secretlint --maskSecrets'],
  '{api,dto}/**/*.ts': 'eslint --max-warnings 0 --no-warn-ignored',
  // The client's types come from dto and from the SDK generated from the contract, which git ignores: both are built
  // first.
  'client/**/*.{ts,html}': files => [
    'npm run build -w dto',
    'npm run generate:api -w client',
    `eslint --max-warnings 0 --no-warn-ignored ${files.map(file => JSON.stringify(file)).join(' ')}`,
  ],
  // Stylelint is the client's: it checks the client's stylesheets, through the client's script.
  'client/**/*.css': () => 'npm run lint:css -w client',
  // A renamed or edited document can break a link in another one, so every document's links are checked.
  '*.md': () => 'npm run test:links',
};
