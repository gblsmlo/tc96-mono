import { z } from 'zod'

const email = z.email({ error: 'Informe um e-mail válido.' })

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Informe a senha.'),
})

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Informe seu nome.'),
  email,
  password: z
    .string()
    .min(8, 'A senha deve ter ao menos 8 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
})

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
