import { IsString } from 'class-validator';

/** A phone or a computer that wants the notifications, with what its browser gives for it: a `PushSubscription`. */
export class PushDeviceDto {
  /** The address of its browser's push service, which is its own and tells it from every other. */
  @IsString()
  endpoint!: string;

  /** Its public key, which the notifications are encrypted for. */
  @IsString()
  p256dh!: string;

  /** The secret the encryption takes too. */
  @IsString()
  auth!: string;

  /** Where the app is for this device, such as `https://menu.example.com`: a press on a notification opens a page there. */
  @IsString()
  origin!: string;
}
