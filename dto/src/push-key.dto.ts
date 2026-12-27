import { IsString } from 'class-validator';

/** What a browser needs to ask for the api's notifications. */
export class PushKeyDto {
  /** The api's public key (VAPID), in base64url: the browser gives the notifications to its owner alone. */
  @IsString()
  publicKey!: string;
}
