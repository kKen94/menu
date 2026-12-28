import { IsString } from 'class-validator';

/** Where Home Assistant hears of the timers. */
export class HomeWebhookDto {
  /** The address of a webhook of it, such as `http://192.0.2.10:8123/api/webhook/a-secret-name`. */
  @IsString()
  webhook!: string;
}
