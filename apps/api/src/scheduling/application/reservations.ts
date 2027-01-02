import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../../shared/errors/app-errors.js';
import { StoreScheduleService } from '../../tenants/index.js';
import {
  SlotRepository,
  type ReservationRequest,
  type ReservedTime,
  type SlotTime,
} from '../infrastructure/slot.repository.js';
import { WeekRepository } from '../infrastructure/week.repository.js';

export interface Reservation {
  windowId: string;
  /** As "2027-05-06", in the calendar of the store. */
  date: string;
  units: number;
}

/**
 * The places of the times. It works in the transaction of who calls, so that a refusal undoes
 * everything, the record that was just created included.
 */
@Injectable()
export class Reservations {
  constructor(
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly slots: SlotRepository,
  ) {}

  /**
   * Takes all the places asked for, or none. Gives the id of the record that keeps them. A refusal
   * is `SLOT_FULL` when only the places are missing, and `SLOT_UNAVAILABLE` otherwise.
   */
  async reserve(tx: TenantTransaction, reservation: Reservation): Promise<string> {
    assertUnits(reservation.units);
    // The week must not change between creating the record and taking the places.
    await this.weeks.shareSchedule(tx);
    const store = await this.stores.read(tx);
    await this.slots.createFromWeek(tx, reservation);
    const request = { ...reservation, ...store, now: new Date() };
    const slotId = await this.slots.takePlaces(tx, request);
    if (!slotId) throw await this.refusalOf(tx, request);
    return slotId;
  }

  private async refusalOf(tx: TenantTransaction, request: ReservationRequest): Promise<Error> {
    if (await this.slots.isOnSale(tx, request)) return new ConflictError('SLOT_FULL');
    if (await this.weeks.hasWindow(tx, request.windowId)) {
      return new ConflictError('SLOT_UNAVAILABLE');
    }
    return new NotFoundError();
  }

  /** The records of a date, which are the times that an order may be in. */
  listTimes(tx: TenantTransaction, date: string): Promise<ReservedTime[]> {
    return this.slots.listRecords(tx, date);
  }

  /** When the record that keeps the places of an order is. */
  findTime(tx: TenantTransaction, slotId: string): Promise<SlotTime> {
    return this.slots.findTime(tx, slotId);
  }

  /**
   * Gives places back, never more than are reserved. It touches only the record, so it does not
   * wait in the queue of the store.
   */
  async release(tx: TenantTransaction, slotId: string, units: number): Promise<void> {
    assertUnits(units);
    const released = await this.slots.givePlaces(tx, slotId, units);
    if (!released) throw new ConflictError('RELEASE_ABOVE_RESERVED');
  }
}

/** A negative quantity would do the opposite of what was asked. It is a mistake of who calls. */
function assertUnits(units: number): void {
  if (!Number.isInteger(units) || units < 1) throw new RangeError(`Invalid quantity: ${units}`);
}
