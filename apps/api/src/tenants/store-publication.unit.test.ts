import { describe, expect, it } from 'vitest';
import { findPublicationGaps, type PublicationGap } from './store-publication.js';

const COMPLETE = {
  phone: '41900000210',
  pickupAddress: 'Rua das Camélias, 210',
  isPickupEnabled: true,
  hasActiveDeliveryArea: false,
};

describe('publication rule', () => {
  const PHONE = COMPLETE.phone;
  const ADDRESS = COMPLETE.pickupAddress;

  // phone, pickup address, pickup on, active delivery area, what is missing.
  it.each<[string | null, string | null, boolean, boolean, PublicationGap[]]>([
    [PHONE, ADDRESS, true, true, []],
    [PHONE, ADDRESS, true, false, []],
    [PHONE, ADDRESS, false, true, []],
    [PHONE, ADDRESS, false, false, ['deliveryMethod']],
    [PHONE, null, true, true, ['pickupAddress']],
    [PHONE, null, true, false, ['pickupAddress']],
    [PHONE, null, false, true, []],
    [PHONE, null, false, false, ['deliveryMethod']],
    [null, ADDRESS, true, true, ['phone']],
    [null, ADDRESS, true, false, ['phone']],
    [null, ADDRESS, false, true, ['phone']],
    [null, ADDRESS, false, false, ['phone', 'deliveryMethod']],
    [null, null, true, true, ['phone', 'pickupAddress']],
    [null, null, true, false, ['phone', 'pickupAddress']],
    [null, null, false, true, ['phone']],
    [null, null, false, false, ['phone', 'deliveryMethod']],
  ])(
    'RN-23 covers every combination: phone %s, address %s, pickup %s, area %s',
    (phone, pickupAddress, isPickupEnabled, hasActiveDeliveryArea, gaps) => {
      expect(
        findPublicationGaps({ phone, pickupAddress, isPickupEnabled, hasActiveDeliveryArea }),
      ).toEqual(gaps);
    },
  );

  it('CONF-26 accepts a store with phone and an active delivery area', () => {
    const store = { ...COMPLETE, isPickupEnabled: false, hasActiveDeliveryArea: true };

    expect(findPublicationGaps(store)).toEqual([]);
  });

  it('CONF-48 accepts no pickup address when a delivery area is active', () => {
    const store = {
      ...COMPLETE,
      pickupAddress: null,
      isPickupEnabled: false,
      hasActiveDeliveryArea: true,
    };

    expect(findPublicationGaps(store)).toEqual([]);
  });
});
