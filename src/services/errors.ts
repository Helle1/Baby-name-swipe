/** Error codes raised by the database functions. */
export const API_ERROR_CODES = [
  'access_link_invalid', 'already_member', 'invite_invalid', 'not_a_member', 'not_an_admin',
  'own_invite', 'partner_exists', 'search_not_found', 'too_many_searches',
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number] | 'offline' | 'unknown'

export class ApiError extends Error {
  constructor(readonly code: ApiErrorCode, cause: unknown) {
    super(code, { cause })
  }
}

export function toApiError(error: { message: string }): ApiError {
  const known = API_ERROR_CODES.find((code) => code === error.message)
  if (known) return new ApiError(known, error)
  const isNetworkError = !navigator.onLine || /fetch|network|load failed/i.test(error.message)
  return new ApiError(isNetworkError ? 'offline' : 'unknown', error)
}

export function errorCode(error: unknown): ApiErrorCode {
  return error instanceof ApiError ? error.code : 'unknown'
}
