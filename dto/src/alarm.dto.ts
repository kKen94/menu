import { IsInt, IsString } from 'class-validator';

/** The alarm of a timer: when it rings, and the notification that says so. */
export class AlarmDto {
  /** In how many seconds it rings, from when the api hears of it. */
  @IsInt()
  seconds!: number;

  /** What the notification says first, in the words of whoever set the timer. */
  @IsString()
  title!: string;

  /** The rest of what it says. */
  @IsString()
  body!: string;

  /** The page of the app that a press on it opens: a path, such as `/ricette/tagliolini-limone`. */
  @IsString()
  path!: string;
}
