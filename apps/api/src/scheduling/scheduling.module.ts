import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/index.js';
import { Reservations } from './application/reservations.js';
import { ReadWeek } from './application/read-week.js';
import { SaveWeek } from './application/save-week.js';
import { SlotRepository } from './infrastructure/slot.repository.js';
import { WeekRepository } from './infrastructure/week.repository.js';
import { ScheduleController } from './presentation/schedule.controller.js';

/** When each store prepares its arrangements, and how many fit. */
@Module({
  imports: [TenantsModule],
  controllers: [ScheduleController],
  providers: [ReadWeek, SaveWeek, Reservations, WeekRepository, SlotRepository],
  exports: [Reservations],
})
export class SchedulingModule {}
