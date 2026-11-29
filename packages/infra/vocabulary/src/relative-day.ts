export const RELATIVE_DAY = {
  today: 'hoje',
  tomorrow: 'amanhã',
  yesterday: 'ontem',
  inDays: (days: number) => `em ${days} dias`,
  on: (shortDate: string) => `em ${shortDate}`,
} as const
