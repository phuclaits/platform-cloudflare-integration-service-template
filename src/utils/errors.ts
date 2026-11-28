/**
 * Phân loại lỗi để queue runtime quyết định retry hay bỏ (→ DLQ).
 * Lỗi không xác định mặc định là retryable.
 */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code = "APP_ERROR",
    readonly status = 500,
    readonly retryable = false
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class RetryableError extends AppError {
  constructor(message: string, code = "RETRYABLE") {
    super(message, code, 503, true);
  }
}

export class ValidationError extends AppError {
  constructor(
    message: string,
    readonly details?: unknown
  ) {
    super(message, "VALIDATION_ERROR", 400, false);
  }
}

export const isRetryable = (e: unknown) => (e instanceof AppError ? e.retryable : true);
