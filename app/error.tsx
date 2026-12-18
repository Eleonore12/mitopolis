'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="panel" style={{ maxWidth: 360, borderRadius: 20, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="kicker">MITOPOLIS</span>
        <h1 className="display" style={{ margin: 0, fontSize: 20 }}>La ville n’a pas pu s’afficher</h1>
        <p className="muted" style={{ margin: 0, fontSize: 13, wordBreak: 'break-word' }}>{error.message || 'Erreur inconnue'}{error.digest ? ` · ${error.digest}` : ''}</p>
        <button type="button" onClick={reset} style={{ minHeight: 44, borderRadius: 12, border: 0, background: 'linear-gradient(145deg,#F8E2A0,#C8962E)', color: '#0C1830', fontWeight: 800, cursor: 'pointer' }}>Réessayer</button>
      </div>
    </main>
  );
}
