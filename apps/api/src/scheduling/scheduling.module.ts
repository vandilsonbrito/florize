import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/index.js';
import { AdjustCapacity } from './application/adjust-capacity.js';
import { BlockWindow } from './application/block-window.js';
import { ListBlocks } from './application/list-blocks.js';
import { ReadDay } from './application/read-day.js';
import { Reservations } from './application/reservations.js';
import { ReadWeek } from './application/read-week.js';
import { SaveWeek } from './application/save-week.js';
import { ClosureRepository } from './infrastructure/closure.repository.js';
import { SlotRepository } from './infrastructure/slot.repository.js';
import { WeekRepository } from './infrastructure/week.repository.js';
import { DaysController } from './presentation/days.controller.js';
import { ScheduleController } from './presentation/schedule.controller.js';

/** When each store prepares its arrangements, and how many fit. */
@Module({
  imports: [TenantsModule],
  controllers: [ScheduleController, DaysController],
  providers: [
    ReadWeek,
    SaveWeek,
    ReadDay,
    AdjustCapacity,
    BlockWindow,
    ListBlocks,
    Reservations,
    WeekRepository,
    SlotRepository,
    ClosureRepository,
  ],
  exports: [Reservations],
})
export class SchedulingModule {}
