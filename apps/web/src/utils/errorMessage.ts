/** Text to show the user for anything thrown in a try/catch. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
