import { PinoLogger } from 'nestjs-pino';
import { destination, type DestinationStream } from 'pino';
import { createLoggerOptions, type ProcessName } from './logger-options.js';

/** Creates the logger of the process. nestjs-pino shares it, so call this once per process. */
export function createLogger(
  processName: ProcessName,
  // Synchronous, so that no record is lost when the process exits.
  stream: DestinationStream = destination({ dest: 1, sync: true }),
): PinoLogger {
  return new PinoLogger({ pinoHttp: [createLoggerOptions(processName), stream] });
}
