import { ESCALA_CLIENT_LABEL, isEscalaProgram } from "../../domain/entrega/escala";

type Props = {
  name: string;
  program: string | null | undefined;
  as?: "span" | "strong" | "b";
  className?: string;
};

export function ClientName({ name, program, as = "span", className }: Props) {
  const escala = isEscalaProgram(program);
  const classes = [className, escala ? "client-name-escala" : null].filter(Boolean).join(" ") || undefined;
  const content = (
    <>
      {name}
      {escala ? <span className="sr-only"> ({ESCALA_CLIENT_LABEL})</span> : null}
    </>
  );
  if (as === "strong") {
    return (
      <strong className={classes} title={escala ? ESCALA_CLIENT_LABEL : undefined}>
        {content}
      </strong>
    );
  }
  if (as === "b") {
    return (
      <b className={classes} title={escala ? ESCALA_CLIENT_LABEL : undefined}>
        {content}
      </b>
    );
  }
  return (
    <span className={classes} title={escala ? ESCALA_CLIENT_LABEL : undefined}>
      {content}
    </span>
  );
}

export function EscalaLegend() {
  return (
    <p className="escala-legend">
      <span className="client-name-escala">Nombre subrayado</span>
      {" · "}
      Cliente de Escala
    </p>
  );
}
