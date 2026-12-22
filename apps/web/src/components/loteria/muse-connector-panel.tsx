'use client';

import { useEffect, useRef, useState } from 'react';

export interface MuseTicketRow {
  number: string;
  played: string;
  paid: string;
}

const MCP_URL = 'https://agentrepo.dev/api/loteria/mcp';
const OPENAPI_URL = 'https://agentrepo.dev/api/loteria/openapi.json';

function buildOnboardingPrompt(es: boolean): string {
  if (es) {
    return (
      `Quiero conectar Agent Repo Lotería. Busca el conector en tu directorio. ` +
      `Si no está, intenta crear un conector personalizado de solo lectura con el servidor MCP ${MCP_URL}. ` +
      `Si necesitas esquema OpenAPI en lugar de MCP, usa ${OPENAPI_URL}. ` +
      `Muéstrame el proveedor y los permisos antes de conectarlo. ` +
      `Comprueba si aparecen validar_numero y validar_numeros. ` +
      `Si no puedes conectarlo, dime qué paso falta. No simules que está conectado.`
    );
  }
  return (
    `I want to connect Agent Repo Lotería. Search for the connector in your directory. ` +
    `If it is not listed, try creating a read-only custom connector with the MCP server ${MCP_URL}. ` +
    `If you need an OpenAPI schema instead of MCP, use ${OPENAPI_URL}. ` +
    `Show me the provider and permissions before connecting. ` +
    `Check whether validar_numero and validar_numeros are available. ` +
    `If you cannot connect it, tell me which step is missing. Do not pretend it is connected.`
  );
}

function buildQueryPrompt(rows: MuseTicketRow[], es: boolean): string | null {
  const valid = rows.filter((r) => /^[0-9]{5}$/.test(r.number.trim()));
  if (valid.length === 0) return null;

  const lines = valid.map((r) => {
    const num = r.number.trim();
    const played = (r.played.trim() || '20').replace(',', '.');
    const paid = r.paid.trim().replace(',', '.');
    if (es) {
      return paid && paid !== played
        ? `- Número ${num}: juego ${played} € (pagué ${paid} €)`
        : `- Número ${num}: juego ${played} €`;
    }
    return paid && paid !== played
      ? `- Number ${num}: played ${played} EUR (paid ${paid} EUR)`
      : `- Number ${num}: played ${played} EUR`;
  });

  if (es) {
    return [
      'Usa el conector Agent Repo Lotería. Si no está disponible, avísame y detente.',
      'Comprueba estas participaciones de la Lotería de Navidad 2026 conservando los ceros iniciales, dime cuánto corresponde a cada una (con donativo y retención si aplica) y si el resultado es provisional o definitivo:',
      ...lines,
    ].join('\n');
  }

  return [
    'Use the Agent Repo Lotería connector. If it is unavailable, let me know and stop.',
    'Check these 2026 Spanish Christmas Lottery tickets preserving leading zeros, tell me the amount for each (including donation and estimated tax if applicable) and whether the result is provisional or final:',
    ...lines,
  ].join('\n');
}

export function MuseConnectorPanel({
  locale,
  rows,
}: {
  locale: 'es' | 'en';
  rows: MuseTicketRow[];
}) {
  const es = locale === 'es';
  const [canShare, setCanShare] = useState(false);
  const [mode, setMode] = useState<'setup' | 'query'>('setup');
  const [status, setStatus] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  const queryText = buildQueryPrompt(rows, es);
  const activeText =
    mode === 'query' && queryText ? queryText : buildOnboardingPrompt(es);

  function selectManual(fallbackMsg: string) {
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.select();
      el.setSelectionRange(0, el.value.length);
    }
    setStatus(fallbackMsg);
  }

  async function handleCopy(text: string, successMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(successMsg);
    } catch {
      selectManual(
        es
          ? 'Copia el texto seleccionado y pégalo en Muse.'
          : 'Copy the selected text and paste it into Muse.',
      );
    }
  }

  async function handleShare() {
    if (!canShare) return;
    try {
      await navigator.share({ text: activeText });
      setStatus(
        es
          ? 'Comprueba en Muse si debes confirmar el acceso o revisar la respuesta.'
          : 'Check Muse to confirm permissions or review the response.',
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatus(
          es
            ? 'Puedes volver a compartir cuando quieras.'
            : 'You can share again whenever you want.',
        );
      } else {
        selectManual(
          es
            ? 'Copia el texto seleccionado y pégalo en Muse.'
            : 'Copy the selected text and paste it into Muse.',
        );
      }
    }
  }

  function handlePrepareQuery() {
    if (!queryText) {
      setStatus(
        es
          ? 'Introduce primero al menos un número de 5 cifras en el formulario superior.'
          : 'Enter at least one 5-digit number in the form above first.',
      );
      return;
    }
    setMode('query');
    setStatus(
      es
        ? 'Consulta lista. Revisa los números y cópiala o compártela en Muse.'
        : 'Query ready. Review your numbers and copy or share it to Muse.',
    );
  }

  return (
    <section
      aria-labelledby="muse-connector-title"
      className="space-y-4 rounded-[12px] border border-[var(--color-border-soft)] bg-[var(--color-bg-warm-white)] p-5 sm:p-6"
    >
      <div className="space-y-1">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--color-brand-garnet)]">
          MCP · WhatsApp · Claude · ChatGPT
        </p>
        <h2
          id="muse-connector-title"
          className="text-lg font-semibold text-[var(--color-text-primary)]"
        >
          {es ? 'Usar con Muse (WhatsApp) y otros asistentes' : 'Use with Muse (WhatsApp) and AI assistants'}
        </h2>
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
          {es
            ? 'La primera vez, envía estas instrucciones a Muse y revisa los permisos antes de aceptar. Solo consulta premios: no necesita acceder a tus contactos, conversaciones, fotos ni pagos.'
            : 'The first time, send these instructions to Muse and review permissions before accepting. Read-only prize lookup: it does not need access to your contacts, chats, photos, or payments.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('setup');
            setStatus('');
          }}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            mode === 'setup'
              ? 'bg-[var(--color-brand-garnet)] text-white'
              : 'border border-[var(--color-border-medium)] bg-[var(--color-bg-paper)] text-[var(--color-text-secondary)]'
          }`}
        >
          {es ? '1. Primera vez (alta)' : '1. First time (setup)'}
        </button>
        <button
          type="button"
          onClick={handlePrepareQuery}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            mode === 'query'
              ? 'bg-[var(--color-brand-garnet)] text-white'
              : 'border border-[var(--color-border-medium)] bg-[var(--color-bg-paper)] text-[var(--color-text-secondary)]'
          }`}
        >
          {es ? '2. Preparar mi consulta' : '2. Prepare my query'}
        </button>
      </div>

      <textarea
        ref={textareaRef}
        readOnly
        rows={mode === 'query' ? 5 : 4}
        aria-label={
          es ? 'Instrucciones para Muse' : 'Instructions for Muse'
        }
        value={activeText}
        className="w-full rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-paper)] p-3 font-mono text-xs leading-5 text-[var(--color-text-primary)]"
      />

      <div className="flex flex-wrap items-center gap-2.5">
        {canShare && (
          <button
            type="button"
            onClick={handleShare}
            className="rounded-md bg-[var(--color-brand-garnet)] px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            {es ? 'Compartir instrucciones' : 'Share instructions'}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            handleCopy(
              activeText,
              es
                ? 'Copiado. Abre Muse en WhatsApp o web, pega y envía.'
                : 'Copied. Open Muse in WhatsApp or web, paste and send.',
            )
          }
          className="rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-paper)] px-4 py-2 text-xs font-medium text-[var(--color-text-primary)] hover:border-[var(--color-brand-garnet)]"
        >
          {es ? 'Copiar instrucciones' : 'Copy instructions'}
        </button>
        <a
          href="https://muse.ai/"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-[var(--color-border-soft)] px-4 py-2 text-xs font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-brand-garnet)] hover:text-[var(--color-text-primary)]"
        >
          {es ? 'Abrir Muse web' : 'Open Muse web'}
        </a>
      </div>

      {status && (
        <p
          role="status"
          className="text-xs font-medium text-[var(--color-brand-garnet)]"
        >
          {status}
        </p>
      )}

      <div className="space-y-2 border-t border-[var(--color-border-soft)] pt-3 text-xs text-[var(--color-text-secondary)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>{es ? 'URL MCP remota (Claude / ChatGPT / Muse):' : 'Remote MCP URL (Claude / ChatGPT / Muse):'}</strong>{' '}
            <code className="rounded bg-[var(--color-bg-paper)] px-1.5 py-0.5 text-[11px] text-[var(--color-text-primary)]">
              {MCP_URL}
            </code>
          </span>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                MCP_URL,
                es
                  ? 'URL MCP copiada al portapapeles.'
                  : 'MCP URL copied to clipboard.',
              )
            }
            className="font-mono text-[11px] underline decoration-[var(--color-brand-garnet)] underline-offset-2 hover:text-[var(--color-brand-garnet)]"
          >
            {es ? 'Copiar URL MCP' : 'Copy MCP URL'}
          </button>
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)]">
          {es
            ? 'Claude: Conectores > Añadir conector personalizado. ChatGPT: Modo desarrollador > Crear app con la URL MCP. Esquema OpenAPI de respaldo: '
            : 'Claude: Connectors > Add custom connector. ChatGPT: Developer mode > Create app with the MCP URL. Backup OpenAPI schema: '}
          <a
            href={OPENAPI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[var(--color-text-primary)]"
          >
            /api/loteria/openapi.json
          </a>
        </p>
      </div>
    </section>
  );
}
