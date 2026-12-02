import { formatBRL, formatPercent } from "../domain/money";
import type { Cotacao, Meta, ResultadoIdeal } from "../domain/types";
import { rotuloMeta, statusDoResultado } from "../domain/engine";
import { LIMITES, resumoDaCotacao, resumoValido } from "../domain/limites";
import { BotaoCompartilhar } from "./Compartilhar";

export function ResultadoIdealPainel({
  resultado,
  meta,
  nomeSimulacao,
  onNome,
  onSalvar,
  onCompartilhar,
}: {
  resultado: ResultadoIdeal;
  meta: Meta;
  nomeSimulacao: string;
  onNome: (nome: string) => void;
  onSalvar: () => void;
  onCompartilhar?: () => void;
}) {
  if (!resultado.ok || !resultado.cotacao) {
    return (
      <section className="resultado" aria-live="polite">
        <p className="kicker">Não foi possível calcular</p>
        <ul className="motivos">
          {resultado.motivos.map((motivo) => (
            <li key={motivo}>{motivo}</li>
          ))}
        </ul>
        {resultado.precoMinimo?.ok ? <Minimo cotacao={resultado.precoMinimo} /> : null}
      </section>
    );
  }

  const cotacao = resultado.cotacao;
  return (
    <section className="resultado" aria-live="polite">
      <div className="cabeca-resultado">
        <p className="kicker">Preço ideal efetivo</p>
        {onCompartilhar ? <BotaoCompartilhar onClick={onCompartilhar} /> : null}
      </div>
      <p className="numero">{formatBRL(cotacao.precoEfetivo)}</p>
      <p className="meta-usada">Meta usada: {rotuloMeta(meta)}</p>
      {cotacao.precoAnuncio !== cotacao.precoEfetivo ? (
        <p className="linha-forte">Preço original do anúncio: {formatBRL(cotacao.precoAnuncio)}</p>
      ) : null}
      <Resumo cotacao={cotacao} meta={meta} mostrarPreco={false} />
      {resultado.precoMinimo?.ok ? <Minimo cotacao={resultado.precoMinimo} /> : null}
      <Detalhes cotacao={cotacao} />
      <Salvar nome={nomeSimulacao} onNome={onNome} onSalvar={onSalvar} cotacao={cotacao} />
    </section>
  );
}

export function ResultadoLucroPainel({
  cotacao,
  meta,
  nomeSimulacao,
  onNome,
  onSalvar,
  onCompartilhar,
}: {
  cotacao: Cotacao;
  meta: Meta | null;
  nomeSimulacao: string;
  onNome: (nome: string) => void;
  onSalvar: () => void;
  onCompartilhar?: () => void;
}) {
  if (!cotacao.ok) {
    return (
      <section className="resultado" aria-live="polite">
        <p className="kicker">Não foi possível calcular</p>
        <ul className="motivos">
          {cotacao.motivos.map((motivo) => (
            <li key={motivo}>{motivo}</li>
          ))}
        </ul>
      </section>
    );
  }
  const status = statusDoResultado(cotacao.lucro, meta, cotacao);
  return (
    <section className="resultado" aria-live="polite">
      <div className="cabeca-resultado">
        <p className="kicker">Lucro da venda</p>
        {onCompartilhar ? <BotaoCompartilhar onClick={onCompartilhar} /> : null}
      </div>
      <p className="numero">{formatBRL(cotacao.lucro)}</p>
      <p className={`status status-${status.status}`}>{status.texto}</p>
      {meta ? <p className="meta-usada">Meta informada: {rotuloMeta(meta)}</p> : <p className="meta-usada">Sem meta nesta conta</p>}
      <Resumo cotacao={cotacao} meta={null} mostrarPreco />
      <Detalhes cotacao={cotacao} />
      <Salvar nome={nomeSimulacao} onNome={onNome} onSalvar={onSalvar} cotacao={cotacao} />
    </section>
  );
}

export function ListaMotivos({ motivos }: { motivos: string[] }) {
  if (!motivos.length) return null;
  return (
    <section className="resultado" aria-live="polite">
      <p className="kicker">Falta alguma informação</p>
      <ul className="motivos">
        {motivos.map((motivo) => (
          <li key={motivo}>{motivo}</li>
        ))}
      </ul>
    </section>
  );
}

function Resumo({ cotacao, meta, mostrarPreco }: { cotacao: Cotacao; meta: Meta | null; mostrarPreco: boolean }) {
  const status = statusDoResultado(cotacao.lucro, meta, cotacao);
  return (
    <>
      {meta ? <p className={`status status-${status.status}`}>{status.texto}</p> : null}
      <dl className="grade">
        {mostrarPreco ? (
          <div>
            <dt>Preço efetivo</dt>
            <dd>{formatBRL(cotacao.precoEfetivo)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Repasse estimado</dt>
          <dd>{formatBRL(cotacao.repasse)}</dd>
        </div>
        <div>
          <dt>Imposto</dt>
          <dd>{formatBRL(cotacao.imposto)}</dd>
        </div>
        <div>
          <dt>Lucro</dt>
          <dd>{formatBRL(cotacao.lucro)}</dd>
        </div>
        <div>
          <dt>Margem sobre a venda</dt>
          <dd>{cotacao.margem == null ? "Não calculável" : formatPercent(cotacao.margem)}</dd>
        </div>
        <div>
          <dt>Retorno sobre o custo</dt>
          <dd>{cotacao.retorno == null ? "Não calculável" : formatPercent(cotacao.retorno)}</dd>
        </div>
      </dl>
      <p className="apoio">Repasse é o que a loja devolve. Lucro desconta o resto.</p>
    </>
  );
}

function Minimo({ cotacao }: { cotacao: Cotacao }) {
  return (
    <div className="minimo">
      <p>Preço mínimo sem prejuízo: {formatBRL(cotacao.precoEfetivo)}</p>
      {cotacao.precoAnuncio !== cotacao.precoEfetivo ? (
        <p>Preço original para chegar nesse mínimo: {formatBRL(cotacao.precoAnuncio)}</p>
      ) : null}
    </div>
  );
}

function Detalhes({ cotacao }: { cotacao: Cotacao }) {
  return (
    <>
      <p className="faixa">{cotacao.faixa}</p>
      {cotacao.avisoFaixa ? (
        <p className="aviso-faixa">
          Limite de {cotacao.avisoFaixa.limite}. Antes: {cotacao.avisoFaixa.taxaAnterior}. Agora: {cotacao.avisoFaixa.taxaNova}. Efeito no
          lucro: {formatBRL(cotacao.avisoFaixa.efeitoLucro)}.
        </p>
      ) : null}
      <ul className="deducoes">
        {cotacao.linhas.map((item) => (
          <li key={item.id}>
            <span>
              {item.rotulo}
              {item.observacao ? <small>{item.observacao}</small> : null}
            </span>
            <strong>{formatBRL(item.valor)}</strong>
          </li>
        ))}
      </ul>
      {cotacao.avisos.length ? (
        <ul className="avisos">
          {cotacao.avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Salvar({
  nome,
  onNome,
  onSalvar,
  cotacao,
}: {
  nome: string;
  onNome: (nome: string) => void;
  onSalvar: () => void;
  cotacao: Cotacao;
}) {
  const calculoValido = resumoValido({ ...resumoDaCotacao(cotacao) });
  return (
    <div className="salvar">
      <label className="campo">
        <span className="rotulo">Nome da simulação</span>
        <input
          value={nome}
          maxLength={LIMITES.nomeSimulacao}
          onChange={(evento) => onNome(evento.target.value)}
          placeholder="Caderno A5 — Shopee"
        />
      </label>
      <button type="button" className="secundario" onClick={onSalvar} disabled={!nome.trim() || !calculoValido}>
        Salvar simulação
      </button>
      {!calculoValido ? <p className="nota">Este cálculo não deu um valor válido. Revise os campos para salvar.</p> : null}
    </div>
  );
}
