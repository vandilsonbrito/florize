import { Body, Controller, Get, Put } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ReadWeek, type Week } from '../application/read-week.js';
import { SaveWeek, type NewWeek, type SavedWeek } from '../application/save-week.js';
import { saveWeekSchema } from './save-week.schema.js';

/** The schedule of the store of who is signed in. Staff reads it, and only the owner changes it. */
@Controller('store/schedule')
export class ScheduleController {
  constructor(
    private readonly readWeek: ReadWeek,
    private readonly saveWeek: SaveWeek,
  ) {}

  @Get()
  read(@Current() { store }: CurrentAccess): Promise<Week> {
    return this.readWeek.execute(store!.tenantId);
  }

  @Put()
  @Access('owner')
  save(
    @Current() { store }: CurrentAccess,
    @Body({ schema: saveWeekSchema }) input: NewWeek,
  ): Promise<SavedWeek> {
    return this.saveWeek.execute(store!.tenantId, input);
  }
}
