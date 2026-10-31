import type { Database } from '../clients/postgres'
import { notes, records } from '../schemas'

/** The members that write the seeded notes: two different ones, so the author rule shows on both. */
export type NotesSeedPeople = { organizationId: number; ownerId: number; memberId: number }

// Development notes: one by the owner with a heading, a mark and a list, one by the member. The core package tests
// the rows against its contract.
export async function seedNotes(db: Database, { organizationId, ownerId, memberId }: NotesSeedPeople) {
  const rows = [
    {
      ownerUserId: ownerId,
      title: 'Pauta da semana',
      body: [
        { type: 'h1', children: [{ text: 'Pauta da semana' }] },
        { type: 'p', children: [{ text: 'Fechar ' }, { text: 'a proposta', bold: true }, { text: ' até sexta.' }] },
        {
          type: 'ul',
          children: [
            { type: 'li', children: [{ type: 'lic', children: [{ text: 'Revisar o orçamento' }] }] },
            { type: 'li', children: [{ type: 'lic', children: [{ text: 'Enviar ao cliente' }] }] },
          ],
        },
      ],
    },
    {
      ownerUserId: memberId,
      title: 'Ideias para o site',
      body: [{ type: 'p', children: [{ text: 'Mostrar os trabalhos recentes na página inicial.' }] }],
    },
  ]
  for (const row of rows) {
    const [record] = await db.insert(records).values({ type: 'note', organizationId }).returning({ id: records.id })
    if (!record) throw new Error('seed: note record not created')
    await db.insert(notes).values({ ...row, id: record.id, organizationId })
  }
}
