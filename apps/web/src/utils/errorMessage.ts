/** Text to show the user for anything thrown in a try/catch. */
export const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));
