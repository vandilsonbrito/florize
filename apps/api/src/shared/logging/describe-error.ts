// A class name or an error code. Anything longer could be a sentence with personal data.
const IDENTIFIER = /^\w+$/;

const STACK_LINE =
  /^\s+at (?:.* \()?(?:(?:file:\/\/|node:|\/|[A-Za-z]:\\).*:\d+:\d+|<anonymous>|native|index \d+)\)?$/;

/**
 * Describes an error without its message, which may repeat what the user typed. For the same
 * reason it leaves out the cause and the grouped errors.
 */
export function describeError(error: unknown): Record<string, string> {
  if (!(error instanceof Error)) return { type: typeof error };

  const { code } = error as { code?: unknown };
  return {
    type: error.constructor.name,
    ...(IDENTIFIER.test(String(code ?? '')) && { code: String(code) }),
    stack: stackLines(error).join('\n'),
  };
}

function stackLines({ stack, message }: Error): string[] {
  if (typeof stack !== 'string') return [];

  // The stack begins with the message, which may have lines of its own. Skipping it is not enough
  // when the message changed after the error was created, so each line is also checked.
  const messageStart = stack.indexOf(message);
  const messageEnd = messageStart === -1 ? 0 : messageStart + message.length;
  return stack
    .slice(messageEnd)
    .split('\n')
    .slice(1)
    .filter((line) => STACK_LINE.test(line));
}
