export interface FieldError {
  field: string;
  message: string;
}

/**
 * Operational error with an HTTP status code.
 * Throw it anywhere (controller, service, repository) and the
 * centralized error middleware turns it into a JSON response.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: FieldError[];

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
