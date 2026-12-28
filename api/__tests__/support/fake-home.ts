import { once } from 'node:events';
import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { json } from 'node:stream/consumers';
import type { HomeEvent } from '@models';

/** The name of its webhook, which is a secret of the real one. */
const SECRET = 'a-secret-name';

/** A Home Assistant on this machine: it answers as the real one does, and its automation is the spec's. */
export interface FakeHome {
  /** The address of its webhook. */
  webhook: string;
  /** The name in that address, which nothing is to say. */
  secret: string;
  /** What it has heard, in order, each with its receipt. */
  heard: (HomeEvent & { receipt: string })[];
  /** How it answers a request; the real one says 200 even when nobody listens to the webhook. */
  answer: { status: number; headers?: Record<string, string> };
  /** What its automation does with an event, once the request has its answer; nothing, unless a spec says so. */
  automation: (event: HomeEvent & { receipt: string }) => Promise<unknown>;
  /** The content types of the requests: the real one reads the body as JSON only when they say so. */
  contentTypes: (string | undefined)[];
  /** The server itself: a spec closes it at the end. */
  server: Server;
}

/**
 * Starts one, on a free port of 127.0.0.1.
 *
 * @returns it, once it listens.
 */
export async function startFakeHome(): Promise<FakeHome> {
  const home: FakeHome = {
    webhook: '',
    secret: SECRET,
    heard: [],
    answer: { status: 200 },
    automation: async () => Promise.resolve(),
    contentTypes: [],
    server: createServer((request, response) => {
      void json(request).then(body => {
        const event = body as HomeEvent & { receipt: string };
        home.heard.push(event);
        home.contentTypes.push(request.headers['content-type']);
        response.writeHead(home.answer.status, home.answer.headers).end();
        return home.automation(event);
      });
    }).listen(0, '127.0.0.1'),
  };
  await once(home.server, 'listening');
  home.webhook = `http://127.0.0.1:${(home.server.address() as AddressInfo).port}/api/webhook/${SECRET}`;
  return home;
}
