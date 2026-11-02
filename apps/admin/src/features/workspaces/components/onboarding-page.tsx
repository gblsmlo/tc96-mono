import { useNavigate } from '@tanstack/react-router'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@tc96/ui/card'
import { OnboardingForm } from './onboarding-form'

/** `/onboarding`: the one step that gives a new user their workspace, then its home (AC-08). */
export function OnboardingPage({ create }: { create?: Parameters<typeof OnboardingForm>[0]['create'] }) {
  const navigate = useNavigate()

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Crie seu workspace</CardTitle>
          <CardDescription>Dê um nome ao espaço onde você e sua equipe vão trabalhar.</CardDescription>
        </CardHeader>
        <CardPanel>
          <OnboardingForm
            create={create}
            onCreated={(workspace) => navigate({ to: '/$slug', params: { slug: workspace.slug }, replace: true })}
          />
        </CardPanel>
      </Card>
    </main>
  )
}
