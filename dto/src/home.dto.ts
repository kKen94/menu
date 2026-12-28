import { IsBoolean } from 'class-validator';

/** Whether Home Assistant is there for the timers. */
export class HomeDto {
  /** Whether the api has an address to tell it of a timer: it answered through it, when it was connected. */
  @IsBoolean()
  connected!: boolean;
}
