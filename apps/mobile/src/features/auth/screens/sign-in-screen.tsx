import { signInWithEmail } from '@tc96/auth-actions'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput } from 'react-native'
import { vocabulary } from '../../../config/vocabulary'
import { authClient } from '../lib/auth-client'
import { signInErrors } from '../lib/sign-in-errors'

/** Signs in with email and password. The navigator leaves this screen by itself once the session exists. */
export function SignInScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<ReturnType<typeof signInErrors>>()

  const submit = async () => {
    const invalid = signInErrors({ email, password })
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid) return
    setPending(true)
    const result = await signInWithEmail(authClient, { email, password })
    setPending(false)
    if (!result.ok) setError(result.message)
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <TextInput
        accessibilityLabel={vocabulary.auth.email}
        autoCapitalize="none"
        autoComplete="email"
        inputMode="email"
        onChangeText={setEmail}
        placeholder={vocabulary.auth.email}
        style={styles.input}
        value={email}
      />
      {fieldErrors?.email ? <Text style={styles.error}>{fieldErrors.email}</Text> : null}
      <TextInput
        accessibilityLabel={vocabulary.auth.password}
        autoComplete="current-password"
        onChangeText={setPassword}
        onSubmitEditing={() => void submit()}
        placeholder={vocabulary.auth.password}
        secureTextEntry
        style={styles.input}
        value={password}
      />
      {fieldErrors?.password ? <Text style={styles.error}>{fieldErrors.password}</Text> : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Pressable accessibilityRole="button" disabled={pending} onPress={() => void submit()} style={styles.button}>
        <Text style={styles.buttonText}>{pending ? vocabulary.auth.pending : vocabulary.auth.submit}</Text>
      </Pressable>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 12, padding: 24, backgroundColor: '#ffffff' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#71717a',
    borderRadius: 8,
    paddingHorizontal: 12,
    color: '#18181b',
  },
  error: { color: '#b91c1c' },
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#18181b',
  },
  buttonText: { color: '#ffffff', fontWeight: '600' },
})
