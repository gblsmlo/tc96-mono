import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { TASKS_PAGE_SIZE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { useTasks } from '../hooks/use-tasks'
import type { Api } from '../lib/api-client'

/** The tasks of the active organization, one page at a time, read only. */
export function TasksScreen({ api }: { api: Api }) {
  const [offset, setOffset] = useState(0)
  const { view, reload } = useTasks(api, offset)

  if (view.status === 'loading')
    return (
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel={vocabulary.tasks.loading} />
      </View>
    )
  if (view.status === 'failed')
    return (
      <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.text}>
          {vocabulary.tasks.failure[view.failure]}
        </Text>
        <PageButton label={vocabulary.tasks.retry} onPress={reload} />
      </View>
    )
  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={view.page.items}
      keyExtractor={(task) => String(task.id)}
      ListEmptyComponent={<Text style={styles.text}>{vocabulary.tasks.empty}</Text>}
      ListFooterComponent={
        <View style={styles.pages}>
          {offset > 0 ? (
            <PageButton
              label={vocabulary.tasks.previous}
              onPress={() => setOffset(Math.max(0, offset - TASKS_PAGE_SIZE))}
            />
          ) : null}
          {view.page.hasMore ? (
            <PageButton label={vocabulary.tasks.next} onPress={() => setOffset(offset + TASKS_PAGE_SIZE)} />
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.text}>{item.title}</Text>
          <Text style={styles.state}>{item.completed ? vocabulary.tasks.completed : vocabulary.tasks.open}</Text>
        </View>
      )}
    />
  )
}

function PageButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  list: { gap: 8, padding: 16 },
  row: { gap: 4, borderRadius: 8, padding: 16, backgroundColor: '#ffffff' },
  text: { color: '#18181b' },
  state: { color: '#52525b' },
  pages: { flexDirection: 'row', gap: 8 },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
})
