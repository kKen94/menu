/** The api's health as the service sees it, before the mapper turns it into the `HealthDto` the client reads. */
export interface HealthReport {
  /** `ok` whenever the api can answer. */
  status: 'ok';
  /** The running build's version. */
  version: string;
}
