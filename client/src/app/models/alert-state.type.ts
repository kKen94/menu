/**
 * How a timer tells that it has ended, on this phone or computer: with a notification too, which sounds when the app is
 * closed (`on`); with one that is being turned on (`starting`); with one once the person allows it (`ask`); or only with
 * the app open (`off`).
 */
export type AlertState = 'on' | 'starting' | 'ask' | 'off';
