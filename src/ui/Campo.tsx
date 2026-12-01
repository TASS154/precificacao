import { useEffect, useRef, useState } from "react";
import { LIMITES } from "../domain/limites";
import { parseNumero } from "../domain/money";

export function Campo({
  label,
  value,
  onChange,
  onBlur,
  hint,
  marca,
  inputMode = "decimal",
  hero = false,
  tour,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  hint?: string;
  marca?: string;
  inputMode?: "decimal" | "numeric" | "text";
  hero?: boolean;
  tour?: string;
  /** Padrão: 20 para números. Campos de texto informam o limite das regras. */
  maxLength?: number;
}) {
  const limite = maxLength ?? (inputMode === "text" ? undefined : LIMITES.valorCurto);
  return (
    <label className={hero ? "campo hero" : "campo"} data-tour={tour}>
      <span className="rotulo">
        {label}
        {marca ? <em>{marca}</em> : null}
      </span>
      <input inputMode={inputMode} value={value} maxLength={limite} onChange={(evento) => onChange(evento.target.value)} onBlur={onBlur} />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function CampoNumero({
  label,
  value,
  onChange,
  hint,
  casas = 2,
  vazio = null,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  hint?: string;
  casas?: number;
  vazio?: number | null;
}) {
  const textoDe = (numero: number) => numero.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const [texto, setTexto] = useState(value == null ? "" : textoDe(value));
  const foco = useRef(false);

  useEffect(() => {
    if (!foco.current) setTexto(value == null ? "" : textoDe(value));
  }, [value, casas]);

  return (
    <label className="campo">
      <span className="rotulo">{label}</span>
      <input
        inputMode="decimal"
        value={texto}
        maxLength={LIMITES.valorCurto}
        onFocus={(evento) => {
          foco.current = true;
          // "0,00" já selecionado: digitar substitui em vez de virar "0,0010".
          evento.target.select();
        }}
        onBlur={() => {
          foco.current = false;
          setTexto(value == null ? "" : textoDe(value));
        }}
        onChange={(evento) => {
          setTexto(evento.target.value);
          if (!evento.target.value.trim()) onChange(vazio);
          else {
            const numero = parseNumero(evento.target.value);
            if (numero != null) onChange(numero);
          }
        }}
      />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className={ativo ? "opcao ativa" : "opcao"} aria-pressed={ativo} onClick={onClick}>
      {children}
    </button>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (valor: boolean) => void; children: string }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(evento) => onChange(evento.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
