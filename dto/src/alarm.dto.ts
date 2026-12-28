import { IsInt, IsOptional, IsString } from 'class-validator';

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

  /** What the timer is called while it runs, by what shows it, such as Home Assistant. Without it, the `title`. */
  @IsOptional()
  @IsString()
  runningTitle?: string;

  /** What is said of it under that. Without it, the `body`. */
  @IsOptional()
  @IsString()
  runningBody?: string;
}
