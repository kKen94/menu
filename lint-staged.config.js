/**
 * What the pre-commit hook checks, on the staged files only. It reports and changes nothing: the fix is the author's to
 * make and to stage.
 */
export default {
  '*': ['prettier --check --ignore-unknown', 'secretlint --maskSecrets'],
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
