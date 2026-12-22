import {
  ArchiveIcon,
  ArrowDownLeftIcon,
  ArrowsLeftRightIcon,
  ArrowUpRightIcon,
  BankIcon,
  BarcodeIcon,
  BuildingsIcon,
  CalendarBlankIcon,
  CalendarDotsIcon,
  CalendarIcon,
  CellSignalHighIcon,
  CellSignalLowIcon,
  CellSignalMediumIcon,
  ChartPieSliceIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  CircleHalfIcon,
  CircleIcon,
  ClockCountdownIcon,
  ClockCounterClockwiseIcon,
  ColumnsIcon,
  CreditCardIcon,
  CubeIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  FileIcon,
  FileTextIcon,
  FolderSimpleIcon,
  FunnelIcon,
  GavelIcon,
  GridFourIcon,
  GridNineIcon,
  HandCoinsIcon,
  HashIcon,
  type IconWeight,
  InvoiceIcon,
  LinkIcon,
  LockSimpleIcon,
  MapPinIcon,
  MinusIcon,
  MoneyIcon,
  PackageIcon,
  PhoneIcon,
  PixLogoIcon,
  ProhibitIcon,
  RadioButtonIcon,
  ReceiptIcon,
  RobotIcon,
  RowsIcon,
  ShapesIcon,
  SignpostIcon,
  SortAscendingIcon,
  SquaresFourIcon,
  StackIcon,
  TableIcon,
  TagIcon,
  TextTIcon,
  TreeStructureIcon,
  UserCircleIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  UsersThreeIcon,
  VaultIcon,
  VideoCameraIcon,
  WalletIcon,
  WarningCircleIcon,
  WaveformIcon,
  WebhooksLogoIcon,
  WhatsappLogoIcon,
  XCircleIcon,
} from '@phosphor-icons/react'
import { type PropertyTone, propertyToneColor } from '@tc96/ui/property-tone'
import {
  type AccountType,
  type ActivityIconKey,
  type AttachmentType,
  accountTypeIconName,
  activityIconName,
  attachmentTypeAppearanceData,
  type VocabularyRegister as CoreVocabularyRegister,
  type DefaultDomainState,
  type DefaultPriorityLevel,
  type DefaultStatusCategory,
  type Direction,
  directionAppearanceData,
  domainStateCategory as domainStateCategoryData,
  type PaymentMethod,
  type PropertyIconKey,
  paymentMethodIconName,
  priorityAppearanceData,
  priorityLabels as priorityLabelData,
  priorityRank as priorityRankData,
  propertyIconName,
  type ReferencePropertyKind,
  referenceKindIconName,
  stateLabels as stateLabelData,
  statusAppearanceData,
  statusLabels as statusLabelData,
  type ViewSettingsIconKey,
  type Visibility,
  type VocabularyIconName,
  viewSettingsIconName,
  visibilityIconName,
} from '@tc96/ui/vocabulary'
import type { ComponentType, SVGProps } from 'react'

export interface VocabularyRegister extends CoreVocabularyRegister {}

export type Registered<TKey extends string, TDefault extends string> =
  VocabularyRegister extends Record<TKey, infer TValue extends string> ? TValue : TDefault

export type StatusCategory = Registered<'statusCategory', DefaultStatusCategory>
export type DomainState = Registered<'domainState', DefaultDomainState>
export type PriorityLevel = Registered<'priorityLevel', DefaultPriorityLevel>

export const domainStateCategory = domainStateCategoryData satisfies Record<DomainState, StatusCategory>
export const priorityLabels = priorityLabelData satisfies Record<PriorityLevel, string>
export const priorityRank = priorityRankData satisfies Record<PriorityLevel, number>
export const stateLabels = stateLabelData satisfies Record<DomainState, string>
export const statusLabels = statusLabelData satisfies Record<StatusCategory, string>

export type { PropertyTone }
export type {
  AccountRole,
  AccountType,
  ActivityIconKey,
  AttachmentType,
  CollectionCountLabelKey,
  CollectionLabelKey,
  CountLabel,
  DefaultDomainState,
  DefaultPriorityLevel,
  DefaultStatusCategory,
  Direction,
  EventAvailability,
  EventCalendar,
  EventType,
  PaymentMethod,
  PropertyIconKey,
  PropertyLabelKey,
  ReferencePropertyKind,
  ViewDensityLabelKey,
  ViewLayoutLabelKey,
  ViewSettingsIconKey,
  ViewSettingsLabelKey,
  ViewStatusLabelKey,
  ViewSwitcherLabelKey,
  Visibility,
  VocabularyLabels,
} from '@tc96/ui/vocabulary'
export {
  accountRoleLabels,
  accountTypeLabels,
  accountTypes,
  domainStates,
  emptyValueLabels,
  enVocabularyLabels,
  eventAvailabilityLabels,
  eventCalendarLabels,
  eventTypeLabels,
  paymentMethodLabels,
  priorityLevels,
  propertyLabels,
  ptBRVocabularyLabels,
  statusCategories,
  viewSettingsLabels,
  viewStatusLabels,
  visibilityLabels,
} from '@tc96/ui/vocabulary'

export type VocabularyIcon = ComponentType<SVGProps<SVGSVGElement> & { weight?: IconWeight }>

export interface VocabularyAppearance {
  icon: VocabularyIcon
  tone: PropertyTone
  weight?: IconWeight
}

const vocabularyIcons = {
  ArchiveIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
  BankIcon,
  BarcodeIcon,
  BuildingsIcon,
  CalendarBlankIcon,
  CalendarDotsIcon,
  CalendarIcon,
  CellSignalHighIcon,
  CellSignalLowIcon,
  CellSignalMediumIcon,
  ChartPieSliceIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  CircleHalfIcon,
  CircleIcon,
  ClockCountdownIcon,
  ClockCounterClockwiseIcon,
  ColumnsIcon,
  CreditCardIcon,
  CubeIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  FileIcon,
  FileTextIcon,
  FolderSimpleIcon,
  FunnelIcon,
  GavelIcon,
  GridFourIcon,
  GridNineIcon,
  HandCoinsIcon,
  HashIcon,
  InvoiceIcon,
  LinkIcon,
  LockSimpleIcon,
  MapPinIcon,
  MinusIcon,
  MoneyIcon,
  PackageIcon,
  PhoneIcon,
  PixLogoIcon,
  ProhibitIcon,
  RadioButtonIcon,
  ReceiptIcon,
  RobotIcon,
  RowsIcon,
  ShapesIcon,
  SignpostIcon,
  SortAscendingIcon,
  SquaresFourIcon,
  StackIcon,
  TableIcon,
  TagIcon,
  TextTIcon,
  TreeStructureIcon,
  UserCircleIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  UsersThreeIcon,
  VaultIcon,
  VideoCameraIcon,
  WalletIcon,
  WarningCircleIcon,
  WaveformIcon,
  WebhooksLogoIcon,
  WhatsappLogoIcon,
  XCircleIcon,
} as const satisfies Record<VocabularyIconName, VocabularyIcon>

export const statusAppearance = {
  backlog: {
    icon: vocabularyIcons[statusAppearanceData.backlog.icon],
    tone: statusAppearanceData.backlog.tone,
  },
  blocked: {
    icon: vocabularyIcons[statusAppearanceData.blocked.icon],
    tone: statusAppearanceData.blocked.tone,
  },
  canceled: {
    icon: vocabularyIcons[statusAppearanceData.canceled.icon],
    tone: statusAppearanceData.canceled.tone,
  },
  done: {
    icon: vocabularyIcons[statusAppearanceData.done.icon],
    tone: statusAppearanceData.done.tone,
  },
  'in-progress': {
    icon: vocabularyIcons[statusAppearanceData['in-progress'].icon],
    tone: statusAppearanceData['in-progress'].tone,
  },
  'in-review': {
    icon: vocabularyIcons[statusAppearanceData['in-review'].icon],
    tone: statusAppearanceData['in-review'].tone,
  },
  todo: {
    icon: vocabularyIcons[statusAppearanceData.todo.icon],
    tone: statusAppearanceData.todo.tone,
  },
} as const satisfies Record<StatusCategory, VocabularyAppearance>

export const directionAppearance = {
  in: {
    icon: vocabularyIcons[directionAppearanceData.in.icon],
    tone: directionAppearanceData.in.tone,
  },
  none: {
    icon: vocabularyIcons[directionAppearanceData.none.icon],
    tone: directionAppearanceData.none.tone,
  },
  out: {
    icon: vocabularyIcons[directionAppearanceData.out.icon],
    tone: directionAppearanceData.out.tone,
  },
} as const satisfies Record<Direction, VocabularyAppearance>

export const visibilityIcons = {
  restricted: vocabularyIcons[visibilityIconName.restricted],
  workspace: vocabularyIcons[visibilityIconName.workspace],
} as const satisfies Record<Visibility, VocabularyIcon>

export const paymentMethodIcons = {
  boleto: vocabularyIcons[paymentMethodIconName.boleto],
  card: vocabularyIcons[paymentMethodIconName.card],
  pix: vocabularyIcons[paymentMethodIconName.pix],
} as const satisfies Record<PaymentMethod, VocabularyIcon>

export const accountTypeIcons = {
  bank: vocabularyIcons[accountTypeIconName.bank],
  cash: vocabularyIcons[accountTypeIconName.cash],
  credit_card: vocabularyIcons[accountTypeIconName.credit_card],
  other: vocabularyIcons[accountTypeIconName.other],
} as const satisfies Record<AccountType, VocabularyIcon>

export const priorityAppearance = {
  high: {
    icon: vocabularyIcons[priorityAppearanceData.high.icon],
    tone: priorityAppearanceData.high.tone,
    weight: priorityAppearanceData.high.weight,
  },
  low: {
    icon: vocabularyIcons[priorityAppearanceData.low.icon],
    tone: priorityAppearanceData.low.tone,
    weight: priorityAppearanceData.low.weight,
  },
  medium: {
    icon: vocabularyIcons[priorityAppearanceData.medium.icon],
    tone: priorityAppearanceData.medium.tone,
    weight: priorityAppearanceData.medium.weight,
  },
  none: {
    icon: vocabularyIcons[priorityAppearanceData.none.icon],
    tone: priorityAppearanceData.none.tone,
  },
  urgent: {
    icon: vocabularyIcons[priorityAppearanceData.urgent.icon],
    tone: priorityAppearanceData.urgent.tone,
    weight: priorityAppearanceData.urgent.weight,
  },
} as const satisfies Record<PriorityLevel, VocabularyAppearance>

export const propertyIcons = {
  account: vocabularyIcons[propertyIconName.account],
  amount: vocabularyIcons[propertyIconName.amount],
  balance: vocabularyIcons[propertyIconName.balance],
  case: vocabularyIcons[propertyIconName.case],
  category: vocabularyIcons[propertyIconName.category],
  client: vocabularyIcons[propertyIconName.client],
  contract: vocabularyIcons[propertyIconName.contract],
  costCenter: vocabularyIcons[propertyIconName.costCenter],
  date: vocabularyIcons[propertyIconName.date],
  charge: vocabularyIcons[propertyIconName.charge],
  due: vocabularyIcons[propertyIconName.due],
  dateRange: vocabularyIcons[propertyIconName.dateRange],
  email: vocabularyIcons[propertyIconName.email],
  empty: vocabularyIcons[propertyIconName.empty],
  feeType: vocabularyIcons[propertyIconName.feeType],
  link: vocabularyIcons[propertyIconName.link],
  location: vocabularyIcons[propertyIconName.location],
  meeting: vocabularyIcons[propertyIconName.meeting],
  method: vocabularyIcons[propertyIconName.method],
  person: vocabularyIcons[propertyIconName.person],
  personAdd: vocabularyIcons[propertyIconName.personAdd],
  phase: vocabularyIcons[propertyIconName.phase],
  phone: vocabularyIcons[propertyIconName.phone],
  priority: vocabularyIcons[propertyIconName.priority],
  project: vocabularyIcons[propertyIconName.project],
  schedule: vocabularyIcons[propertyIconName.schedule],
  status: vocabularyIcons[propertyIconName.status],
  tags: vocabularyIcons[propertyIconName.tags],
  type: vocabularyIcons[propertyIconName.type],
  video: vocabularyIcons[propertyIconName.video],
  visibility: vocabularyIcons[propertyIconName.visibility],
} as const satisfies Record<PropertyIconKey, VocabularyIcon>

export const viewSettingsIcons = {
  archive: vocabularyIcons[viewSettingsIconName.archive],
  calendar: vocabularyIcons[viewSettingsIconName.calendar],
  columns: vocabularyIcons[viewSettingsIconName.columns],
  density: vocabularyIcons[viewSettingsIconName.density],
  eye: vocabularyIcons[viewSettingsIconName.eye],
  filter: vocabularyIcons[viewSettingsIconName.filter],
  gallery: vocabularyIcons[viewSettingsIconName.gallery],
  grid: vocabularyIcons[viewSettingsIconName.grid],
  group: vocabularyIcons[viewSettingsIconName.group],
  kanban: vocabularyIcons[viewSettingsIconName.kanban],
  list: vocabularyIcons[viewSettingsIconName.list],
  number: vocabularyIcons[viewSettingsIconName.number],
  project: vocabularyIcons[viewSettingsIconName.project],
  recent: vocabularyIcons[viewSettingsIconName.recent],
  sort: vocabularyIcons[viewSettingsIconName.sort],
  table: vocabularyIcons[viewSettingsIconName.table],
  tag: vocabularyIcons[viewSettingsIconName.tag],
  text: vocabularyIcons[viewSettingsIconName.text],
  user: vocabularyIcons[viewSettingsIconName.user],
  userCircle: vocabularyIcons[viewSettingsIconName.userCircle],
} as const satisfies Record<ViewSettingsIconKey, VocabularyIcon>

export const activityIcons = {
  automation: vocabularyIcons[activityIconName.automation],
  calendar: vocabularyIcons[activityIconName.calendar],
  comment: vocabularyIcons[activityIconName.comment],
  email: vocabularyIcons[activityIconName.email],
  webhook: vocabularyIcons[activityIconName.webhook],
  whatsapp: vocabularyIcons[activityIconName.whatsapp],
} as const satisfies Record<ActivityIconKey, VocabularyIcon>

export const referenceKindIcons = {
  account: vocabularyIcons[referenceKindIconName.account],
  product: vocabularyIcons[referenceKindIconName.product],
  record: vocabularyIcons[referenceKindIconName.record],
} as const satisfies Record<ReferencePropertyKind, VocabularyIcon>

export const attachmentTypeAppearance = {
  audio: {
    icon: vocabularyIcons[attachmentTypeAppearanceData.audio.icon],
    tone: attachmentTypeAppearanceData.audio.tone,
  },
  doc: {
    icon: vocabularyIcons[attachmentTypeAppearanceData.doc.icon],
    tone: attachmentTypeAppearanceData.doc.tone,
  },
  link: {
    icon: vocabularyIcons[attachmentTypeAppearanceData.link.icon],
    tone: attachmentTypeAppearanceData.link.tone,
  },
  pdf: {
    icon: vocabularyIcons[attachmentTypeAppearanceData.pdf.icon],
    tone: attachmentTypeAppearanceData.pdf.tone,
  },
} as const satisfies Record<AttachmentType, VocabularyAppearance>

export function statusColor(category: StatusCategory): string {
  return propertyToneColor[statusAppearance[category].tone]
}

const textTone: Partial<Record<PropertyTone, PropertyTone>> = {
  teal: 'success',
}

export function statusTextColor(category: StatusCategory): string {
  const { tone } = statusAppearance[category]
  return propertyToneColor[textTone[tone] ?? tone]
}

function isDomainState(value: StatusCategory | DomainState): value is DomainState {
  return value in domainStateCategory
}

function categoryOf(value: StatusCategory | DomainState): StatusCategory {
  return isDomainState(value) ? domainStateCategory[value] : value
}

export const domainStateAppearance = Object.fromEntries(
  (Object.keys(domainStateCategory) as DomainState[]).map((state): [string, VocabularyAppearance] => [
    state,
    statusAppearance[domainStateCategory[state]],
  ]),
) as Record<DomainState, VocabularyAppearance>

export function defineStatusAppearance<const TValue extends string>(
  categories: Readonly<Record<TValue, StatusCategory | DomainState>>,
): Record<TValue, VocabularyAppearance> {
  return Object.fromEntries(
    Object.entries<StatusCategory | DomainState>(categories).map(
      ([value, category]): [string, VocabularyAppearance] => [value, statusAppearance[categoryOf(category)]],
    ),
  ) as Record<TValue, VocabularyAppearance>
}

export function definePriorityAppearance<const TValue extends string>(
  levels: Readonly<Record<TValue, PriorityLevel>>,
): Record<TValue, VocabularyAppearance> {
  return Object.fromEntries(
    Object.entries<PriorityLevel>(levels).map(([value, level]): [string, VocabularyAppearance] => [
      value,
      priorityAppearance[level],
    ]),
  ) as Record<TValue, VocabularyAppearance>
}

export interface VocabularyOption<TValue extends string = string> extends VocabularyAppearance {
  label: string
  value: TValue
}

export function createVocabularyOptions<TValue extends string>(
  values: readonly TValue[],
  appearance: Readonly<Record<TValue, VocabularyAppearance>>,
  labels: Readonly<Record<TValue, string>>,
): VocabularyOption<TValue>[] {
  return values.map((value) => ({
    ...appearance[value],
    label: labels[value],
    value,
  }))
}

export function createStatusOptions<TValue extends StatusCategory>(
  values: readonly TValue[],
  labels: Readonly<Record<TValue, string>> = statusLabels,
): VocabularyOption<TValue>[] {
  return createVocabularyOptions(values, statusAppearance, labels)
}

export function createPriorityOptions<TValue extends PriorityLevel>(
  values: readonly TValue[],
  labels: Readonly<Record<TValue, string>> = priorityLabels,
): VocabularyOption<TValue>[] {
  return createVocabularyOptions(values, priorityAppearance, labels)
}
