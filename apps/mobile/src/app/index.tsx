import { signOut } from '@tc96/auth-actions'
import { Stack } from 'expo-router'
import { Pressable, Text } from 'react-native'
import { env } from '../config/env'
import { vocabulary } from '../config/vocabulary'
import { authClient } from '../features/auth'
import { createApiClient, TasksScreen } from '../features/tasks'

const api = createApiClient(env.EXPO_PUBLIC_API_URL, () => authClient.getCookie())

export default function TasksRoute() {
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => void signOut(authClient)}>
              <Text>{vocabulary.auth.signOut}</Text>
            </Pressable>
          ),
        }}
      />
      <TasksScreen api={api} />
    </>
  )
}
