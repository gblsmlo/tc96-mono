export type PropertyTone = 'danger' | 'info' | 'neutral' | 'purple' | 'success' | 'teal' | 'warning'

export const propertyToneClassName: Record<PropertyTone, string> = {
  danger: 'text-destructive-foreground',
  info: 'text-info-foreground',
  neutral: 'text-muted-foreground',
  purple: 'text-purple-foreground',
  success: 'text-success-foreground',
  teal: 'text-teal-foreground',
  warning: 'text-warning-foreground',
}

export const propertyToneColor: Record<PropertyTone, string> = {
  danger: 'var(--destructive-foreground)',
  info: 'var(--info-foreground)',
  neutral: 'var(--muted-foreground)',
  purple: 'var(--purple-foreground)',
  success: 'var(--success-foreground)',
  teal: 'var(--teal-foreground)',
  warning: 'var(--warning-foreground)',
}
