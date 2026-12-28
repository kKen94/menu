/**
 * The syntax ESLint refuses, each piece with what to do instead, for the `no-restricted-syntax` rule. A config that
 * sets the rule again replaces its whole list, so each one passes every piece that is still refused there.
 */
export const RESTRICTED_SYNTAX = {
  /** A double cast through `unknown` silences the type checker instead of fixing the type. */
  doubleCast: [
    {
      selector: "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
      message: 'No `as unknown as`: fix the type, or narrow it with a check.',
    },
  ],
  /** The api reads its environment in one place, at startup. */
  environmentReads: [
    {
      selector: "MemberExpression[object.name='process'][property.name='env']",
      message: 'Read the environment in configs/ only: loadEnvironment() checks every variable at startup.',
    },
  ],
  /** The browser's own ways to make a request would skip the interceptors, so the client uses HttpClient. */
  rawRequests: [
    { selector: "CallExpression[callee.name='fetch']", message: 'Use HttpClient, through a facade: not fetch().' },
    {
      selector:
        "CallExpression[callee.type='MemberExpression'][callee.object.name=/^(window|globalThis|self)$/][callee.property.name='fetch']",
      message: 'Use HttpClient, through a facade: not fetch().',
    },
    { selector: "NewExpression[callee.name='XMLHttpRequest']", message: 'Use HttpClient, through a facade.' },
  ],
  /** The client reads the time in one place, so a spec can set it. */
  clockReads: [
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: 'Read the time from CLOCK (helpers/clock.helper.ts), so a spec can set it.',
    },
    {
      selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
      message: 'Read the time from CLOCK (helpers/clock.helper.ts), so a spec can set it.',
    },
  ],
};
