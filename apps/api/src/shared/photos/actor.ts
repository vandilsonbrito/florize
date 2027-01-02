/** Who is changing something of a store, and of which store. */
export interface Actor {
  tenantId: string;
  userId: string;
}
