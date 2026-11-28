import type { TaskPage } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { ROUTES, TASKS_PAGE_SIZE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { TaskCompletedToggle } from './task-completed-toggle'

type TasksListProps = {
  page: TaskPage
  offset: number
  onOffset: (offset: number) => void
  onChanged: () => void
}

/**
 * One page of tasks: each with its done box and a link to its own page, and the buttons to the previous and the next
 * page. It renders the page it receives; where the page comes from is the screen's business.
 */
export function TasksList({ page, offset, onOffset, onChanged }: TasksListProps) {
  return (
    <section className="space-y-4">
      <p className="text-muted-foreground text-sm" data-testid="tasks-total">
        {vocabulary.tasks.total(page.total)}
      </p>
      <ul className="space-y-2" data-testid="tasks">
        {page.items.map((task) => (
          <li className="flex items-center gap-3" key={task.id}>
            <TaskCompletedToggle onSaved={onChanged} task={task} />
            <a className={task.completed ? 'line-through' : undefined} href={ROUTES.task(task.id)}>
              {task.title}
            </a>
          </li>
        ))}
      </ul>
      <nav className="flex gap-2">
        {offset > 0 ? (
          <Button onClick={() => onOffset(Math.max(0, offset - TASKS_PAGE_SIZE))} variant="outline">
            {vocabulary.tasks.previous}
          </Button>
        ) : null}
        {page.hasMore ? (
          <Button onClick={() => onOffset(offset + TASKS_PAGE_SIZE)} variant="outline">
            {vocabulary.tasks.next}
          </Button>
        ) : null}
      </nav>
    </section>
  )
}
