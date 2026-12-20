type Props = {
  title: string;
  items: readonly string[];
};

export function Notes({ title, items }: Props) {
  if (items.length === 0) {
    return null;
  }
  return (
    <details className="foot">
      <summary>{title}</summary>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}
