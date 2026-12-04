import {
  Link,
  createFileRoute,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import { FormMessage, type FormResult } from '~/components/FormMessage'
import { Panel } from '~/components/Panel'
import { Turnstile } from '~/components/Turnstile'
import { runAction } from '~/lib/run-action'
import { getPublicConfigFn, signInFn } from '~/server/auth.functions'

export const Route = createFileRoute('/login')({
  ssr: true,
  beforeLoad: ({ context }) => {
    if (context.session) throw redirect({ to: '/account', search: { tab: 'profile' } })
  },
  loader: async () => ({
    config: await getPublicConfigFn(),
  }),
  head: () => ({
    meta: [{ title: 'Log in | p0ntus' }],
  }),
  component: LoginRoute,
})

function LoginRoute() {
  const { config } = Route.useLoaderData()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<FormResult>(null)
  const [token, setToken] = useState<string | null>(null)
  const [resetSignal, setResetSignal] = useState(0)

  return (
    <div className="canvas page page-narrow">
      <h1>Log in</h1>

      <Panel title="Account login">
        <form
          className="stack-form"
          onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            if (!token) {
              setResult({
                ok: false,
                message: 'Complete the verification challenge first.',
              })
              return
            }
            setBusy(true)
            setResult(null)
            const next = await runAction(
              () =>
                signInFn({
                  data: {
                    email: String(form.get('email') ?? ''),
                    password: String(form.get('password') ?? ''),
                    captchaToken: token,
                  },
                }),
              'Login could not be completed. Try again.',
            )
            setBusy(false)
            setResult(next)
            if (next.ok) {
              await router.invalidate()
              await router.navigate({ to: '/account', search: { tab: 'profile' } })
            } else {
              setToken(null)
              setResetSignal((value) => value + 1)
            }
          }}
        >
          <label className="field">
            <span>Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <Turnstile
            siteKey={config.siteKey}
            onToken={setToken}
            resetSignal={resetSignal}
          />
          <button type="submit" className="button" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
          <FormMessage result={result} />
        </form>

        <p className="form-footnote">
          Need an account? <Link to="/signup">Create one</Link>.
        </p>
      </Panel>
    </div>
  )
}
