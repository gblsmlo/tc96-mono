import type { PropertyTone } from './property-tone'

// biome-ignore lint/suspicious/noEmptyInterface: consumers augment this interface to widen the keys
export interface VocabularyRegister {}

export type Registered<TKey extends string, TDefault extends string> =
  VocabularyRegister extends Record<TKey, infer TValue extends string> ? TValue : TDefault

export const vocabularyIconNames = [
  'ArchiveIcon',
  'ArrowDownLeftIcon',
  'ArrowUpRightIcon',
  'ArrowsLeftRightIcon',
  'BankIcon',
  'BarcodeIcon',
  'BuildingsIcon',
  'CalendarBlankIcon',
  'CalendarDotsIcon',
  'CalendarIcon',
  'CellSignalHighIcon',
  'CellSignalLowIcon',
  'CellSignalMediumIcon',
  'ChartPieSliceIcon',
  'ChatCircleTextIcon',
  'CheckCircleIcon',
  'CircleDashedIcon',
  'CircleHalfIcon',
  'CircleIcon',
  'ClockCountdownIcon',
  'ClockCounterClockwiseIcon',
  'ColumnsIcon',
  'CreditCardIcon',
  'CubeIcon',
  'CurrencyCircleDollarIcon',
  'EnvelopeSimpleIcon',
  'EyeIcon',
  'FileIcon',
  'FileTextIcon',
  'FolderSimpleIcon',
  'FunnelIcon',
  'GavelIcon',
  'GridFourIcon',
  'GridNineIcon',
  'HandCoinsIcon',
  'HashIcon',
  'InvoiceIcon',
  'LinkIcon',
  'LockSimpleIcon',
  'MapPinIcon',
  'MinusIcon',
  'MoneyIcon',
  'PackageIcon',
  'PhoneIcon',
  'PixLogoIcon',
  'ProhibitIcon',
  'RadioButtonIcon',
  'ReceiptIcon',
  'RobotIcon',
  'RowsIcon',
  'ShapesIcon',
  'SignpostIcon',
  'SortAscendingIcon',
  'SquaresFourIcon',
  'StackIcon',
  'TableIcon',
  'TagIcon',
  'TextTIcon',
  'TreeStructureIcon',
  'UserCircleIcon',
  'UserIcon',
  'UserPlusIcon',
  'UsersIcon',
  'UsersThreeIcon',
  'VaultIcon',
  'VideoCameraIcon',
  'WalletIcon',
  'WarningCircleIcon',
  'WaveformIcon',
  'WebhooksLogoIcon',
  'WhatsappLogoIcon',
  'XCircleIcon',
] as const

export type VocabularyIconName = (typeof vocabularyIconNames)[number]

export interface VocabularyAppearanceData {
  icon: VocabularyIconName
  tone: PropertyTone
  weight?: 'fill'
}

export type DefaultStatusCategory = 'backlog' | 'blocked' | 'canceled' | 'done' | 'in-progress' | 'in-review' | 'todo'

export type StatusCategory = Registered<'statusCategory', DefaultStatusCategory>

export type DefaultDomainState =
  | 'active'
  | 'closed'
  | 'defaulting'
  | 'divergent'
  | 'draft'
  | 'drafting'
  | 'expired'
  | 'failed'
  | 'filed'
  | 'inactive'
  | 'lost'
  | 'noAction'
  | 'off'
  | 'open'
  | 'overdue'
  | 'paid'
  | 'pending'
  | 'proposed'
  | 'prospect'
  | 'published'
  | 'reconciled'
  | 'refunded'
  | 'renegotiated'
  | 'signed'
  | 'won'

export type DomainState = Registered<'domainState', DefaultDomainState>

export type Direction = 'in' | 'none' | 'out'

export type PaymentMethod = 'boleto' | 'card' | 'pix'

export type AccountType = 'bank' | 'cash' | 'credit_card' | 'other'

export type DefaultPriorityLevel = 'high' | 'low' | 'medium' | 'none' | 'urgent'

export type PriorityLevel = Registered<'priorityLevel', DefaultPriorityLevel>

export type AttachmentType = 'audio' | 'doc' | 'link' | 'pdf'

export type ReferencePropertyKind = 'account' | 'product' | 'record'

export const statusCategories: readonly StatusCategory[] = [
  'backlog',
  'todo',
  'in-progress',
  'in-review',
  'done',
  'canceled',
  'blocked',
]

export const statusAppearanceData = {
  backlog: { icon: 'CircleDashedIcon', tone: 'neutral' },
  blocked: { icon: 'ProhibitIcon', tone: 'danger' },
  canceled: { icon: 'XCircleIcon', tone: 'neutral' },
  done: { icon: 'CheckCircleIcon', tone: 'teal' },
  'in-progress': { icon: 'CircleHalfIcon', tone: 'purple' },
  'in-review': { icon: 'ChartPieSliceIcon', tone: 'warning' },
  todo: { icon: 'CircleIcon', tone: 'neutral' },
} as const satisfies Record<StatusCategory, VocabularyAppearanceData>

export const domainStateCategory = {
  active: 'in-progress',
  closed: 'done',
  defaulting: 'blocked',
  divergent: 'blocked',
  draft: 'backlog',
  drafting: 'in-progress',
  expired: 'blocked',
  failed: 'blocked',
  filed: 'done',
  inactive: 'canceled',
  lost: 'blocked',
  noAction: 'canceled',
  off: 'canceled',
  open: 'todo',
  overdue: 'blocked',
  paid: 'done',
  pending: 'todo',
  proposed: 'backlog',
  prospect: 'backlog',
  published: 'done',
  reconciled: 'done',
  refunded: 'canceled',
  renegotiated: 'in-review',
  signed: 'done',
  won: 'done',
} as const satisfies Record<DomainState, StatusCategory>

export const domainStates = Object.keys(domainStateCategory) as DomainState[]

export const directionAppearanceData = {
  in: { icon: 'ArrowDownLeftIcon', tone: 'success' },
  none: { icon: 'ArrowsLeftRightIcon', tone: 'neutral' },
  out: { icon: 'ArrowUpRightIcon', tone: 'danger' },
} as const satisfies Record<Direction, VocabularyAppearanceData>

export const paymentMethodIconName = {
  boleto: 'BarcodeIcon',
  card: 'CreditCardIcon',
  pix: 'PixLogoIcon',
} as const satisfies Record<PaymentMethod, VocabularyIconName>

export const accountTypes: readonly AccountType[] = ['bank', 'cash', 'credit_card', 'other']

export const accountTypeIconName = {
  bank: 'BankIcon',
  cash: 'MoneyIcon',
  credit_card: 'CreditCardIcon',
  other: 'VaultIcon',
} as const satisfies Record<AccountType, VocabularyIconName>

export const priorityLevels: readonly PriorityLevel[] = ['urgent', 'high', 'medium', 'low', 'none']

export const priorityAppearanceData = {
  high: { icon: 'CellSignalHighIcon', tone: 'warning', weight: 'fill' },
  low: { icon: 'CellSignalLowIcon', tone: 'neutral', weight: 'fill' },
  medium: { icon: 'CellSignalMediumIcon', tone: 'info', weight: 'fill' },
  none: { icon: 'MinusIcon', tone: 'neutral' },
  urgent: { icon: 'WarningCircleIcon', tone: 'danger', weight: 'fill' },
} as const satisfies Record<PriorityLevel, VocabularyAppearanceData>

export const priorityRank = {
  high: 3,
  low: 1,
  medium: 2,
  none: 0,
  urgent: 4,
} as const satisfies Record<PriorityLevel, number>

export const propertyIconName = {
  account: 'BankIcon',
  amount: 'CurrencyCircleDollarIcon',
  balance: 'WalletIcon',
  case: 'GavelIcon',
  category: 'FolderSimpleIcon',
  client: 'UsersIcon',
  contract: 'FileTextIcon',
  costCenter: 'TreeStructureIcon',
  date: 'CalendarDotsIcon',
  charge: 'InvoiceIcon',
  due: 'ClockCountdownIcon',
  dateRange: 'CalendarIcon',
  email: 'EnvelopeSimpleIcon',
  empty: 'CircleDashedIcon',
  feeType: 'ReceiptIcon',
  link: 'LinkIcon',
  location: 'MapPinIcon',
  meeting: 'UsersThreeIcon',
  method: 'HandCoinsIcon',
  person: 'UserIcon',
  personAdd: 'UserPlusIcon',
  phase: 'SignpostIcon',
  phone: 'PhoneIcon',
  priority: 'CellSignalHighIcon',
  project: 'CubeIcon',
  schedule: 'CalendarBlankIcon',
  status: 'RadioButtonIcon',
  tags: 'TagIcon',
  type: 'ShapesIcon',
  video: 'VideoCameraIcon',
  visibility: 'EyeIcon',
} as const satisfies Record<string, VocabularyIconName>

export type PropertyIconKey = keyof typeof propertyIconName

export const visibilityIconName = {
  restricted: 'LockSimpleIcon',
  workspace: 'UsersIcon',
} as const satisfies Record<Visibility, VocabularyIconName>

export const viewSettingsIconName = {
  archive: 'ArchiveIcon',
  calendar: 'CalendarDotsIcon',
  columns: 'ColumnsIcon',
  density: 'RowsIcon',
  eye: 'EyeIcon',
  filter: 'FunnelIcon',
  gallery: 'SquaresFourIcon',
  grid: 'GridNineIcon',
  group: 'StackIcon',
  kanban: 'GridFourIcon',
  list: 'RowsIcon',
  number: 'HashIcon',
  project: 'CubeIcon',
  recent: 'ClockCounterClockwiseIcon',
  sort: 'SortAscendingIcon',
  table: 'TableIcon',
  tag: 'TagIcon',
  text: 'TextTIcon',
  user: 'UserIcon',
  userCircle: 'UserCircleIcon',
} as const satisfies Record<string, VocabularyIconName>

export type ViewSettingsIconKey = keyof typeof viewSettingsIconName

export const activityIconName = {
  automation: 'RobotIcon',
  calendar: 'CalendarDotsIcon',
  comment: 'ChatCircleTextIcon',
  email: 'EnvelopeSimpleIcon',
  webhook: 'WebhooksLogoIcon',
  whatsapp: 'WhatsappLogoIcon',
} as const satisfies Record<string, VocabularyIconName>

export type ActivityIconKey = keyof typeof activityIconName

export const referenceKindIconName = {
  account: 'BuildingsIcon',
  product: 'PackageIcon',
  record: 'CubeIcon',
} as const satisfies Record<ReferencePropertyKind, VocabularyIconName>

export const attachmentTypeAppearanceData = {
  audio: { icon: 'WaveformIcon', tone: 'warning' },
  doc: { icon: 'FileIcon', tone: 'info' },
  link: { icon: 'LinkIcon', tone: 'neutral' },
  pdf: { icon: 'FileTextIcon', tone: 'danger' },
} as const satisfies Record<AttachmentType, VocabularyAppearanceData>

export type PropertyLabelKey =
  | 'account'
  | 'amount'
  | 'assignees'
  | 'availability'
  | 'balance'
  | 'calendar'
  | 'case'
  | 'category'
  | 'charge'
  | 'client'
  | 'contract'
  | 'costCenter'
  | 'createdAt'
  | 'due'
  | 'dueDate'
  | 'entryKind'
  | 'feeType'
  | 'guests'
  | 'id'
  | 'lawsuit'
  | 'location'
  | 'matter'
  | 'method'
  | 'notes'
  | 'owner'
  | 'phase'
  | 'priority'
  | 'project'
  | 'schedule'
  | 'stage'
  | 'start'
  | 'status'
  | 'tags'
  | 'type'
  | 'visibility'

export type AccountRole = 'counterpart' | 'destination' | 'origin'

export type Visibility = 'restricted' | 'workspace'

export type EventType = 'call' | 'meeting' | 'video'

export type EventAvailability = 'busy' | 'free'

export type EventCalendar = 'appointments' | 'personal' | 'sales'

export type ViewSettingsLabelKey =
  | 'anyValue'
  | 'clearFilters'
  | 'columns'
  | 'density'
  | 'display'
  | 'filterCount'
  | 'filters'
  | 'groupBy'
  | 'noGrouping'
  | 'organizeBy'
  | 'properties'
  | 'reset'
  | 'savePreference'
  | 'showAllColumns'
  | 'showSubRecords'
  | 'sortBy'
  | 'sortDescending'

export type ViewStatusLabelKey =
  | 'empty'
  | 'emptyColumn'
  | 'emptyFiltered'
  | 'emptyGroup'
  | 'errorDescription'
  | 'errorTitle'
  | 'loadingAppointment'
  | 'loadingCard'
  | 'loadingItem'
  | 'loadingRow'
  | 'retry'

export type ViewSwitcherLabelKey =
  | 'create'
  | 'delete'
  | 'duplicate'
  | 'empty'
  | 'modified'
  | 'options'
  | 'rename'
  | 'savedViews'
  | 'search'
  | 'searchPlaceholder'
  | 'trigger'
  | 'update'

export type CollectionLabelKey =
  | 'actions'
  | 'addSubRecord'
  | 'cancel'
  | 'clearSelection'
  | 'close'
  | 'collapseGroup'
  | 'collapseRecord'
  | 'create'
  | 'createSubRecord'
  | 'createSubRecordOne'
  | 'expandGroup'
  | 'expandRecord'
  | 'firstPage'
  | 'lastPage'
  | 'moreActions'
  | 'newSubRecord'
  | 'nextPage'
  | 'noGroupValue'
  | 'openRecord'
  | 'pageRange'
  | 'pageSize'
  | 'pagination'
  | 'previousPage'
  | 'recordActions'
  | 'reorderCancel'
  | 'reorderColumn'
  | 'reorderDrop'
  | 'reorderHandle'
  | 'reorderInstructions'
  | 'reorderOver'
  | 'reorderStart'
  | 'search'
  | 'selectAll'
  | 'selectRecord'
  | 'selectionActions'
  | 'subRecordDescription'
  | 'subRecordTitle'
  | 'subRecordsOf'
  | 'toolbar'
  | 'viewSubRecords'

export type CollectionCountLabelKey = 'selectedCount' | 'viewCount'

export type ViewLayoutLabelKey = 'calendar' | 'datagrid' | 'datatable' | 'gallery' | 'kanban' | 'list'

export type ViewDensityLabelKey = 'comfortable' | 'compact' | 'medium'

export interface CountLabel {
  one: string
  other: string
}

export interface VocabularyLabels {
  accountRole: Record<AccountRole, (account: string) => string>
  accountType: Record<AccountType, string>
  collection: Record<CollectionLabelKey, string>
  collectionCount: Record<CollectionCountLabelKey, CountLabel>
  emptyValue: {
    display: (property: string) => string
    placeholder: (property: string) => string
  }
  eventAvailability: Record<EventAvailability, string>
  eventCalendar: Record<EventCalendar, string>
  eventType: Record<EventType, string>
  paymentMethod: Record<PaymentMethod, string>
  priority: Record<PriorityLevel, string>
  property: Record<PropertyLabelKey, string>
  state: Record<DomainState, string>
  status: Record<StatusCategory, string>
  viewDensity: Record<ViewDensityLabelKey, string>
  viewLayout: Record<ViewLayoutLabelKey, string>
  viewSettings: Record<ViewSettingsLabelKey, string>
  viewStatus: Record<ViewStatusLabelKey, string>
  viewSwitcher: Record<ViewSwitcherLabelKey, string>
  visibility: Record<Visibility, string>
}

export const ptBRVocabularyLabels: VocabularyLabels = {
  accountRole: {
    counterpart: (account) => `${account} de contrapartida`,
    destination: (account) => `${account} de destino`,
    origin: (account) => `${account} de origem`,
  },
  accountType: {
    bank: 'Banco',
    cash: 'Caixa',
    credit_card: 'Cartão de crédito',
    other: 'Outra',
  },
  collection: {
    actions: 'Ações',
    addSubRecord: 'Adicionar sub-registro',
    cancel: 'Cancelar',
    clearSelection: 'Limpar seleção',
    close: 'Fechar',
    collapseGroup: 'Recolher {group}',
    collapseRecord: 'Recolher {label}',
    create: 'Novo',
    createSubRecord: 'Criar sub-registro',
    createSubRecordOne: 'Selecione um só registro',
    expandGroup: 'Expandir {group}',
    expandRecord: 'Expandir {label}',
    firstPage: 'Primeira página',
    lastPage: 'Última página',
    moreActions: 'Mais ações',
    newSubRecord: 'Novo sub-registro',
    nextPage: 'Próxima página',
    noGroupValue: 'Sem {grouping}',
    openRecord: 'Abrir {label}',
    pageRange: '{first}–{last} de {total}',
    pageSize: 'Linhas por página',
    pagination: 'Paginação',
    previousPage: 'Página anterior',
    recordActions: 'Ações de {label}',
    reorderCancel: 'Movimento de {label} cancelado.',
    reorderColumn: 'Reordenar',
    reorderDrop: 'Soltou {label} na posição {position} de {total}.',
    reorderHandle: 'Arrastar para reordenar {label}',
    reorderInstructions:
      'Pressione espaço para pegar o item, use as setas para mover, espaço para soltar e Esc para cancelar.',
    reorderOver: '{label} sobre a posição {position} de {total}.',
    reorderStart: 'Pegou {label} na posição {position} de {total}.',
    search: 'Buscar',
    selectAll: 'Selecionar todos',
    selectRecord: 'Selecionar {label}',
    selectionActions: 'Ações dos itens selecionados',
    subRecordDescription: 'Adicionar descrição…',
    subRecordTitle: 'Título do sub-registro',
    subRecordsOf: 'Sub-registros de {label}',
    toolbar: 'Controles da coleção',
    viewSubRecords: 'Ver sub-registros',
  },
  collectionCount: {
    selectedCount: {
      one: '{count} selecionado',
      other: '{count} selecionados',
    },
    viewCount: {
      one: '{label}, {count} registro',
      other: '{label}, {count} registros',
    },
  },
  emptyValue: {
    display: (property) => `Sem ${property.toLocaleLowerCase('pt-BR')}`,
    placeholder: (property) => `Escolher ${property.toLocaleLowerCase('pt-BR')}`,
  },
  eventAvailability: { busy: 'Ocupado', free: 'Livre' },
  eventCalendar: {
    appointments: 'Atendimentos',
    personal: 'Pessoal',
    sales: 'Comercial',
  },
  eventType: { call: 'Ligação', meeting: 'Reunião', video: 'Videochamada' },
  paymentMethod: { boleto: 'Boleto', card: 'Cartão', pix: 'Pix' },
  priority: {
    high: 'Alta',
    low: 'Baixa',
    medium: 'Média',
    none: 'Sem prioridade',
    urgent: 'Urgente',
  },
  property: {
    account: 'Conta',
    amount: 'Valor',
    assignees: 'Responsáveis',
    availability: 'Disponibilidade',
    balance: 'Saldo',
    calendar: 'Agenda',
    case: 'Caso ou processo',
    category: 'Categoria',
    charge: 'Cobrança',
    client: 'Cliente',
    contract: 'Contrato',
    costCenter: 'Centro de custo',
    createdAt: 'Criado em',
    due: 'Vencimento',
    dueDate: 'Prazo',
    entryKind: 'Tipo de lançamento',
    feeType: 'Tipo de honorário',
    guests: 'Convidados',
    id: 'ID',
    lawsuit: 'Processo',
    location: 'Local',
    matter: 'Caso',
    method: 'Forma de pagamento',
    notes: 'Notas',
    owner: 'Responsável',
    phase: 'Fase',
    priority: 'Prioridade',
    project: 'Projeto',
    schedule: 'Data',
    stage: 'Etapa',
    start: 'Início',
    status: 'Status',
    tags: 'Tags',
    type: 'Tipo',
    visibility: 'Visibilidade',
  },
  state: {
    active: 'Ativo',
    closed: 'Encerrado',
    defaulting: 'Inadimplente',
    divergent: 'Divergente',
    draft: 'Rascunho',
    drafting: 'Em elaboração',
    expired: 'Expirado',
    failed: 'Falhou',
    filed: 'Protocolado',
    inactive: 'Inativo',
    lost: 'Perdido',
    noAction: 'Sem providência',
    off: 'Desligado',
    open: 'Em aberto',
    overdue: 'Vencido',
    paid: 'Pago',
    pending: 'Pendente',
    proposed: 'Proposto',
    prospect: 'Prospecto',
    published: 'Publicado',
    reconciled: 'Conciliada',
    refunded: 'Estornado',
    renegotiated: 'Renegociado',
    signed: 'Assinado',
    won: 'Ganho',
  },
  status: {
    backlog: 'Backlog',
    blocked: 'Bloqueado',
    canceled: 'Cancelado',
    done: 'Concluído',
    'in-progress': 'Em andamento',
    'in-review': 'Em revisão',
    todo: 'A fazer',
  },
  viewDensity: {
    comfortable: 'Confortável',
    compact: 'Compacta',
    medium: 'Padrão',
  },
  viewLayout: {
    calendar: 'Calendário',
    datagrid: 'Grade de dados',
    datatable: 'Tabela',
    gallery: 'Galeria',
    kanban: 'Kanban',
    list: 'Lista',
  },
  viewSettings: {
    anyValue: 'Qualquer',
    clearFilters: 'Limpar filtros',
    columns: 'Colunas',
    density: 'Altura das linhas',
    display: 'Exibição',
    filterCount: '{label} ({count})',
    filters: 'Filtrado por',
    groupBy: 'Agrupamento',
    noGrouping: 'Sem agrupamento',
    organizeBy: 'Organizado por',
    properties: 'Propriedades',
    reset: 'Redefinir',
    savePreference: 'Salvar preferência',
    showAllColumns: 'Mostrar todas',
    showSubRecords: 'Mostrar sub-registros',
    sortBy: 'Ordenação',
    sortDescending: 'Ordem decrescente',
  },
  viewStatus: {
    empty: 'Nenhum registro para exibir.',
    emptyColumn: 'Nenhum item nesta coluna.',
    emptyFiltered: 'Nenhum registro corresponde aos filtros.',
    emptyGroup: 'Nenhum item neste grupo.',
    errorDescription: 'Verifique sua conexão e tente novamente.',
    errorTitle: 'Não foi possível carregar os registros.',
    loadingAppointment: 'Carregando compromisso',
    loadingCard: 'Carregando card',
    loadingItem: 'Carregando registro',
    loadingRow: 'Carregando linha',
    retry: 'Tentar novamente',
  },
  viewSwitcher: {
    create: 'Nova visualização',
    delete: 'Excluir',
    duplicate: 'Duplicar',
    empty: 'Nenhuma visualização encontrada.',
    modified: '{label} (alterada)',
    options: 'Opções de {label}',
    rename: 'Renomear',
    savedViews: 'Visualizações salvas',
    search: 'Buscar visualização',
    searchPlaceholder: 'Buscar…',
    trigger: 'Visualizações',
    update: 'Atualizar {label}',
  },
  visibility: {
    restricted: 'Restrita',
    workspace: 'Criador e responsável',
  },
}

export const enVocabularyLabels: VocabularyLabels = {
  accountRole: {
    counterpart: (account) => `Counterpart ${account.toLocaleLowerCase('en')}`,
    destination: (account) => `Destination ${account.toLocaleLowerCase('en')}`,
    origin: (account) => `Source ${account.toLocaleLowerCase('en')}`,
  },
  accountType: {
    bank: 'Bank',
    cash: 'Cash',
    credit_card: 'Credit card',
    other: 'Other',
  },
  collection: {
    actions: 'Actions',
    addSubRecord: 'Add sub-record',
    cancel: 'Cancel',
    clearSelection: 'Clear selection',
    close: 'Close',
    collapseGroup: 'Collapse {group}',
    collapseRecord: 'Collapse {label}',
    create: 'New',
    createSubRecord: 'Create sub-record',
    createSubRecordOne: 'Select a single record',
    expandGroup: 'Expand {group}',
    expandRecord: 'Expand {label}',
    firstPage: 'First page',
    lastPage: 'Last page',
    moreActions: 'More actions',
    newSubRecord: 'New sub-record',
    nextPage: 'Next page',
    noGroupValue: 'No {grouping}',
    openRecord: 'Open {label}',
    pageRange: '{first}–{last} of {total}',
    pageSize: 'Rows per page',
    pagination: 'Pagination',
    previousPage: 'Previous page',
    recordActions: 'Actions for {label}',
    reorderCancel: 'Move of {label} canceled.',
    reorderColumn: 'Reorder',
    reorderDrop: 'Dropped {label} at position {position} of {total}.',
    reorderHandle: 'Drag to reorder {label}',
    reorderInstructions:
      'Press space to pick the item up, use the arrow keys to move it, space to drop it and Esc to cancel.',
    reorderOver: '{label} over position {position} of {total}.',
    reorderStart: 'Picked up {label} at position {position} of {total}.',
    search: 'Search',
    selectAll: 'Select all',
    selectRecord: 'Select {label}',
    selectionActions: 'Selected items actions',
    subRecordDescription: 'Add description…',
    subRecordTitle: 'Sub-record title',
    subRecordsOf: 'Sub-records of {label}',
    toolbar: 'Collection controls',
    viewSubRecords: 'View sub-records',
  },
  collectionCount: {
    selectedCount: {
      one: '{count} selected',
      other: '{count} selected',
    },
    viewCount: {
      one: '{label}, {count} record',
      other: '{label}, {count} records',
    },
  },
  emptyValue: {
    display: (property) => `No ${property.toLocaleLowerCase('en')}`,
    placeholder: (property) => `Choose ${property.toLocaleLowerCase('en')}`,
  },
  eventAvailability: { busy: 'Busy', free: 'Free' },
  eventCalendar: {
    appointments: 'Appointments',
    personal: 'Personal',
    sales: 'Sales',
  },
  eventType: { call: 'Call', meeting: 'Meeting', video: 'Video call' },
  paymentMethod: { boleto: 'Boleto', card: 'Card', pix: 'Pix' },
  priority: {
    high: 'High',
    low: 'Low',
    medium: 'Medium',
    none: 'No priority',
    urgent: 'Urgent',
  },
  property: {
    account: 'Account',
    amount: 'Amount',
    assignees: 'Assignees',
    availability: 'Availability',
    balance: 'Balance',
    calendar: 'Calendar',
    case: 'Case or lawsuit',
    category: 'Category',
    charge: 'Charge',
    client: 'Client',
    contract: 'Contract',
    costCenter: 'Cost center',
    createdAt: 'Created',
    due: 'Payment due',
    dueDate: 'Due date',
    entryKind: 'Entry type',
    feeType: 'Fee type',
    guests: 'Guests',
    id: 'ID',
    lawsuit: 'Lawsuit',
    location: 'Location',
    matter: 'Matter',
    method: 'Payment method',
    notes: 'Notes',
    owner: 'Owner',
    phase: 'Phase',
    priority: 'Priority',
    project: 'Project',
    schedule: 'Date',
    stage: 'Stage',
    start: 'Start',
    status: 'Status',
    tags: 'Tags',
    type: 'Type',
    visibility: 'Visibility',
  },
  state: {
    active: 'Active',
    closed: 'Closed',
    defaulting: 'Defaulting',
    divergent: 'Divergent',
    draft: 'Draft',
    drafting: 'Drafting',
    expired: 'Expired',
    failed: 'Failed',
    filed: 'Filed',
    inactive: 'Inactive',
    lost: 'Lost',
    noAction: 'No action',
    off: 'Off',
    open: 'Open',
    overdue: 'Overdue',
    paid: 'Paid',
    pending: 'Pending',
    proposed: 'Proposed',
    prospect: 'Prospect',
    published: 'Published',
    reconciled: 'Reconciled',
    refunded: 'Refunded',
    renegotiated: 'Renegotiated',
    signed: 'Signed',
    won: 'Won',
  },
  status: {
    backlog: 'Backlog',
    blocked: 'Blocked',
    canceled: 'Canceled',
    done: 'Done',
    'in-progress': 'In progress',
    'in-review': 'In review',
    todo: 'To do',
  },
  viewDensity: {
    comfortable: 'Comfortable',
    compact: 'Compact',
    medium: 'Default',
  },
  viewLayout: {
    calendar: 'Calendar',
    datagrid: 'Data grid',
    datatable: 'Table',
    gallery: 'Gallery',
    kanban: 'Kanban',
    list: 'List',
  },
  viewSettings: {
    anyValue: 'Any',
    clearFilters: 'Clear filters',
    columns: 'Columns',
    density: 'Row height',
    display: 'Display',
    filterCount: '{label} ({count})',
    filters: 'Filtered by',
    groupBy: 'Grouping',
    noGrouping: 'No grouping',
    organizeBy: 'Organized by',
    properties: 'Properties',
    reset: 'Reset',
    savePreference: 'Save preference',
    showAllColumns: 'Show all',
    showSubRecords: 'Show sub-records',
    sortBy: 'Sorting',
    sortDescending: 'Descending order',
  },
  viewStatus: {
    empty: 'No records to show.',
    emptyColumn: 'No items in this column.',
    emptyFiltered: 'No records match the filters.',
    emptyGroup: 'No items in this group.',
    errorDescription: 'Check your connection and try again.',
    errorTitle: 'Could not load the records.',
    loadingAppointment: 'Loading appointment',
    loadingCard: 'Loading card',
    loadingItem: 'Loading record',
    loadingRow: 'Loading row',
    retry: 'Try again',
  },
  viewSwitcher: {
    create: 'New view',
    delete: 'Delete',
    duplicate: 'Duplicate',
    empty: 'No views found.',
    modified: '{label} (edited)',
    options: '{label} options',
    rename: 'Rename',
    savedViews: 'Saved views',
    search: 'Search views',
    searchPlaceholder: 'Search…',
    trigger: 'Views',
    update: 'Update {label}',
  },
  visibility: {
    restricted: 'Restricted',
    workspace: 'Creator and assignee',
  },
}

export const statusLabels = ptBRVocabularyLabels.status

export const priorityLabels = ptBRVocabularyLabels.priority

export const propertyLabels = ptBRVocabularyLabels.property

export const stateLabels = ptBRVocabularyLabels.state

export const paymentMethodLabels = ptBRVocabularyLabels.paymentMethod

export const accountRoleLabels = ptBRVocabularyLabels.accountRole

export const accountTypeLabels = ptBRVocabularyLabels.accountType

export const emptyValueLabels = ptBRVocabularyLabels.emptyValue

export const viewSettingsLabels = ptBRVocabularyLabels.viewSettings

export const viewStatusLabels = ptBRVocabularyLabels.viewStatus

export const visibilityLabels = ptBRVocabularyLabels.visibility

export const eventTypeLabels = ptBRVocabularyLabels.eventType

export const eventAvailabilityLabels = ptBRVocabularyLabels.eventAvailability

export const eventCalendarLabels = ptBRVocabularyLabels.eventCalendar
