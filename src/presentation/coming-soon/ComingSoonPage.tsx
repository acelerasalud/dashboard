type Props = { title: string };

export function ComingSoonPage({ title }: Props) {
  return (
    <div className="soon fade">
      <span className="eyebrow">Siguiente fase</span>
      <h1>{title}</h1>
      <p>Próximamente · siguiente fase</p>
    </div>
  );
}
