export function PageHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line px-4 md:px-7">
      <h1 className="m-0 text-lg font-bold text-ink">{title}</h1>
      {right}
    </div>
  );
}
