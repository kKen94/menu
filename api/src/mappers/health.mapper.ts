import { HealthDto } from 'dto';
import type { HealthReport } from '@models';

/**
 * Turns the service's health report into the dto the client reads.
 *
 * Golden example of a mapper: a pure function from a model to a dto, or back, and the only place where the two shapes
 * meet, so a change on either side changes one file.
 *
 * @param report - the health report from HealthService.
 * @returns the dto `GET /api/health` answers with.
 */
export function toHealthDto(report: HealthReport): HealthDto {
  return Object.assign(new HealthDto(), { status: report.status, version: report.version, database: report.database });
}
