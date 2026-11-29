import { describe, expect, test } from 'bun:test'
import { createMasker, createStreamRestorer, detectIdentifiers, maskDeep, maskIdentifiers, maskMany } from '../src/mask'

const roundTrips = (text: string) => {
  const masked = maskIdentifiers(text)
  expect(masked.restore(masked.text)).toBe(text)
}

describe('maskIdentifiers', () => {
  test('masks a formatted and a digits-only CPF', () => {
    const { text } = maskIdentifiers('CPF 123.456.789-09 e 12345678909 e 987.654.321-00')
    expect(text).toBe('CPF [CPF_1] e [CPF_2] e [CPF_3]')
  })

  test('masks a formatted and a digits-only CNPJ', () => {
    const { text } = maskIdentifiers('12.345.678/0001-90 e 12345678000190')
    expect(text).toBe('[CNPJ_1] e [CNPJ_2]')
  })

  test('masks an e-mail without eating the closing punctuation', () => {
    const { text } = maskIdentifiers('Fale com maria.silva+caso@escritorio.adv.br.')
    expect(text).toBe('Fale com [EMAIL_1].')
  })

  test.each(['josé@exemplo.com.br', 'joão.silva@x.com', 'ana_maria+caso@escritório.adv.br'])(
    'masks the e-mail %p whole, with accents',
    (email) => {
      expect(maskIdentifiers(`Contato: ${email}.`).text).toBe('Contato: [EMAIL_1].')
    },
  )

  test('does not mask a bare @ or a domain with no dot', () => {
    const plain = 'Fale com @maria ou com a@b hoje'
    expect(maskIdentifiers(plain).text).toBe(plain)
  })

  test.each([
    ['one long token', 'a'.repeat(100_000)],
    ['dotted tokens', 'a.'.repeat(50_000)],
    ['a long local part before the @', `${'a'.repeat(100_000)}@x.com`],
    ['a long domain', `a@${'b'.repeat(100_000)}`],
  ])('masks %s of 100k characters in under 1 s', (_, text) => {
    const start = performance.now()
    maskIdentifiers(text)
    expect(performance.now() - start).toBeLessThan(1000)
  })

  test.each([
    '+55 85 99999-8888',
    '+55 (85) 99999-8888',
    '5585999998888',
    '558532221111',
    '(85)  99999-8888',
    '(85)\t99999-8888',
    '55 85 99999-8888',
    '(85) 99999-8888',
    '(85) 3222-1111',
    '85 99999 8888',
    '85999998888 ',
    '8532221111',
  ])('masks the phone %p', (phone) => {
    const { text } = maskIdentifiers(`Ligue ${phone.trim()} hoje`)
    expect(text).toContain('Ligue [')
    expect(text).not.toMatch(/\d{4}/)
  })

  test.each(['5585999998888', '(85)  99999-8888', '+55(85)99999-8888', '55 (85) 3222-1111'])(
    'masks the phone %p whole as PHONE',
    (phone) => {
      expect(maskIdentifiers(`Ligue ${phone} hoje`).text).toBe('Ligue [PHONE_1] hoje')
    },
  )

  test('labels a phone with separators as PHONE', () => {
    expect(maskIdentifiers('(85) 99999-8888').text).toBe('[PHONE_1]')
    expect(maskIdentifiers('+55 85 3222-1111').text).toBe('[PHONE_1]')
  })

  test.each([
    'OAB/CE 12345',
    'OAB CE 12.345',
    'OAB-CE 12345',
    'OAB nº 12345/CE',
    'OAB n 12345/CE',
    'OAB no 12345/CE',
    '12345/CE OAB',
    'OAB 12345/CE',
    'OAB/SP nº 123.456',
    'oab/sp 12345',
    'OAB/sp 12345',
    'Oab CE 12.345',
    'OAB-sp 12345',
    '12345-sp OAB',
    '12345/ce oab',
  ])('masks the OAB variant %p', (oab) => {
    const { text } = maskIdentifiers(`Dr. ${oab}, advogado`)
    expect(text).toBe('Dr. [OAB_1], advogado')
  })

  test.each([
    ['Inscrito na OAB 12345 se aplica a regra', 'Inscrito na [OAB_1] se aplica a regra'],
    ['OAB 12345 es ok', '[OAB_1] es ok'],
    ['OAB 12345 SE ok', '[OAB_1] ok'],
  ])('reads a spaced lowercase UF after the number as a word: %p', (input, expected) => {
    expect(maskIdentifiers(input).text).toBe(expected)
  })

  test('does not mask plain words or short numbers', () => {
    const plain = 'Processo 12 de 2024, valor R$ 1.234,56 em 06/11/2026, CEP livre'
    expect(maskIdentifiers(plain).text).toBe(plain)
  })

  test('reuses the placeholder for a repeated value and numbers each kind from 1', () => {
    const { text } = maskIdentifiers('a@b.com, c@d.com, a@b.com e 123.456.789-09')
    expect(text).toBe('[EMAIL_1], [EMAIL_2], [EMAIL_1] e [CPF_1]')
  })

  test('restores the originals in an answer that cites the placeholders', () => {
    const { text, restore } = maskIdentifiers('Cliente a@b.com, CPF 123.456.789-09')
    expect(text).toBe('Cliente [EMAIL_1], CPF [CPF_1]')
    expect(restore('O CPF [CPF_1] pertence a [EMAIL_1]; [EMAIL_9] não existe')).toBe(
      'O CPF 123.456.789-09 pertence a a@b.com; [EMAIL_9] não existe',
    )
  })

  test('leaves no identifier in the masked text', () => {
    const { text } = maskIdentifiers(
      'Maria, CPF 123.456.789-09, CNPJ 12.345.678/0001-90, maria@x.com, (85) 99999-8888, OAB/CE 12345',
    )
    expect(text).toBe('Maria, CPF [CPF_1], CNPJ [CNPJ_1], [EMAIL_1], [PHONE_1], [OAB_1]')
  })

  test('numbers above a placeholder the text already holds and restore ignores it', () => {
    const input = 'Já citado [CPF_1] e [CPF_4]; novo 123.456.789-09 e a@b.com'
    const { text, restore } = maskIdentifiers(input)
    expect(text).toBe('Já citado [CPF_1] e [CPF_4]; novo [CPF_5] e [EMAIL_1]')
    expect(restore(text)).toBe(input)
    expect(restore('[CPF_1] [CPF_4] [CPF_5]')).toBe('[CPF_1] [CPF_4] 123.456.789-09')
  })

  test('does not read the digits inside an existing placeholder as an identifier', () => {
    const input = '[CPF_12345678909] e [CNPJ_12345678000190]'
    expect(maskIdentifiers(input).text).toBe(input)
    roundTrips(input)
  })

  test('does not expand an original that looks like a placeholder', () => {
    const { text, restore } = maskIdentifiers('x [EMAIL_2] a@b.com')
    expect(text).toBe('x [EMAIL_2] [EMAIL_3]')
    expect(restore(text)).toBe('x [EMAIL_2] a@b.com')
  })

  test('round-trips fixed edge inputs', () => {
    for (const input of [
      '',
      'sem identificadores',
      '[',
      '[CPF_',
      '[CPF_1',
      '[[CPF_1]]',
      '123.456.789-09123.456.789-09',
      'OAB',
      'OAB/CE',
      '12345/CE OAB OAB/CE 12345 a@b.com',
      '[EMAIL_1] a@b.com [EMAIL_2] c@d.com',
      '+55 (85) 99999-8888 / 12.345.678/0001-90 / 12345678909',
    ])
      roundTrips(input)
  })

  test('round-trips 2000 random inputs built from identifiers, placeholders and noise', () => {
    const pieces = [
      '123.456.789-09',
      '12345678909',
      '12.345.678/0001-90',
      '12345678000190',
      'a@b.com',
      'maria.silva@escritorio.adv.br',
      '(85) 99999-8888',
      '+55 85 3222-1111',
      'OAB/CE 12345',
      '12345/CE OAB',
      'OAB nº 12.345/CE',
      '[CPF_1]',
      '[CPF_7]',
      '[EMAIL_2]',
      '[PHONE_3]',
      '[OAB_9]',
      '[CNPJ_1]',
      '[',
      ']',
      '_',
      ' ',
      ', ',
      'texto',
      '12',
      '\n',
    ]
    let seed = 42
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let round = 0; round < 2000; round++) {
      const length = Math.floor(random() * 12)
      const input = Array.from({ length }, () => pieces[Math.floor(random() * pieces.length)]).join('')
      roundTrips(input)
    }
  })
})

describe('maskMany', () => {
  test('shares the numbering and one restore across the texts', () => {
    const { texts, restore } = maskMany(['a@b.com e c@d.com', 'de novo a@b.com', 'CPF 123.456.789-09'])
    expect(texts).toEqual(['[EMAIL_1] e [EMAIL_2]', 'de novo [EMAIL_1]', 'CPF [CPF_1]'])
    expect(restore('[EMAIL_2] [CPF_1]')).toBe('c@d.com 123.456.789-09')
  })

  test('numbers above the placeholders held by any of the texts', () => {
    const { texts } = maskMany(['[EMAIL_3]', 'a@b.com'])
    expect(texts).toEqual(['[EMAIL_3]', '[EMAIL_4]'])
  })
})

describe('createStreamRestorer', () => {
  const run = (original: string, chunks: string[]) => {
    const { restore, longestPlaceholder } = maskMany([original])
    const restorer = createStreamRestorer(restore, longestPlaceholder)
    return [...chunks.map((chunk) => restorer.push(chunk)), restorer.flush()]
  }

  test('releases a placeholder cut by the chunk boundary restored and whole', () => {
    const out = run('a@b.com', ['O e-mail [EMA', 'IL_1] confirma'])
    expect(out.join('')).toBe('O e-mail a@b.com confirma')
    expect(out[0]).toBe('O e-mail ')
  })

  test('holds nothing back once the bracket closes or the tail is longer than any placeholder issued', () => {
    expect(run('a@b.com', ['[nota] ', 'ok']).join('')).toBe('[nota] ok')
    expect(run('a@b.com', ['[uma coisa ', 'sem fim'])[0]).toBe('[uma coisa ')
  })

  test('holds nothing back when the call issued no placeholder', () => {
    expect(run('sem identificadores', ['ver [nota', ' aqui'])[0]).toBe('ver [nota')
  })

  test('flushes a dangling bracket at the end', () => {
    expect(run('a@b.com', ['fim [']).join('')).toBe('fim [')
  })

  test('holds back a placeholder longer than 16 characters, as a large n issues', () => {
    const original = '[CPF_99999999999999999999] 123.456.789-09'
    const { texts, restore, longestPlaceholder } = maskMany([original])
    expect(texts[0]).toBe('[CPF_99999999999999999999] [CPF_100000000000000000000]')
    expect(longestPlaceholder).toBe('[CPF_100000000000000000000]'.length)

    const restorer = createStreamRestorer(restore, longestPlaceholder)
    const chunks = ['Veja [CPF_10000000', '000000000000', '0] ok']
    const out = chunks.map((chunk) => restorer.push(chunk))
    out.push(restorer.flush())
    expect(out.join('')).toBe('Veja 123.456.789-09 ok')
    expect(out[0]).toBe('Veja ')
    expect(out[1]).toBe('')
  })
})

describe('maskMany at scale', () => {
  test('masks 1,000,000 distinct identifiers without overflowing the stack', () => {
    const text = Array.from({ length: 1_000_000 }, (_, index) => `u${index}@x.co`).join(' ')
    const { texts, longestPlaceholder } = maskMany([text])
    expect(texts[0]?.startsWith('[EMAIL_1] [EMAIL_2]')).toBe(true)
    expect(longestPlaceholder).toBe('[EMAIL_1000000]'.length)
  }, 60_000)
})

describe('createMasker and maskDeep', () => {
  test('keeps one numbering across calls, so a later text never reuses a placeholder', () => {
    const masker = createMasker()
    masker.reserve(['CPF 123.456.789-09'])
    expect(masker.mask('CPF 123.456.789-09')).toBe('CPF [CPF_1]')
    expect(maskDeep(masker, { a: '987.654.321-00', b: ['123.456.789-09'] })).toEqual({
      a: '[CPF_2]',
      b: ['[CPF_1]'],
    })
    expect(masker.restore('[CPF_1] e [CPF_2]')).toBe('123.456.789-09 e 987.654.321-00')
  })

  test('starts above a placeholder that a later value already carries as text', () => {
    const masker = createMasker()
    expect(maskDeep(masker, { note: 'ref [CPF_4] and 123.456.789-09' })).toEqual({ note: 'ref [CPF_4] and [CPF_5]' })
  })

  test('detectIdentifiers returns one entry for each kind, with the matched text', () => {
    const text = 'CPF 123.456.789-09, CNPJ 12.345.678/0001-90, OAB/SP 123456, ana@example.com, (11) 98765-4321'
    expect(detectIdentifiers(text)).toEqual([
      { kind: 'cpf', value: '123.456.789-09' },
      { kind: 'cnpj', value: '12.345.678/0001-90' },
      { kind: 'oab', value: 'OAB/SP 123456' },
      { kind: 'email', value: 'ana@example.com' },
      { kind: 'phone', value: '(11) 98765-4321' },
    ])
  })

  test('detectIdentifiers returns an empty array for a text with none', () => {
    expect(detectIdentifiers('Prazos da semana: audiência na terça, 3 petições.')).toEqual([])
    expect(detectIdentifiers('')).toEqual([])
  })

  test('detectIdentifiers skips a placeholder already in the text and is repeatable', () => {
    const text = 'ref [CPF_1] e 987.654.321-00'
    expect(detectIdentifiers(text)).toEqual([{ kind: 'cpf', value: '987.654.321-00' }])
    expect(detectIdentifiers(text)).toEqual(detectIdentifiers(text))
  })

  test('masks keys and string values at any depth and leaves numbers, booleans and null alone', () => {
    const masker = createMasker()
    const masked = maskDeep(masker, {
      'ana@example.com': { n: 12345678909, ok: true, none: null, list: ['ana@example.com'] },
    })
    expect(masked).toEqual({ '[EMAIL_1]': { n: 12345678909, ok: true, none: null, list: ['[EMAIL_1]'] } })
  })
})
