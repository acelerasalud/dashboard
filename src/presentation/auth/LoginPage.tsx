import { useState, type FormEvent } from "react";
import type { AuthGateway } from "../../application/auth/ports";
import { Logo } from "../shared/Logo";

type Props = {
  auth: AuthGateway;
};

function spanishAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Credenciales incorrectas.";
  }
  if (lower.includes("invalid") && lower.includes("email")) {
    return "El correo no es válido.";
  }
  if (lower.includes("email not confirmed")) {
    return "Confirma el correo antes de entrar.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Demasiados intentos. Espera un momento.";
  }
  return message;
}

export function LoginPage({ auth }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);

  async function onPassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await auth.signInWithPassword(email.trim(), password);
    setBusy(false);
    if (!result.ok) {
      setError(spanishAuthError(result.error.message));
    }
  }

  async function onMagic() {
    setBusy(true);
    setError(null);
    setMagicSent(false);
    const result = await auth.sendMagicLink(email.trim());
    setBusy(false);
    if (!result.ok) {
      setError(spanishAuthError(result.error.message));
      return;
    }
    setMagicSent(true);
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <Logo />
        <span className="eyebrow">Dashboard de Dirección</span>
        <h1>Acceso EVO</h1>
        <p className="hint">Entra con tu correo autorizado. El rol se lee de dashboard_users.</p>
        <form onSubmit={onPassword}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <label htmlFor="password">Contraseña</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          {error ? <div className="alert">{error}</div> : null}
          {magicSent ? <div className="okmsg">Revisa tu correo: te enviamos un enlace mágico.</div> : null}
          <button className="btn primary" type="submit" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
        </form>
        <div className="divider">o</div>
        <button className="btn" type="button" onClick={onMagic} disabled={busy || !email.trim()}>
          Enviar Magic Link
        </button>
      </div>
    </div>
  );
}
