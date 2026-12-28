import { IsString } from 'class-validator';

/** What Home Assistant sends back once it has done what an event asks for. */
export class HomeReceiptDto {
  /** The `receipt` of that event. */
  @IsString()
  receipt!: string;
}
