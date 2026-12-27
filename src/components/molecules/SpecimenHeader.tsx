export interface SpecimenHeaderProps {
  title: string;
  latin: string;
  hint: string;
  quiet: boolean;
}

export function SpecimenHeader({ title, latin, hint, quiet }: SpecimenHeaderProps) {
  return (
    <header className="specimen-header">
      <h1 className="specimen-title">{title}</h1>
      <p className="specimen-latin">{latin}</p>
      <p className={`specimen-hint${quiet ? " is-quiet" : ""}`}>{hint}</p>
    </header>
  );
}
