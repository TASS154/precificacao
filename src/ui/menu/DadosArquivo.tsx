import { useRef, useState } from "react";
import { exportarDados, lerArquivoDados, nomeDoArquivo, type LeituraArquivo, type ModoImportacao } from "../../domain/arquivoDados";
import type { BancoLocal } from "../../domain/types";

/** Exporta tudo para um arquivo JSON e importa um arquivo exportado antes. */
export function DadosArquivo({ banco, onAplicar }: { banco: BancoLocal; onAplicar: (dados: BancoLocal, modo: ModoImportacao) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [leitura, setLeitura] = useState<LeituraArquivo | null>(null);
  const [nomeLido, setNomeLido] = useState("");
  const [confirmarTroca, setConfirmarTroca] = useState(false);

  function exportar() {
    const blob = new Blob([JSON.stringify(exportarDados(banco), null, 2)], { type: "application/json" });
    const endereco = URL.createObjectURL(blob);
    const ancora = document.createElement("a");
    ancora.href = endereco;
    ancora.download = nomeDoArquivo();
    ancora.click();
    URL.revokeObjectURL(endereco);
  }

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    setConfirmarTroca(false);
    setNomeLido(arquivo.name);
    if (arquivo.size > 8 * 1024 * 1024) {
      setLeitura({ ok: false, motivo: "O arquivo é grande demais para ser do Precificar." });
      return;
    }
    setLeitura(lerArquivoDados(await arquivo.text()));
  }

  function aplicar(modo: ModoImportacao) {
    if (!leitura?.ok) return;
    onAplicar(leitura.dados, modo);
    setLeitura(null);
    setConfirmarTroca(false);
  }

  return (
    <div className="menu-conteudo">
      <section className="bloco">
        <h3>Exportar</h3>
        <p className="apoio">
          Baixa um arquivo com {banco.produtos.length} produto(s), {banco.simulacoes.length} simulação(ões), taxas, materiais e impostos.
          Guarde como cópia de segurança ou leve para outro aparelho.
        </p>
        <button type="button" className="primario" onClick={exportar}>
          Exportar dados
        </button>
      </section>

      <section className="bloco">
        <h3>Importar</h3>
        <p className="apoio">Escolha um arquivo exportado pelo Precificar. Nada muda até você confirmar.</p>
        <input
          ref={entrada}
          type="file"
          accept="application/json,.json"
          className="so-leitor"
          tabIndex={-1}
          aria-label="Arquivo para importar"
          onChange={(evento) => {
            void escolher(evento.target.files?.[0]);
            evento.target.value = "";
          }}
        />
        <button type="button" className="secundario" onClick={() => entrada.current?.click()}>
          Escolher arquivo
        </button>

        {leitura && !leitura.ok ? (
          <p className="nota" role="alert">
            {leitura.motivo}
          </p>
        ) : null}

        {leitura?.ok ? (
          <div className="importacao-resumo">
            <p>
              <strong>{nomeLido}</strong>
              {leitura.resumo.exportadoEm ? ` · exportado em ${new Date(leitura.resumo.exportadoEm).toLocaleDateString("pt-BR")}` : ""}
            </p>
            <p className="apoio">
              {leitura.resumo.produtos} produto(s), {leitura.resumo.simulacoes} simulação(ões), {leitura.resumo.materiais} material(is),{" "}
              {leitura.resumo.empresas} empresa(s), {leitura.resumo.taxas} taxa(s) ajustada(s).
            </p>
            <div className="linha-acoes">
              <button type="button" className="primario" onClick={() => aplicar("mesclar")}>
                Mesclar com o que já tenho
              </button>
              {confirmarTroca ? (
                <button type="button" className="secundario perigo" onClick={() => aplicar("substituir")}>
                  Confirmar: apagar o atual e usar o arquivo
                </button>
              ) : (
                <button type="button" className="secundario" onClick={() => setConfirmarTroca(true)}>
                  Substituir tudo
                </button>
              )}
            </div>
            <p className="apoio">Mesclar nunca apaga: no mesmo produto vale o mais recente. Depois você pode desfazer.</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
