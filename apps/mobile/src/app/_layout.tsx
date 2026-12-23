import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { vocabulary } from '../config/vocabulary'
import { authClient } from '../features/auth'

/** The navigator: the tasks for who has a session, the sign-in for who has none. */
export default function RootLayout() {
  const { data: session, isPending } = authClient.useSession()
  if (isPending) return null
  return (
    <>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Protected guard={session !== null}>
          <Stack.Screen name="index" options={{ title: vocabulary.tasks.title }} />
        </Stack.Protected>
        <Stack.Protected guard={session === null}>
          <Stack.Screen name="sign-in" options={{ title: vocabulary.auth.title }} />
        </Stack.Protected>
      </Stack>
    </>
  )
}
