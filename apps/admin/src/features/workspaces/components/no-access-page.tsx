import { StateSurface } from '@tc96/patterns'
import { Button } from '@tc96/ui/button'
import { useLogout } from '../../auth'

/**
 * `/no-access`: the user is signed in but has no workspace to open (archived or ambiguous access, AC-11). It reads
 * no workspace data, and its one action ends the session.
 */
export function NoAccessPage(options: Parameters<typeof useLogout>[0] = {}) {
  const { logout, isPending } = useLogout(options)

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <StateSurface
        actions={
          <Button loading={isPending} onClick={logout} variant="outline">
            Sair
          </Button>
        }
        description="Seu acesso a este workspace foi encerrado ou não pôde ser confirmado. Peça acesso a quem administra o workspace ou entre com outra conta."
        kind="permission"
        title="Você não tem acesso"
      />
    </main>
  )
}
