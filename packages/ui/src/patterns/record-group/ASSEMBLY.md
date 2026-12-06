# Assemble record-group

Written by `tc96 add record-group`. It says which part goes inside which, and shows one complete assembly as reference code, whose values are fixtures. A later install keeps your edits to this file unless you approve the overwrite.

## Parts

| Part | Import |
| --- | --- |
| `RecordPreview` | `import { RecordPreview } from '@tc96/ui/patterns'` |
| `RecordPreviewBody` | `import { RecordPreviewBody } from '@tc96/ui/patterns'` |
| `RecordGroup` | `import { RecordGroup } from '@tc96/ui/patterns'` |
| `RecordGroupRow` | `import { RecordGroupRow } from '@tc96/ui/patterns'` |
| `RecordGroupItem` | `import { RecordGroupItem } from '@tc96/ui/patterns'` |
| `RecordGroupLink` | `import { RecordGroupLink } from '@tc96/ui/patterns'` |
| `RecordGroupSubgroup` | `import { RecordGroupSubgroup } from '@tc96/ui/patterns'` |
| `RecordGroupMetrics` | `import { RecordGroupMetrics } from '@tc96/ui/patterns'` |
| `RecordGroupMetric` | `import { RecordGroupMetric } from '@tc96/ui/patterns'` |
| `RecordGroupDivider` | `import { RecordGroupDivider } from '@tc96/ui/patterns'` |
| `RecordStatusBadge` | `import { RecordStatusBadge } from '@tc96/ui/patterns'` |
| `PropertyCollection` | `import { PropertyCollection } from '@tc96/ui/patterns'` |
| `PropertySurface` | `import { PropertySurface } from '@tc96/ui/patterns'` |
| `AssignedProperty` | `import { AssignedProperty } from '@tc96/ui/patterns'` |
| `AssignedPropertyBadge` | `import { AssignedPropertyBadge } from '@tc96/ui/patterns'` |
| `AttachmentProperty` | `import { AttachmentProperty } from '@tc96/ui/patterns'` |
| `AttachmentsProperty` | `import { AttachmentsProperty } from '@tc96/ui/patterns'` |
| `DateProperty` | `import { DateProperty } from '@tc96/ui/patterns'` |
| `DatePropertyBadge` | `import { DatePropertyBadge } from '@tc96/ui/patterns'` |
| `DateRangeProperty` | `import { DateRangeProperty } from '@tc96/ui/patterns'` |
| `EditableText` | `import { EditableText } from '@tc96/ui/patterns'` |
| `EmailProperty` | `import { EmailProperty } from '@tc96/ui/patterns'` |
| `FlagProperty` | `import { FlagProperty } from '@tc96/ui/patterns'` |
| `IconLabelProperty` | `import { IconLabelProperty } from '@tc96/ui/patterns'` |
| `PeopleProperty` | `import { PeopleProperty } from '@tc96/ui/patterns'` |
| `PersonProperty` | `import { PersonProperty } from '@tc96/ui/patterns'` |
| `PersonPropertyBadge` | `import { PersonPropertyBadge } from '@tc96/ui/patterns'` |
| `PhoneProperty` | `import { PhoneProperty } from '@tc96/ui/patterns'` |
| `ReferenceProperty` | `import { ReferenceProperty } from '@tc96/ui/patterns'` |
| `ScheduleProperty` | `import { ScheduleProperty } from '@tc96/ui/patterns'` |
| `SelectProperty` | `import { SelectProperty } from '@tc96/ui/patterns'` |
| `TagsProperty` | `import { TagsProperty } from '@tc96/ui/patterns'` |
| `TextProperty` | `import { TextProperty } from '@tc96/ui/patterns'` |

## Composition

### record-group

- `RecordPreview` > `RecordPreviewBody` (children, one)
- `RecordPreviewBody` > `RecordGroup` (children, many)
- `RecordGroup` > `RecordGroupRow` (children, many)
- `RecordGroup` > `RecordGroupItem` (children, many)
- `RecordGroup` > `RecordGroupLink` (children, many)
- `RecordGroup` > `RecordGroupSubgroup` (children, many)
- `RecordGroup` > `RecordGroupMetrics` (children, one)
- `RecordGroup` > `RecordGroupDivider` (children, many)
- `RecordGroupSubgroup` > `RecordGroupRow` (children, many)
- `RecordGroupMetrics` > `RecordGroupMetric` (children, many)
- `RecordGroupItem` > `RecordStatusBadge` (children, many)
- `RecordGroupLink` > `RecordStatusBadge` (meta, one)

### properties

- `PropertyCollection` > `SelectProperty` (items, many)
- `PropertyCollection` > `PersonProperty` (items, many)
- `PropertyCollection` > `DateProperty` (items, many)
- `PropertyCollection` > `TagsProperty` (items, many)
- `AttachmentsProperty` > `AttachmentProperty` (children, many)

## Reference

```tsx
import {
  RecordGroup,
  RecordGroupRow,
  RecordPreview,
  RecordPreviewBody,
} from '@tc96/ui/patterns'

export default function InsideRecordPreview() {
  return (
    <RecordPreview
      closeLabel="Close preview"
      description="Sprint 12"
      onOpenChange={() => undefined}
      open
      title="Implement onboarding"
    >
      <RecordPreviewBody>
        <RecordGroup collapsible={false} title="Details">
          <RecordGroupRow label="Status">In progress</RecordGroupRow>
          <RecordGroupRow label="Owner">Ana Lima</RecordGroupRow>
        </RecordGroup>
        <RecordGroup count={2} title="Notes">
          <RecordGroupRow label="Kickoff">Scheduled</RecordGroupRow>
        </RecordGroup>
      </RecordPreviewBody>
    </RecordPreview>
  )
}
```
