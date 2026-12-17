/**
 * The code of a sign-in refused because its email failed 5 times in the last 15 minutes, whatever the password and the
 * IP: the api answers it with 429, and the client shows its own pt-BR message.
 */
export const TOO_MANY_ATTEMPTS_CODE = 'TOO_MANY_ATTEMPTS'

/**
 * The code of a mutation the api refuses because its `Origin` is neither the web nor the admin: the client shows the
 * message of a refused origin, which the visitor cannot fix.
 */
export const FORBIDDEN_ORIGIN_CODE = 'FORBIDDEN_ORIGIN'
