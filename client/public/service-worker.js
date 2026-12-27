// The app's service worker: Angular's, with a limit on how long a page waits for the network.
//
// A page that opens asks the network first (`navigationRequestStrategy` in ngsw-config.json), and opens from the copy
// kept in the browser when that fails. Where the signal is weak, as at the back of a shop, the network neither answers
// nor fails, and the page would stay blank: past the limit it counts as missing. Everything else the app asks for has
// no limit here.
const PAGE_LIMIT_MS = 3000;

const ask = self.fetch;

// Angular's worker asks the network through `self.fetch`, so it is replaced before that worker starts.
self.fetch = (request, options) => {
  const answer = ask(request, options);
  if (request.mode !== 'navigate') return answer;
  const limit = new Promise((_resolve, reject) => {
    setTimeout(() => reject(new TypeError('The network did not answer in time.')), PAGE_LIMIT_MS);
  });
  return Promise.race([answer, limit]);
};

importScripts('./ngsw-worker.js');
