import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { backend } from './backend'
import { EVENT } from './event'

type User = { id: string; email: string; name?: string | null }
type Reservation = {
  id: number
  full_name: string
  guests: number
  note: string | null
  created_at: string
}

type ApiError = { code?: string; message?: string; status?: number } | null | undefined

function friendly(error: ApiError, fallback: string): string {
  if (!error) return fallback
  const code = String(error.code ?? '').toUpperCase()
  if (code.includes('INVALID_EMAIL_OR_PASSWORD') || code.includes('INVALID_CREDENTIALS'))
    return 'That email and password don’t match. Try again.'
  if (code.includes('USER_ALREADY_EXISTS') || code.includes('ALREADY'))
    return 'An account with that email already exists. Sign in instead.'
  if (code.includes('PASSWORD_TOO_SHORT')) return 'Use a password of at least 8 characters.'
  if (code.includes('INVALID_EMAIL')) return 'Enter a valid email address.'
  if (code.includes('TOO_MANY') || error.status === 429)
    return 'Too many attempts. Wait a minute and try again.'
  if (code === '23505' || code === 'WRITE_CONFLICT') return 'You already have a reservation.'
  return fallback
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await backend().auth.getSession()
        if (!cancelled) setUser((data?.session?.user ?? null) as User | null)
      } finally {
        if (!cancelled) setChecking(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="page">
      <header className="hero">
        <p className="eyebrow">You’re invited</p>
        <h1>{EVENT.name}</h1>
        <p className="meta">
          <span>{EVENT.date}</span>
          <span aria-hidden="true">·</span>
          <span>{EVENT.place}</span>
        </p>
        <p className="blurb">{EVENT.blurb}</p>
      </header>

      <main className="card">
        {checking ? (
          <p className="muted" role="status">Checking sign-in…</p>
        ) : user ? (
          <SignedIn user={user} onSignedOut={() => setUser(null)} />
        ) : (
          <AuthForm onSignedIn={setUser} />
        )}
      </main>

      <footer className="foot">Your reservation is private: only you can see it.</footer>
    </div>
  )
}

function AuthForm({ onSignedIn }: { onSignedIn: (u: User) => void }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const auth = backend().auth
      if (mode === 'signup') {
        const up = await auth.signUp.email({ email, password, name: name || email.split('@')[0] })
        if (up.error) return setError(friendly(up.error, 'We couldn’t create your account.'))
      }
      const res = await auth.signIn.email({ email, password })
      if (res.error) return setError(friendly(res.error, 'We couldn’t sign you in.'))
      const { data } = await auth.getSession()
      const u = (data?.session?.user ?? res.data?.user) as User | undefined
      if (u) onSignedIn(u)
      else setError('Signed in, but the session could not be loaded. Reload the page.')
    } catch {
      setError('Couldn’t reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="form" aria-label={mode === 'signin' ? 'Sign in' : 'Create account'}>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => { setMode('signin'); setError('') }}>
          Sign in
        </button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setError('') }}>
          Create account
        </button>
      </div>

      {mode === 'signup' && (
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
        </label>
      )}
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          minLength={8}
          required
        />
      </label>

      {error && <p className="error" role="alert">{error}</p>}

      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
      </button>
    </form>
  )
}

function SignedIn({ user, onSignedOut }: { user: User; onSignedOut: () => void }) {
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error } = await backend()
      .from('reservations')
      .select('id, full_name, guests, note, created_at')
      .limit(1)
    if (error) setError('We couldn’t load your reservation. Reload to try again.')
    setReservation((data?.[0] as Reservation | undefined) ?? null)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function signOut() {
    await backend().auth.signOut()
    onSignedOut()
  }

  return (
    <div>
      <div className="who">
        <span>
          Signed in as <strong>{user.email}</strong>
        </span>
        <button type="button" className="link" onClick={signOut}>
          Sign out
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {loading ? (
        <p className="muted" role="status">Loading your reservation…</p>
      ) : reservation ? (
        <ReservationCard reservation={reservation} onCancelled={() => setReservation(null)} />
      ) : (
        <ReserveForm defaultName={user.name ?? ''} onReserved={setReservation} onConflict={load} />
      )}
    </div>
  )
}

function ReserveForm({
  defaultName,
  onReserved,
  onConflict,
}: {
  defaultName: string
  onReserved: (r: Reservation) => void
  onConflict: () => void
}) {
  const [fullName, setFullName] = useState(defaultName)
  const [guests, setGuests] = useState(1)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await backend()
      .from('reservations')
      .insert({ full_name: fullName.trim(), guests, note: note.trim() || null })
      .select('id, full_name, guests, note, created_at')
    setBusy(false)
    if (error) {
      if (error.code === '23505' || error.code === 'WRITE_CONFLICT') return onConflict()
      return setError(friendly(error, 'We couldn’t save your reservation. Try again.'))
    }
    if (data?.[0]) onReserved(data[0] as Reservation)
  }

  return (
    <form onSubmit={submit} className="form" aria-label="Reserve a spot">
      <h2>Reserve your spot</h2>
      <label>
        Name on the guest list
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} required />
      </label>
      <label>
        Number of people (including you)
        <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Anything we should know? <span className="muted">(optional)</span></span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Reserving…' : 'Reserve my spot'}
      </button>
    </form>
  )
}

function ReservationCard({ reservation, onCancelled }: { reservation: Reservation; onCancelled: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function cancel() {
    if (!confirm('Cancel your reservation? Your spot will be released.')) return
    setBusy(true)
    const { error } = await backend().from('reservations').delete().eq('id', reservation.id)
    setBusy(false)
    if (error) return setError('We couldn’t cancel your reservation. Try again.')
    onCancelled()
  }

  return (
    <section className="reservation" aria-label="Your reservation">
      <p className="badge">✓ You’re on the list</p>
      <dl>
        <dt>Name</dt>
        <dd>{reservation.full_name}</dd>
        <dt>Party size</dt>
        <dd>{reservation.guests} {reservation.guests === 1 ? 'person' : 'people'}</dd>
        {reservation.note && (
          <>
            <dt>Note</dt>
            <dd>{reservation.note}</dd>
          </>
        )}
        <dt>Reserved</dt>
        <dd>{new Date(reservation.created_at).toLocaleString()}</dd>
      </dl>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="secondary" onClick={cancel} disabled={busy}>
        {busy ? 'Cancelling…' : 'Cancel reservation'}
      </button>
    </section>
  )
}
