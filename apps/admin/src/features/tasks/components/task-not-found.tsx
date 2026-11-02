import { NotFoundSurface } from '../../core'

/**
 * The screen of a task the viewer cannot open: an id that does not exist, one of another workspace and a restricted
 * one the viewer may not read all look the same, so the screen says nothing about which it was (AC-13, AC-25, AC-47).
 * One neutral line and a way back to the list.
 */
export function TaskNotFound() {
  return <NotFoundSurface label="Voltar para as tarefas" to="/$slug/tasks" />
}
