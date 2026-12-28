// The app's service worker: Angular's, with a net under it (ADR 0027).
//
// Angular's opens every page from the copy on the phone, so the app is there at once whatever the signal is, and brings
// a new release down meanwhile. It asks the network through `self.fetch`, replaced here before it starts, because of two
// things it takes badly:
//
// - An answer to ngsw.json, the list of the files of a release, that is not the app's. While the app is away, or once the
//   login has expired, what stands in front of the server answers by itself, and a 404 is for Angular's worker the order
//   to remove the app from the phone. Here it is no answer at all, as without a network.
// - A release that comes down in part. From then on, until the browser stops it, Angular's worker leaves the pages that
//   open to the network, and their files too. Here what is on the phone takes the place of a network that is missing,
//   late or without the app.
const LIMIT_MS = 3000;

const ask = self.fetch;

self.fetch = async (request, options) => {
  const isList = new URL(request.url).pathname === '/ngsw.json';
  const kept = await keptFor(request);
  try {
    const answer = await (kept ? inTime(ask(request, options)) : ask(request, options));
    if (isList ? !isOfApp(answer) : kept && isRefusal(answer)) throw new TypeError('The app is away.');
    return answer;
  } catch (error) {
    if (kept) return kept;
    throw error;
  }
};

// A page, whichever it is, and what one is made of: its scripts, its styles, its font. What a page asks the api is not
// kept, and neither is what Angular's worker brings down by itself: both have no destination.
async function keptFor(request) {
  if (request.mode === 'navigate') return caches.match('/index.html', { ignoreVary: true });
  return request.destination ? caches.match(request, { ignoreVary: true }) : undefined;
}

// Where the signal is weak, as at the back of a shop, the network neither answers nor fails.
function inTime(answer) {
  const limit = new Promise((_resolve, reject) => {
    setTimeout(() => reject(new TypeError('The network did not answer in time.')), LIMIT_MS);
  });
  return Promise.race([answer, limit]);
}

// A login answers with a page of its own, or with a 401.
function isOfApp(answer) {
  return answer.ok && (answer.headers.get('Content-Type') ?? '').includes('json');
}

// Not the login's answer to a page, which leads to the login and has no status: it goes through.
function isRefusal(answer) {
  return answer.status >= 400;
}

importScripts('./ngsw-worker.js');
