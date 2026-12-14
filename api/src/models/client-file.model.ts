/** One file of the client's build, read into memory at start, with the headers it is served with. */
export interface ClientFile {
  /** The file's bytes. */
  body: Buffer;
  /** The `Content-Type` it is served with. */
  type: string;
  /** A strong ETag, from the hash of the bytes: a browser that has them gets a 304 instead. */
  etag: string;
  /** The `Cache-Control` it is served with: kept for a year when its name carries a hash, asked for again otherwise. */
  cacheControl: string;
}

/** The client's build, by the path a browser asks for (`/index.html`, `/icons/icon-192.png`). */
export type ClientFiles = ReadonlyMap<string, ClientFile>;
