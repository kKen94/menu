/**
 * Commit messages are conventional commits, `type(scope): Subject`. The scope and the subject may use any case: the
 * history writes `docs(ADR): Accept the base versions`.
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-case': [0],
    'subject-case': [0],
  },
};
