import type { ReactNode } from "react";

type Props = {
  section: string;
  number: string;
  eyebrow: string;
  title: ReactNode;
  meta: string;
  area?: string;
};

export function SectionHead({ section, number, eyebrow, title, meta, area = "Comercial" }: Props) {
  return (
    <>
      <div className="sechead">
        <span>EVO · {area} · {section}</span>
        <span className="n">{number}</span>
      </div>
      <span className="eyebrow">{eyebrow}</span>
      <h1 className="title">{title}</h1>
      <div className="meta">{meta}</div>
    </>
  );
}
