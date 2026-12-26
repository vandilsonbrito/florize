import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service.js';
import { ValidationError } from '../../shared/errors/app-errors.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { diffWeek, findOverlap, type WeekWindow } from '../domain/week.js';
import { SlotRepository } from '../infrastructure/slot.repository.js';
import { WeekRepository } from '../infrastructure/week.repository.js';
import { ReadWeek, type Week } from './read-week.js';

export interface NewWeek {
  minLeadHours: number;
  windows: WeekWindow[];
}

export interface SavedWeek extends Week {
  /** The dates, from today on, where a change of this save did not take effect. */
  unchangedDates: string[];
}

@Injectable()
export class SaveWeek {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly slots: SlotRepository,
    private readonly readWeek: ReadWeek,
  ) {}

  /** Saves the whole week and the notice, or nothing. */
  execute(tenantId: string, { minLeadHours, windows }: NewWeek): Promise<SavedWeek> {
    assertNoOverlap(windows);
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      const changes = diffWeek(await this.weeks.list(tx), windows);
      await this.weeks.replace(tx, windows);
      await this.stores.setMinLeadHours(tx, minLeadHours);
      const week = await this.readWeek.read(tx);
      const kept = await this.slots.listKeptDates(tx, { from: week.today, ...changes });
      return { ...week, unchangedDates: kept };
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
