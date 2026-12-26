import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/index.js';
import { ReadWeek } from './application/read-week.js';
import { SaveWeek } from './application/save-week.js';
import { WeekRepository } from './infrastructure/week.repository.js';
import { ScheduleController } from './presentation/schedule.controller.js';

/** When each store prepares its arrangements, and how many fit. */
@Module({
  imports: [TenantsModule],
  controllers: [ScheduleController],
  providers: [ReadWeek, SaveWeek, WeekRepository],
})
export class SchedulingModule {}
