import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request } from 'node:http';

/** The answer to a request of which only the headers were sent. */
export interface HeadersOnlyAnswer {
  status: number | undefined;
  headers: IncomingHttpHeaders;
  body: string;
}

/**
 * Sends the headers of a POST, which announce a body, and never the body: the answer has to come without it. A client
 * that sends the body too would now and then find the connection closed on it, and miss the answer.
 *
 * @param url - where to send it.
 * @param headers - the headers, `Content-Length` included.
 * @returns the whole answer.
 */
export async function postHeadersOnly(url: string | URL, headers: OutgoingHttpHeaders): Promise<HeadersOnlyAnswer> {
  return new Promise((resolve, reject) => {
    const call = request(url, { method: 'POST', headers });
    call.once('error', reject);
    call.once('response', response => {
      let body = '';
      response.setEncoding('utf8').on('data', (chunk: string) => (body += chunk));
      response.once('end', () => {
        resolve({ status: response.statusCode, headers: response.headers, body });
        call.destroy();
      });
    });
    call.flushHeaders();
  });
}
