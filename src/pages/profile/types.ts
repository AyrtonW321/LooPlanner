/**
 * Runs a profile action with shared saving/message/error state. The action returns a
 * success message, or null when it already reported a validation error itself.
 */
export type RunAction = (
  action: () => Promise<string | null>,
  describeError: (err: unknown) => string
) => Promise<void>
