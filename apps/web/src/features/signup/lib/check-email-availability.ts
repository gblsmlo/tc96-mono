import { TAKEN_EMAILS } from './taken-emails'

const SIMULATED_NETWORK_DELAY_MS = 600

export async function checkEmailAvailability(email: string): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, SIMULATED_NETWORK_DELAY_MS))
  return !TAKEN_EMAILS.includes(email.trim().toLowerCase())
}
