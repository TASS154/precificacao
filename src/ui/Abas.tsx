export type Aba = "ideal" | "lucro" | "custo";

const ITENS: { id: Aba; nome: string }[] = [
  { id: "ideal", nome: "Preço" },
  { id: "lucro", nome: "Lucro" },
  { id: "custo", nome: "Custo" },
];

export function Abas({ aba, onChange }: { aba: Aba; onChange: (aba: Aba) => void }) {
  return (
    <div className="chips" role="tablist" aria-label="Seções">
      {ITENS.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className={aba === item.id ? "chip ativo" : "chip"}
          aria-selected={aba === item.id}
          onClick={() => onChange(item.id)}
        >
          {item.nome}
        </button>
      ))}
    </div>
  );
}

export function GuardarFixo({ onGuardar }: { onGuardar: () => void }) {
  return (
    <button type="button" className="bolha bolha-fixa" onClick={onGuardar} aria-label="Guardar produto" data-tour="guardar">
      +
    </button>
  );
}
