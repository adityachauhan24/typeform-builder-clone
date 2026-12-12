"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Form } from "@/lib/types";
import { Icon } from "./icon";

type AiMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  details?: string;
  formId?: string;
  questionCount?: number;
  offline?: boolean;
  undone?: boolean;
};

export function TypeformAiPanel({
  notify,
}: {
  notify: (message: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState<AiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "What would you like help with, Aditya? I can help you build a feedback form or set up an automation.",
    },
  ]);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const openPanel = (event: Event) => {
      const initialPrompt =
        (event as CustomEvent<{ prompt?: string }>).detail?.prompt ?? "";
      setPrompt(initialPrompt);
      setOpen(true);
    };
    window.addEventListener("typeform:open-ai", openPanel);
    return () => window.removeEventListener("typeform:open-ai", openPanel);
  }, []);

  useEffect(() => {
    chatRef.current?.scrollTo({
      top: chatRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy, open]);

  async function createFormFromPrompt() {
    if (busy) return;
    if (prompt.trim().length < 8) {
      notify("Tell Typeform AI a little more about what you need.");
      return;
    }
    const idea = prompt.trim();
    setMessages((items) => [
      ...items,
      { id: crypto.randomUUID(), role: "user", text: idea },
    ]);
    setPrompt("");
    setBusy(true);
    let created: Form | undefined;
    try {
      const requestedCount = idea.match(/\b(\d{1,2})\s*questions?\b/i)?.[1];
      const questionCount = requestedCount
        ? Math.max(2, Math.min(12, Number(requestedCount)))
        : 5;
      const generated = await api.generateForm(idea, questionCount);
      created = await api.createForm(generated.name || "New form");
      const questions = generated.questions.map((question, position) => ({
        id: crypto.randomUUID(),
        position,
        ...question,
      }));
      const saved = await api.saveQuestions(created.id, questions);
      window.dispatchEvent(
        new CustomEvent("typeform:form-created", { detail: { form: saved } }),
      );
      setMessages((items) => [
        ...items,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: `Your ${saved.name.toLowerCase()} form is ready as a draft.`,
          details: `Added ${saved.questions.length} questions based on your idea. You can review and edit each question before sharing.`,
          formId: saved.id,
          questionCount: saved.questions.length,
          offline: generated.source === "offline",
        },
      ]);
    } catch (error) {
      if (created) await api.deleteForm(created.id).catch(() => undefined);
      setMessages((items) => [
        ...items,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text:
            error instanceof Error
              ? error.message
              : "I couldn’t finish that draft. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function undoDraft(messageId: string, formId: string) {
    try {
      await api.deleteForm(formId);
      window.dispatchEvent(
        new CustomEvent("typeform:form-deleted", { detail: { formId } }),
      );
      setMessages((items) =>
        items.map((item) =>
          item.id === messageId ? { ...item, undone: true } : item,
        ),
      );
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Could not remove this draft.",
      );
    }
  }

  if (!open) return null;

  return (
    <aside
      className={`typeform-ai-panel${expanded ? " is-expanded" : ""}`}
      aria-label="Typeform AI"
    >
      <header className="typeform-ai-header">
        <div className="typeform-ai-title">
          <Icon name="sparkle" size={21} />
          <strong>Typeform AI</strong>
        </div>
        <div className="typeform-ai-tools">
          <button
            aria-label="More options"
            onClick={() => setMenuOpen((value) => !value)}
          >
            <Icon name="more" size={19} />
          </button>
          <button
            aria-label={expanded ? "Shrink Typeform AI" : "Expand Typeform AI"}
            onClick={() => setExpanded((value) => !value)}
          >
            <Icon name="external" size={18} />
          </button>
          <button aria-label="Close Typeform AI" onClick={() => setOpen(false)}>
            <Icon name="close" size={18} />
          </button>
          {menuOpen && (
            <div className="typeform-ai-menu">
              <button
                onClick={() => {
                  setMessages([
                    {
                      id: "welcome",
                      role: "assistant",
                      text: "What would you like help with, Aditya? I can help you build a feedback form or set up an automation.",
                    },
                  ]);
                  setMenuOpen(false);
                }}
              >
                New chat
              </button>
              <button onClick={() => setMenuOpen(false)}>Close menu</button>
            </div>
          )}
        </div>
      </header>
      <div className="typeform-ai-messages" ref={chatRef}>
        {messages.map((message) =>
          message.role === "user" ? (
            <div className="typeform-ai-user-message" key={message.id}>
              {message.text}
            </div>
          ) : (
            <div className="typeform-ai-assistant-message" key={message.id}>
              <div className="typeform-ai-bubble">{message.text}</div>
              {message.formId && (
                <div className="typeform-ai-result">
                  {message.undone ? (
                    <p>This draft was removed.</p>
                  ) : (
                    <>
                      <div className="typeform-ai-result-check">
                        <Icon name="check" size={18} />
                        <span>{message.details}</span>
                      </div>
                      {message.offline && (
                        <p className="typeform-ai-offline">
                          Gemini couldn’t connect, so this editable draft was
                          made locally.
                        </p>
                      )}
                      <div className="typeform-ai-result-actions">
                        <button
                          onClick={() => {
                            setOpen(false);
                            router.push(`/forms/${message.formId}`);
                          }}
                        >
                          View details
                        </button>
                        <button
                          onClick={() =>
                            void undoDraft(message.id, message.formId!)
                          }
                        >
                          Undo
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ),
        )}
        {busy && (
          <div className="typeform-ai-thinking">
            <span />
            <span />
            <span /> Thinking…
          </div>
        )}
      </div>
      <form
        className="typeform-ai-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void createFormFromPrompt();
        }}
      >
        <textarea
          aria-label="Ask Typeform AI"
          placeholder="Ask Typeform AI"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void createFormFromPrompt();
            }
          }}
          maxLength={1800}
        />
        <div className="typeform-ai-composer-tools">
          <button
            type="button"
            aria-label="Voice input"
            onClick={() => notify("Voice input is coming soon.")}
          >
            <Icon name="mic" size={19} />
          </button>
          <button
            type="button"
            aria-label="Add attachment"
            onClick={() => notify("Attachments are coming soon.")}
          >
            <Icon name="plus" size={19} />
          </button>
          <button
            type="button"
            aria-label="More composer options"
            onClick={() => notify("More AI tools are coming soon.")}
          >
            <Icon name="more" size={19} />
          </button>
          <button
            className="typeform-ai-send"
            aria-label="Send message"
            disabled={busy || prompt.trim().length < 8}
          >
            <Icon name="send" size={18} />
          </button>
        </div>
      </form>
    </aside>
  );
}
