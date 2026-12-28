import type { RulesetDefinition } from '@stoplight/spectral-core';
import { oas } from '@stoplight/spectral-rulesets';

/**
 * Spectral's rules for OpenAPI, the recommended set. A rule that does not fit this api is turned off here, with its
 * reason; none is made milder.
 */
export const RULESET: RulesetDefinition = {
  // spectral-rulesets declares each rule's severity as any string or number, not as the values Spectral accepts.
  extends: [[oas as RulesetDefinition, 'recommended']],
  rules: {
    // A contact tells the users of a public api whom to ask. This one has a single client, built from the same
    // repository, which is where any question goes.
    'info-contact': 'off',
  },
};
