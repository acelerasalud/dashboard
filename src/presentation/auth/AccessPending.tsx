import { Logo } from "../shared/Logo";

type Props = {
  email: string;
  onSignOut: () => void;
};

export function AccessPending({ email, onSignOut }: Props) {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <Logo />
        <span className="eyebrow">Acceso pendiente</span>
        <h1>Cuenta sin rol</h1>
        <p className="hint">
          {email} ha iniciado sesión, pero todavía no figura como ceo o direccion en dashboard_users.
        </p>
        <button className="btn" type="button" onClick={onSignOut}>Cerrar sesión</button>
      </div>
    </div>
  );
}
