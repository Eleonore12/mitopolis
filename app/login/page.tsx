export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'linear-gradient(180deg,#0A1A38,#0F2A52 50%,#091630)' }}>
      <form method="post" action="/api/login" className="panel" style={{ width: '100%', maxWidth: 360, borderRadius: 20, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <span className="kicker">MITOPOLIS</span>
        <h1 className="display" style={{ margin: 0, fontSize: 24 }}>Ta ville t’attend</h1>
        <label htmlFor="password" className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Code d’accès</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          style={{ minHeight: 48, borderRadius: 12, border: '1px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.06)', color: '#fff', padding: '0 14px', fontSize: 16 }} />
        {error ? <p role="alert" style={{ margin: 0, color: '#FFB4A8', fontSize: 13 }}>Code incorrect.</p> : null}
        <button type="submit" style={{ minHeight: 48, borderRadius: 12, border: 0, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', color: '#0C1830', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Entrer</button>
      </form>
    </main>
  );
}
