import { useState } from "react";
import { evaluateCommand } from "../lib/quizUtils";
import type { ReviewItem } from "../lib/reviewStore";
import { TOPIC_LABELS } from "../types/quiz";

interface ReviewWorkspaceProps {
  items: ReviewItem[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onGoToPractice: () => void;
}

const REASON_LABELS: Record<ReviewItem["reason"], string> = {
  revealed: "Cevaba bakildi",
  skipped: "Gecildi",
  wrong: "Zorlanildi",
  saved: "Kaydedildi",
};

export function ReviewWorkspace({
  items,
  onRemoveItem,
  onClearAll,
  onGoToPractice,
}: ReviewWorkspaceProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-[#0c1115]/90 p-10 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">Liste Temiz</p>
        <h2 className="mt-2 text-lg font-semibold text-zinc-100">Tekrar edilecek komut yok</h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Pratik yaparken cevabina baktigin, gectigin veya yildizladigin komutlar otomatik olarak burada birikir.
        </p>
        <button
          type="button"
          onClick={onGoToPractice}
          className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 font-mono text-xs text-emerald-200 hover:bg-emerald-400/20"
        >
          Pratige Don
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
      <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0c1115]/90 px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Tekrar Listem ({items.length})
          </h2>
          <p className="text-xs text-zinc-500">
            Komutu hatirlayip dogru yazarsan tek tikla listeden dusurebilirsin.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-zinc-400 hover:border-rose-400/30 hover:text-rose-300"
        >
          Listeyi Temizle
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => {
          const isShown = Boolean(revealedIds[item.id]);
          const draft = drafts[item.id] ?? "";
          const fb = feedback[item.id];

          return (
            <div
              key={item.id}
              className="space-y-3 rounded-xl border border-white/[0.06] bg-[#0c1115]/90 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.65rem]">
                    <span className="rounded bg-emerald-400/10 px-2 py-0.5 text-emerald-300">
                      {TOPIC_LABELS[item.topic]}
                    </span>
                    <span className="rounded bg-white/[0.05] px-2 py-0.5 text-zinc-400">
                      {item.level}
                    </span>
                    <span className="rounded bg-amber-400/10 px-2 py-0.5 text-amber-300">
                      {REASON_LABELS[item.reason]}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-100">{item.scenario}</p>
                </div>

                <div className="flex items-center gap-1.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-300 hover:border-emerald-400/30"
                  >
                    {isShown ? "Gizle" : "Cevap"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-400 hover:border-emerald-400/30 hover:text-emerald-200"
                  >
                    Ogrendim ✓
                  </button>
                </div>
              </div>

              {isShown ? (
                <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.05] px-3 py-2 font-mono text-xs text-emerald-200">
                  <code>{item.answer}</code>
                  {item.hint ? <p className="mt-1 text-zinc-400">{item.hint}</p> : null}
                </div>
              ) : null}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const ev = evaluateCommand(draft, { answer: item.answer });
                  setFeedback((prev) => ({
                    ...prev,
                    [item.id]: { ok: ev.correct, text: ev.feedback },
                  }));
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  spellCheck={false}
                  placeholder="Hatirladigin komutu yazip test et..."
                  className="flex-1 rounded-lg border border-white/[0.08] bg-slate-950/60 px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-400/40"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-zinc-200 hover:border-emerald-400/30"
                >
                  Dene
                </button>
              </form>

              {fb ? (
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className={fb.ok ? "text-emerald-300" : "text-amber-300"}>{fb.text}</span>
                  {fb.ok ? (
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-emerald-300 underline"
                    >
                      Listeden cikar
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
