/**
 * What the pre-commit hook checks, on the staged files only. It reports and changes nothing: the fix is the author's to
 * make and to stage.
 */
export default {
  '*': ['prettier --check --ignore-unknown', 'secretlint --maskSecrets'],
  '{api,dto}/**/*.ts': 'eslint --max-warnings 0 --no-warn-ignored',
  // A renamed or edited document can break a link in another one, so every document's links are checked.
  '*.md': () => 'npm run test:links',
};
