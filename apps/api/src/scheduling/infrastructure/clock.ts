/** Prisma reads a `time` column as that hour of 1970-01-01 in UTC. Here it becomes "08:30". */
export const toClock = (time: Date) => time.toISOString().slice(11, 16);
