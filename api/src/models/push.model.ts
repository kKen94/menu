/** A phone or a computer that wants the notifications, as its browser describes it (`PushSubscription`). */
export interface PushDevice {
  /** The address of its browser's push service, which is the device's own: whoever knows it is close to writing there. */
  endpoint: string;
  /** Its public key, in base64url. */
  p256dh: string;
  /** The secret the encryption takes too, in base64url. */
  auth: string;
  /** Where the app is for it: scheme and host. */
  origin: string;
}

/** The keys the api signs its notifications with (VAPID, RFC 8292), in base64url. */
export interface PushKeys {
  /** The point of the curve, not compressed: a device asks for the notifications of whoever has this key. */
  publicKey: string;
  /** The secret half, which never leaves the api: not even the log has it. */
  privateKey: string;
}

/** What a notification says, in the words of the page that asked for it. */
export interface PushNotification {
  title: string;
  body: string;
  /** The page of the app that a press on it opens: a path. */
  path: string;
}
