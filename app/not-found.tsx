import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="auth-wrap">
      <section className="card" style={{ maxWidth: 460, textAlign: 'center' }}>
        <h1>Page not found</h1>
        <p className="muted">The page you requested does not exist or has moved.</p>
        <Link className="btn" href="/">
          Return to dashboard
        </Link>
      </section>
    </main>
  );
}
