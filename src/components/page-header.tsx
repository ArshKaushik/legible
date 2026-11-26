export function PageHeader({
  title,
  lede,
}: {
  title: string;
  lede: string;
}) {
  return (
    <header className="mb-8 max-w-prose">
      <h1 className="text-3xl font-medium">{title}</h1>
      <p className="text-muted-foreground mt-2 text-base">{lede}</p>
    </header>
  );
}
