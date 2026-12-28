import { CONSTANTS } from '@constants';
import type { FieldProblem, NewAlarm } from '@models';
import { blankProblems, lengthProblems, rangeProblems } from './field-problems.helper.ts';

/**
 * Checks the id of an alarm.
 *
 * @param id - the id, from the address.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function alarmIdProblems(id: string): FieldProblem[] {
  return CONSTANTS.ALARM.ID_PATTERN.test(id) ? [] : [{ field: 'id', problem: 'is not a UUID in lower case' }];
}

/**
 * Checks an alarm.
 *
 * @param alarm - when it is to ring, what its notification says, and what the timer is called until then.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function alarmProblems({ seconds, title, body, path, runningTitle, runningBody }: NewAlarm): FieldProblem[] {
  const { SECONDS, MAX_LENGTH } = CONSTANTS.ALARM;
  return [
    ...rangeProblems('seconds', seconds, SECONDS, 'the time an alarm waits'),
    ...blankProblems('title', title),
    ...lengthProblems('title', title, MAX_LENGTH.TITLE),
    ...blankProblems('body', body),
    ...lengthProblems('body', body, MAX_LENGTH.BODY),
    ...lengthProblems('path', path, MAX_LENGTH.PATH),
    ...(isPage(path) ? [] : [{ field: 'path', problem: 'is not a page of the app: it starts with one slash' }]),
    ...blankProblems('runningTitle', runningTitle),
    ...lengthProblems('runningTitle', runningTitle, MAX_LENGTH.TITLE),
    ...blankProblems('runningBody', runningBody),
    ...lengthProblems('runningBody', runningBody, MAX_LENGTH.BODY),
  ];
}

/**
 * @param path - where a press on the notification leads.
 * @returns whether it stays on the site: `//other.site` starts with a slash too, and so does `/\other.site`.
 */
function isPage(path: string): boolean {
  const { ANY_SITE } = CONSTANTS.ALARM;
  return path.startsWith('/') && URL.canParse(path, ANY_SITE) && new URL(path, ANY_SITE).origin === ANY_SITE;
}
