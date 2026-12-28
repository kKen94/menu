/** Angular's worker prepares the app at once on localhost, and in its idle time anywhere else. */
export const ORIGIN = 'http://localhost';

/** The release installed on the phone, by path: a page, and the script it loads. */
export const INSTALLED_RELEASE = {
  '/index.html': 'the page kept on the phone',
  '/main-1.js': 'the script kept on the phone',
} as const;

/** The release that comes after it. */
export const NEXT_RELEASE = {
  '/index.html': 'the page of the next release',
  '/main-2.js': 'the script of the next release',
} as const;

/** The one after that. */
export const THIRD_RELEASE = {
  '/index.html': 'the page of the third release',
  '/main-3.js': 'the script of the third release',
} as const;

/** What the server gives at any other address. */
export const SERVER_PAGE = 'the page of the server';
