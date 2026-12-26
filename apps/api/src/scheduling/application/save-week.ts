import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service.js';
import { ValidationError } from '../../shared/errors/app-errors.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { findOverlap, type WeekWindow } from '../domain/week.js';
import { WeekRepository } from '../infrastructure/week.repository.js';
import { ReadWeek, type Week } from './read-week.js';

export interface NewWeek {
  minLeadHours: number;
  windows: WeekWindow[];
}

@Injectable()
export class SaveWeek {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly readWeek: ReadWeek,
  ) {}

  /** Saves the whole week and the notice, or nothing. */
  execute(tenantId: string, { minLeadHours, windows }: NewWeek): Promise<Week> {
    assertNoOverlap(windows);
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      await this.weeks.replace(tx, windows);
      await this.stores.setMinLeadHours(tx, minLeadHours);
      return this.readWeek.read(tx);
    });
  }
}

function assertNoOverlap(windows: WeekWindow[]): void {
  const overlap = findOverlap(windows);
  if (!overlap) return;

  throw new ValidationError(
    overlap.map((index) => ({ path: `windows.${index}`, code: 'WINDOWS_OVERLAP' })),
  );
}
