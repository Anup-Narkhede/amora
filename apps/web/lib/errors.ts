/** A problem worth showing to the user as-is, such as a failed validation. */
export class AppError extends Error {
  constructor(
    message: string,
    /** The HTTP status an API route answers with. */
    readonly status = 400,
    /** More to send with the message, such as the bookings that overlap. */
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string) => new AppError(`${what} was not found in this facility.`, 404);

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof AppError) return error.message;
  console.error(error);
  return fallback;
}
