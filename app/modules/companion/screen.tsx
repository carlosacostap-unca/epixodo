"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import ui from "../../components/workspace-screen.module.css";
import {
  MAX_COMPANION_MESSAGE_LENGTH,
  MAX_COMPANION_TITLE_LENGTH,
  type CompanionConversation,
  type CompanionMessage,
} from "../../lib/companion";
import styles from "./companion.module.css";

const prompts = [
  "Quiero contarte cómo me siento hoy.",
  "Tengo varias cosas en la cabeza y quiero ordenarlas.",
  "Quiero repasar cómo me fue durante el día.",
];

const timeFormat = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const mutedText = "text-sm leading-6 text-(--workspace-muted)";
const errorClass = "rounded-lg border border-[#8e5a55] bg-[#382526] px-3 py-2 text-sm text-[#ffb5a9]";
const primaryButton = `${ui.button} ${ui.primary}`;

function conversationDate(value: string) {
  const date = new Date(value);
  return date.toDateString() === new Date().toDateString() ? "Hoy" : dateFormat.format(date);
}

function conversationUrl(id: string) {
  return `/api/companion/conversations/${encodeURIComponent(id)}`;
}

function errorMessage(reason: unknown, fallback: string) {
  if (reason instanceof Error && reason.message) return reason.message;
  return fallback;
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error || "No se pudo completar la acción.");
  return payload;
}

export default function CompanionScreen() {
  const [conversations, setConversations] = useState<CompanionConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [showThread, setShowThread] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [threadError, setThreadError] = useState("");
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const threadTitleRef = useRef<HTMLHeadingElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const selectedConversation = conversations.find(({ id }) => id === selectedId);
  const query = search.trim().toLocaleLowerCase("es");
  const visibleConversations = query
    ? conversations.filter(({ title }) => title.toLocaleLowerCase("es").includes(query))
    : conversations;
  const composerDisabled = isLoading || isLoadingMessages || isSending;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void fetch("/api/companion/conversations", { cache: "no-store", signal })
      .then((response) => readJson<{ conversations: CompanionConversation[] }>(response))
      .then((payload) => {
        if (signal.aborted) return;
        const firstId = payload.conversations[0]?.id ?? null;
        setConversations(payload.conversations);
        setSelectedId(firstId);
        setIsLoadingMessages(firstId !== null);
      })
      .catch((reason: unknown) => {
        if (!signal.aborted) setHistoryError(errorMessage(reason, "No se pudieron cargar las conversaciones."));
      })
      .finally(() => {
        if (!signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedId || !isLoadingMessages) return;
    const controller = new AbortController();
    const { signal } = controller;
    void fetch(`${conversationUrl(selectedId)}/messages`, { cache: "no-store", signal })
      .then((response) => readJson<{ messages: CompanionMessage[] }>(response))
      .then((payload) => {
        if (!signal.aborted) setMessages(payload.messages);
      })
      .catch((reason: unknown) => {
        if (!signal.aborted) setThreadError(errorMessage(reason, "No se pudo abrir la conversación."));
      })
      .finally(() => {
        if (!signal.aborted) setIsLoadingMessages(false);
      });
    return () => controller.abort();
  }, [selectedId, isLoadingMessages]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, isSending, showThread]);

  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent) {
      const input = searchRef.current;
      if (!input?.offsetParent || event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"))) return;
      event.preventDefault();
      input.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  function selectConversation(id: string | null) {
    setSelectedId(id);
    setMessages([]);
    setThreadError("");
    setIsLoadingMessages(id !== null);
  }

  function openConversation(id: string) {
    if (id !== selectedId) selectConversation(id);
    setShowThread(true);
    requestAnimationFrame(() => threadTitleRef.current?.focus());
  }

  function startNewConversation() {
    selectConversation(null);
    setDraft("");
    setShowThread(true);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function returnToHistory() {
    setShowThread(false);
    requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || composerDisabled) return;
    const optimistic: CompanionMessage = {
      id: `pending-${Date.now()}`,
      conversationId: selectedId ?? "new",
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setDraft("");
    setThreadError("");
    setIsSending(true);
    setMessages((current) => [...current, optimistic]);

    try {
      const response = await fetch("/api/companion/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selectedId, content }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        conversation?: CompanionConversation;
        userMessage?: CompanionMessage;
        assistantMessage?: CompanionMessage;
      };
      const { conversation, userMessage, assistantMessage } = payload;
      if (!conversation || !userMessage) throw new Error(payload.error || "No se pudo enviar el mensaje.");

      const fresh = { ...conversation, updatedAt: (assistantMessage ?? userMessage).createdAt };
      setConversations((current) => [fresh, ...current.filter(({ id }) => id !== fresh.id)]);
      setSelectedId(fresh.id);
      setMessages((current) => [
        ...current.filter(({ id }) => id !== optimistic.id),
        userMessage,
        ...(assistantMessage ? [assistantMessage] : []),
      ]);
      if (!response.ok) setThreadError(payload.error || "No se pudo obtener una respuesta.");
    } catch (reason) {
      setMessages((current) => current.filter(({ id }) => id !== optimistic.id));
      setDraft(draft);
      setThreadError(errorMessage(reason, "No se pudo continuar la conversación."));
    } finally {
      setIsSending(false);
      requestAnimationFrame(() => composerRef.current?.focus({ preventScroll: true }));
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void sendMessage();
  }

  async function renameConversation(id: string, title: string) {
    const payload = await fetch(conversationUrl(id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    }).then((response) => readJson<{ conversation: CompanionConversation }>(response));
    setConversations((current) => current.map((item) => item.id === id ? payload.conversation : item));
  }

  async function deleteConversation(id: string) {
    const response = await fetch(conversationUrl(id), { method: "DELETE" });
    if (!response.ok) await readJson(response);
    const remaining = conversations.filter((item) => item.id !== id);
    setConversations(remaining);
    selectConversation(remaining[0]?.id ?? null);
    setDraft("");
    setShowThread(false);
    requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
  }

  return (
    <main className={`${ui.screen} ${styles.screen}`}>
      <div className={ui.frame}>
        <header className={`${ui.header} pb-4`}>
          <div className={ui.heading}>
            <h1 className={ui.title}>Compañía</h1>
            <button type="button" className={primaryButton} onClick={startNewConversation} disabled={isLoading || isSending}>
              <span aria-hidden="true">+</span> Nueva conversación
            </button>
          </div>
        </header>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2.6fr)] xl:gap-5">
          <aside
            aria-labelledby="companion-history-title"
            className={`${ui.panel} ${showThread ? "hidden lg:grid" : "grid"}`}
          >
            <div className="grid gap-3 p-4 sm:p-5">
              <h2 id="companion-history-title" className={ui.panelTitle}>Conversaciones</h2>
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={`${ui.control} w-full px-3`}
                aria-label="Buscar conversaciones"
                placeholder="Buscar conversaciones…"
              />
              {isLoading ? <p role="status" className={mutedText}>Cargando conversaciones…</p> : null}
              {historyError ? <p role="alert" className={errorClass}>{historyError}</p> : null}
              {!isLoading && !historyError && visibleConversations.length === 0 ? (
                <p className={mutedText}>{query ? "Ninguna conversación coincide con la búsqueda." : "Tus conversaciones aparecerán acá."}</p>
              ) : null}
            </div>
            {visibleConversations.length > 0 ? (
              <ul className="max-h-[32rem] divide-y divide-(--workspace-border) overflow-y-auto border-t border-(--workspace-border)">
                {visibleConversations.map((conversation) => (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      aria-current={conversation.id === selectedId ? "true" : undefined}
                      onClick={() => openConversation(conversation.id)}
                      disabled={isSending}
                      className={`${ui.selection} grid min-h-11 w-full gap-0.5 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--accent) sm:px-5`}
                    >
                      <span className="wrap-anywhere text-sm font-semibold">{conversation.title}</span>
                      <time className="text-xs text-(--workspace-muted)" dateTime={conversation.updatedAt}>
                        {conversationDate(conversation.updatedAt)}
                      </time>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </aside>

          <div className={showThread ? "min-w-0" : "hidden min-w-0 lg:block"}>
            <button type="button" onClick={returnToHistory} disabled={isSending} className={`${ui.backLink} mb-2 inline-flex lg:hidden`}>
              <span aria-hidden="true">←</span> Volver a conversaciones
            </button>
            <section aria-labelledby="companion-thread-title" className={`${ui.panel} ${styles.thread} flex flex-col`}>
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-(--workspace-border) px-4 py-3 sm:px-5">
                <h2 ref={threadTitleRef} tabIndex={-1} id="companion-thread-title" className={`${ui.panelTitle} min-w-0 flex-1 basis-48 wrap-anywhere`}>
                  {isLoading ? "Conversación" : selectedConversation?.title ?? "Nueva conversación"}
                </h2>
                {selectedConversation ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={isSending} className={ui.button} onClick={() => setDialog("rename")}>Renombrar</button>
                    <button type="button" disabled={isSending} className={`${ui.button} ${ui.danger}`} onClick={() => setDialog("delete")}>Eliminar</button>
                  </div>
                ) : null}
              </header>

              <div ref={logRef} className={`${styles.transcript} flex-1 overflow-y-auto px-4 py-5 sm:px-5`}>
                {isLoading || isLoadingMessages ? (
                  <p role="status" className={`mx-auto max-w-2xl ${mutedText}`}>Cargando mensajes…</p>
                ) : messages.length === 0 && !threadError ? (
                  <div className="mx-auto grid max-w-2xl gap-4">
                    <p className={mutedText}>Podés contar cómo viene el día o elegir una de estas ideas para empezar.</p>
                    <div className="grid gap-2">
                      {prompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => {
                            setDraft(prompt);
                            composerRef.current?.focus();
                          }}
                          className={`${ui.button} ${styles.prompt} py-2`}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div role="log" aria-label="Mensajes" className="mx-auto max-w-2xl">
                  {messages.map((message) => (
                    <article key={message.id} className={styles.turn}>
                      <div className={styles.message} data-role={message.role}>
                        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-(--workspace-muted)">
                          <strong className="font-semibold text-(--workspace-ink)">{message.role === "user" ? "Vos" : "Compañía"}</strong>
                          <time dateTime={message.createdAt}>{timeFormat.format(new Date(message.createdAt))}</time>
                        </p>
                        <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                      </div>
                    </article>
                  ))}
                  {isSending ? (
                    <p className={`${styles.turn} ${mutedText}`}><span className={`${styles.message} inline-block`}>Preparando una respuesta…</span></p>
                  ) : null}
                </div>
              </div>

              <div className="border-t border-(--workspace-border) px-4 py-3 sm:px-5 sm:py-4">
                <form onSubmit={sendMessage} className="mx-auto grid max-w-2xl gap-2">
                  {threadError ? <p role="alert" className={errorClass}>{threadError}</p> : null}
                  <label className={ui.label}>
                    Mensaje para Compañía
                    <textarea
                      ref={composerRef}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      disabled={composerDisabled}
                      maxLength={MAX_COMPANION_MESSAGE_LENGTH}
                      rows={2}
                      className={`${ui.control} w-full resize-y px-3 py-2`}
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-4 text-xs text-(--workspace-muted)">
                      <span>{draft.length.toLocaleString("es-AR")} / {MAX_COMPANION_MESSAGE_LENGTH.toLocaleString("es-AR")}</span>
                      <span className="hidden lg:inline">Enter envía · Shift + Enter agrega una línea</span>
                    </div>
                    <button type="submit" disabled={composerDisabled || !draft.trim()} className={primaryButton}>Enviar mensaje</button>
                  </div>
                  <p className="text-xs leading-5 text-(--workspace-muted)">
                    Compañía usa IA y puede equivocarse. No reemplaza ayuda profesional ni servicios de emergencia.
                  </p>
                </form>
              </div>
            </section>
          </div>
        </div>

        {dialog && selectedConversation ? (
          <ConversationDialog
            mode={dialog}
            title={selectedConversation.title}
            onClose={() => setDialog(null)}
            onConfirm={(title) => dialog === "rename"
              ? renameConversation(selectedConversation.id, title)
              : deleteConversation(selectedConversation.id)}
          />
        ) : null}
      </div>
    </main>
  );
}

function ConversationDialog({
  mode,
  title,
  onConfirm,
  onClose,
}: {
  mode: "rename" | "delete";
  title: string;
  onConfirm: (title: string) => Promise<void>;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const focusRef = useRef<HTMLElement>(null);
  const [newTitle, setNewTitle] = useState(title);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const isRenaming = mode === "rename";

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    focusRef.current?.focus();
  }, []);

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isWorking || (isRenaming && !newTitle.trim())) return;
    setError("");
    setIsWorking(true);
    try {
      await onConfirm(newTitle.trim());
      close();
    } catch (reason) {
      setError(errorMessage(reason, "No se pudo completar la acción."));
      setIsWorking(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="companion-dialog-title"
      aria-describedby={isRenaming ? undefined : "companion-delete-description"}
      onCancel={(event) => {
        event.preventDefault();
        if (!isWorking) close();
      }}
      className={`${ui.dialog} m-auto w-[calc(100%-2rem)] max-w-md border p-5 backdrop:bg-black/65`}
    >
      <form onSubmit={submit} className="grid gap-4">
        <h2 id="companion-dialog-title" className={ui.panelTitle}>{isRenaming ? "Renombrar conversación" : "Eliminar conversación"}</h2>
        {isRenaming ? (
          <label className={ui.label}>
            Título
            <input
              ref={(element) => { focusRef.current = element; }}
              className={`${ui.control} px-3`}
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              maxLength={MAX_COMPANION_TITLE_LENGTH}
              disabled={isWorking}
              required
            />
          </label>
        ) : (
          <p id="companion-delete-description" className={`wrap-anywhere ${mutedText}`}>
            Se eliminará «{title}» junto con todos sus mensajes. Esta acción no se puede deshacer.
          </p>
        )}
        {error ? <p role="alert" className={errorClass}>{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            ref={isRenaming ? undefined : (element) => { focusRef.current = element; }}
            type="button"
            onClick={close}
            disabled={isWorking}
            className={ui.button}
          >
            {isRenaming ? "Cancelar" : "Conservar"}
          </button>
          <button type="submit" disabled={isWorking || (isRenaming && !newTitle.trim())} className={isRenaming ? primaryButton : `${ui.button} ${ui.danger}`}>
            {isRenaming ? "Guardar cambios" : "Sí, eliminar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
