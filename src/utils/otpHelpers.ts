import { ApiError, type FieldValidationError, type OtpBackendErrorData } from '../services/api'

export interface ParsedOtpError {
  message: string
  code?: string
  field?: string
  retryAfterSeconds?: number
  attemptsRemaining?: number
  fieldErrors?: FieldValidationError[]
}

/**
 * Extract structured OTP error metadata (cooldown seconds, remaining attempts, error code, field errors)
 */
export function extractOtpApiError(err: unknown, fallbackMessage: string): ParsedOtpError {
  if (err instanceof ApiError) {
    const data = (err.data || {}) as OtpBackendErrorData
    let message = err.message || fallbackMessage

    if (
      data.code === 'INVALID_OTP' &&
      typeof data.attemptsRemaining === 'number' &&
      data.attemptsRemaining > 0
    ) {
      message = `${message} (${data.attemptsRemaining} ${
        data.attemptsRemaining === 1 ? 'attempt' : 'attempts'
      } remaining)`
    }

    return {
      message,
      code: data.code,
      field: data.field,
      retryAfterSeconds:
        typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
      attemptsRemaining:
        typeof data.attemptsRemaining === 'number' ? data.attemptsRemaining : undefined,
      fieldErrors: Array.isArray(err.errors) ? err.errors : undefined,
    }
  }

  return {
    message:
      err instanceof Error && err.message
        ? err.message
        : fallbackMessage,
  }
}

/**
 * Format seconds as MM:SS for 5-minute expiry display
 */
export function formatCountdownMmSs(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
