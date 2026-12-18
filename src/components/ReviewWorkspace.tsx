import { useMemo, useRef, useState } from "react";
import { buildCommandBreakdown } from "../lib/commandExplainer";
import { evaluateCommand } from "../lib/quizUtils";
import {
  filterReviewItems,
  getReviewSuccessCount,
  REVIEW_MASTERY_TARGET,
  sortReviewItemsForDrill,
  type ReviewItem,
  type ReviewReason,
} from "../lib/reviewStore";
import { TOPIC_LABELS, type QuizTopic } from "../types/quiz";

type ReviewViewMode = "focus" | "list";

interface ReviewWorkspaceProps {
  items: ReviewItem[];
  onRecordAttempt: (id: string, correct: boolean) => { mastered: boolean; nextCount: number };
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onGoToPractice: () => void;
}

const REASON_ORDER: ReviewReason[] = ["wrong", "revealed", "skipped", "saved"];

const REASON_LABELS: Record<ReviewReason, string> = {
  revealed: "Cevaba bakıldı",
  skipped: "Geçildi",
  wrong: "Zorlanıldı",
  saved: "Kaydedildi",
};

function MasteryBadge({ count }: { count: number }) {
  return (
    <span
      title={`Pekiştirme: ${count}/${REVIEW_MASTERY_TARGET} ardışık doğru`}
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[0.65rem] ${
        count > 0 ? "bg-emerald-400/12 text-emerald-300" : "bg-white/[0.05] text-zinc-400"
      }`}
    >
      <span className="flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: REVIEW_MASTERY_TARGET }).map((_, idx) => (
          <span
            key={idx}
            className={`h-1.5 w-1.5 rounded-full ${
              idx < count ? "bg-emerald-400" : "bg-zinc-600"
            }`}
          />
        ))}
      </span>
      <span>
        {count}/{REVIEW_MASTERY_TARGET}
      </span>
    </span>
  );
}

function AnswerRevealCard({ item }: { item: ReviewItem }) {
  const breakdown = useMemo(
    () =>
      buildCommandBreakdown({
        answer: item.answer,
        hint_text: item.hint,
      }),
    [item.answer, item.hint],
  );

  return (
    <div className="space-y-2 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.05] px-3.5 py-2.5 text-xs">
      <code className="block font-mono text-sm text-emerald-200">{item.answer}</code>
      {breakdown.summary ? <p className="text-zinc-300">{breakdown.summary}</p> : null}
      {breakdown.parts.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {breakdown.parts.map((part) => (
            <span
              key={part.token}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-black/25 px-2 py-0.5 text-[0.68rem]"
            >
              <code className="font-mono font-medium text-sky-300">{part.token}</code>
              <span className="text-zinc-400">{part.meaning}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ReviewWorkspace({
  items,
  onRecordAttempt,
  onRemoveItem,
  onClearAll,
  onGoToPractice,
}: ReviewWorkspaceProps) {
  const [viewMode, setViewMode] = useState<ReviewViewMode>("focus");
  const [topicFilter, setTopicFilter] = useState<QuizTopic | "all">("all");
  const [reasonFilter, setReasonFilter] = useState<ReviewReason | "all">("all");
  const [focusCursor, setFocusCursor] = useState(0);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<
    Record<string, { ok: boolean; text: string; syntaxHint?: string }>
  >({});

  const focusInputRef = useRef<HTMLInputElement>(null);

  const topicCounts = useMemo(() => {
    const counts = new Map<QuizTopic, number>();
    for (const item of items) {
      counts.set(item.topic, (counts.get(item.topic) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const reasonCounts = useMemo(() => {
    const counts = new Map<ReviewReason, number>();
    for (const item of items) {
      counts.set(item.reason, (counts.get(item.reason) ?? 0) + 1);
    }
    return REASON_ORDER.filter((reason) => (counts.get(reason) ?? 0) > 0).map((reason) => ({
      reason,
      count: counts.get(reason) ?? 0,
    }));
  }, [items]);

  const activeTopicFilter =
    topicFilter !== "all" && items.some((i) => i.topic === topicFilter) ? topicFilter : "all";
  const activeReasonFilter =
    reasonFilter !== "all" && items.some((i) => i.reason === reasonFilter) ? reasonFilter : "all";

  const filteredItems = useMemo(
    () =>
      filterReviewItems(items, {
        topic: activeTopicFilter,
        reason: activeReasonFilter,
      }),
    [items, activeTopicFilter, activeReasonFilter],
  );

  const drillItems = useMemo(() => sortReviewItemsForDrill(filteredItems), [filteredItems]);
  const safeFocusIndex = drillItems.length > 0 ? focusCursor % drillItems.length : 0;
  const activeFocusItem = drillItems[safeFocusIndex] ?? null;

  const totalReinforcedOnce = useMemo(
    () => items.filter((item) => getReviewSuccessCount(item) > 0).length,
    [items],
  );

  const submitRecall = (item: ReviewItem) => {
    const draft = (drafts[item.id] ?? "").trim();
    if (!draft) return;

    const evaluation = evaluateCommand(draft, { answer: item.answer });
    const result = onRecordAttempt(item.id, evaluation.correct);

    if (evaluation.correct && result.mastered) {
      setStatusBanner(
        `✓ Pekiştirildi (${REVIEW_MASTERY_TARGET}/${REVIEW_MASTERY_TARGET}): "${item.answer}" listeden çıkarıldı.`,
      );
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setFeedback((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      window.requestAnimationFrame(() => focusInputRef.current?.focus());
      return;
    }

    if (evaluation.correct) {
      setStatusBanner(null);
      setDrafts((prev) => ({ ...prev, [item.id]: "" }));
      setFeedback((prev) => ({
        ...prev,
        [item.id]: {
          ok: true,
          text: `${evaluation.feedback} (${result.nextCount}/${REVIEW_MASTERY_TARGET} — bir kez daha doğru yazarsan pekişmiş sayılır.)`,
        },
      }));
      return;
    }

    setStatusBanner(null);
    setFeedback((prev) => ({
      ...prev,
      [item.id]: {
        ok: false,
        text: evaluation.feedback,
        syntaxHint: evaluation.syntaxHint,
      },
    }));
  };

  const advanceFocusCard = (step = 1) => {
    if (drillItems.length === 0) return;
    setStatusBanner(null);
    setFocusCursor((prev) => (prev + step + drillItems.length) % drillItems.length);
    window.requestAnimationFrame(() => focusInputRef.current?.focus());
  };

  if (items.length === 0) {
    return (
      <div className="sky-focal-card mx-auto flex max-w-xl flex-col items-center justify-center rounded-2xl p-10 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-sky-400">Liste Temiz</p>
        <h2 className="mt-2 text-lg font-semibold text-zinc-100">Tekrar edilecek komut yok</h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Pratik yaparken cevabına baktığın, geçtiğin veya yıldızladığın komutlar otomatik olarak burada birikir.
        </p>
        <button
          type="button"
          onClick={onGoToPractice}
          className="mt-4 rounded-xl bg-sky-400 px-4 py-2 font-mono text-xs font-semibold text-slate-950 hover:opacity-90"
        >
          Pratiğe Dön
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3.5">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e121b]/95 px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Tekrar Kuyruğu ({items.length})
            </h2>
            {totalReinforcedOnce > 0 ? (
              <span className="rounded bg-emerald-400/12 px-2 py-0.5 font-mono text-[0.65rem] text-emerald-300">
                {totalReinforcedOnce} kart 1/{REVIEW_MASTERY_TARGET} aşamasında
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            Bir komutu {REVIEW_MASTERY_TARGET} kez doğru hatırlayınca otomatik pekişir ve listeden düşer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-black/30 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("focus")}
              className={`rounded-md px-2.5 py-1 text-[0.7rem] transition-colors ${
                viewMode === "focus"
                  ? "bg-sky-400/20 font-medium text-sky-200"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Odak Turu
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`rounded-md px-2.5 py-1 text-[0.7rem] transition-colors ${
                viewMode === "list"
                  ? "bg-sky-400/20 font-medium text-sky-200"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Liste ({filteredItems.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onClearAll}
            className="rounded-lg border border-white/10 px-2.5 py-1 text-zinc-400 hover:border-rose-400/30 hover:text-rose-300"
          >
            Temizle
          </button>
        </div>
      </div>

      {/* Filters (Reason + Topic) */}
      <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#0e121b]/80 px-4 py-3 font-mono text-[0.7rem]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[0.64rem] uppercase tracking-wider text-zinc-500">Sebep:</span>
          <button
            type="button"
            onClick={() => {
              setReasonFilter("all");
              setFocusCursor(0);
            }}
            className={`rounded-md px-2 py-0.5 transition-colors ${
              activeReasonFilter === "all"
                ? "bg-white/10 text-zinc-100"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
            }`}
          >
            Tümü ({items.length})
          </button>
          {reasonCounts.map(({ reason, count }) => (
            <button
              key={reason}
              type="button"
              onClick={() => {
                setReasonFilter(reason);
                setFocusCursor(0);
              }}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                activeReasonFilter === reason
                  ? "bg-amber-400/18 text-amber-200"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              {REASON_LABELS[reason]} ({count})
            </button>
          ))}
        </div>

        {topicCounts.length > 1 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[0.64rem] uppercase tracking-wider text-zinc-500">Konu:</span>
            <button
              type="button"
              onClick={() => {
                setTopicFilter("all");
                setFocusCursor(0);
              }}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                activeTopicFilter === "all"
                  ? "bg-white/10 text-zinc-100"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              Tüm Konular
            </button>
            {topicCounts.map(([topic, count]) => (
              <button
                key={topic}
                type="button"
                onClick={() => {
                  setTopicFilter(topic);
                  setFocusCursor(0);
                }}
                className={`rounded-md px-2 py-0.5 transition-colors ${
                  activeTopicFilter === topic
                    ? "bg-sky-400/18 text-sky-200"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                {TOPIC_LABELS[topic]} ({count})
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {statusBanner ? (
        <div className="flex items-center justify-between rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-2.5 font-mono text-xs text-emerald-200">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-emerald-300/70 hover:text-emerald-100"
            aria-label="Bildirimi kapat"
          >
            ×
          </button>
        </div>
      ) : null}

      {/* Empty Filter Result */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0e121b]/95 p-8 text-center">
          <p className="text-sm text-zinc-300">Seçili filtrelere uyan tekrar kartı yok.</p>
          <button
            type="button"
            onClick={() => {
              setTopicFilter("all");
              setReasonFilter("all");
              setFocusCursor(0);
            }}
            className="mt-3 rounded-lg border border-sky-400/35 bg-sky-400/12 px-3 py-1.5 font-mono text-xs text-sky-200 hover:bg-sky-400/20"
          >
            Filtreleri Sıfırla
          </button>
        </div>
      ) : viewMode === "focus" && activeFocusItem ? (
        /* FOCUS DRILL MODE */
        <section className="sky-focal-card overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3 font-mono text-[0.68rem]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-sky-400/12 px-2 py-0.5 text-sky-300">
                {TOPIC_LABELS[activeFocusItem.topic]}
              </span>
              <span className="rounded bg-white/[0.05] px-2 py-0.5 text-zinc-400">
                {activeFocusItem.level}
              </span>
              <span className="rounded bg-amber-400/10 px-2 py-0.5 text-amber-300">
                {REASON_LABELS[activeFocusItem.reason]}
              </span>
              <MasteryBadge count={getReviewSuccessCount(activeFocusItem)} />
            </div>

            <span className="tabular-nums text-zinc-400">
              Kart <strong className="text-zinc-100">{safeFocusIndex + 1}</strong>/{drillItems.length}
            </span>
          </div>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            <h3 className="text-lg font-medium leading-snug text-zinc-50">
              {activeFocusItem.scenario}
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitRecall(activeFocusItem);
              }}
              className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#0a0d15] px-3.5 py-2.5"
            >
              <span className="font-mono text-base font-bold text-sky-400 select-none">$</span>
              <input
                ref={focusInputRef}
                type="text"
                value={drafts[activeFocusItem.id] ?? ""}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [activeFocusItem.id]: e.target.value }))
                }
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                placeholder="Hatırladığın komutu yaz ve Enter'a bas..."
                className="flex-1 bg-transparent font-mono text-sm text-sky-50 caret-sky-400 outline-none placeholder:text-zinc-600"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-sky-400 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950 hover:opacity-90"
              >
                Dene ↵
              </button>
            </form>

            {feedback[activeFocusItem.id] ? (
              <div
                className={`space-y-1 rounded-lg border px-3.5 py-2.5 font-mono text-xs ${
                  feedback[activeFocusItem.id].ok
                    ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                    : "border-rose-400/25 bg-rose-400/10 text-rose-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{feedback[activeFocusItem.id].text}</span>
                  {feedback[activeFocusItem.id].ok ? (
                    <div className="flex items-center gap-2">
                      {drillItems.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => advanceFocusCard(1)}
                          className="rounded bg-sky-400 px-2.5 py-1 font-semibold text-slate-950 hover:opacity-90"
                        >
                          Sıradaki Kart →
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onRemoveItem(activeFocusItem.id)}
                        className="text-emerald-300 underline"
                      >
                        Şimdi çıkar
                      </button>
                    </div>
                  ) : null}
                </div>
                {feedback[activeFocusItem.id].syntaxHint ? (
                  <p className="text-amber-300">↳ {feedback[activeFocusItem.id].syntaxHint}</p>
                ) : null}
              </div>
            ) : null}

            {revealedIds[activeFocusItem.id] ? <AnswerRevealCard item={activeFocusItem} /> : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0b0e16] px-5 py-2.5 font-mono text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setRevealedIds((prev) => ({
                    ...prev,
                    [activeFocusItem.id]: !prev[activeFocusItem.id],
                  }))
                }
                className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-300 hover:border-sky-400/35"
              >
                {revealedIds[activeFocusItem.id] ? "Cevabı Gizle" : "Cevabı Gör"}
              </button>
              <button
                type="button"
                onClick={() => onRemoveItem(activeFocusItem.id)}
                className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-400 hover:border-emerald-400/35 hover:text-emerald-200"
              >
                Öğrendim ✓
              </button>
            </div>

            {drillItems.length > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => advanceFocusCard(-1)}
                  className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                >
                  ← Önceki
                </button>
                <button
                  type="button"
                  onClick={() => advanceFocusCard(1)}
                  className="rounded-md border border-sky-400/30 bg-sky-400/12 px-2.5 py-1 text-sky-200 hover:bg-sky-400/20"
                >
                  Sıradaki Kart →
                </button>
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        /* SCANNABLE LIST MODE */
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const isShown = Boolean(revealedIds[item.id]);
            const draft = drafts[item.id] ?? "";
            const fb = feedback[item.id];

            return (
              <div
                key={item.id}
                className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e121b]/95 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.65rem]">
                      <span className="rounded bg-sky-400/12 px-2 py-0.5 text-sky-300">
                        {TOPIC_LABELS[item.topic]}
                      </span>
                      <span className="rounded bg-white/[0.05] px-2 py-0.5 text-zinc-400">
                        {item.level}
                      </span>
                      <span className="rounded bg-amber-400/10 px-2 py-0.5 text-amber-300">
                        {REASON_LABELS[item.reason]}
                      </span>
                      <MasteryBadge count={getReviewSuccessCount(item)} />
                    </div>
                    <p className="text-sm font-medium text-zinc-100">{item.scenario}</p>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-300 hover:border-sky-400/35"
                    >
                      {isShown ? "Gizle" : "Cevap"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="rounded-md border border-white/10 px-2.5 py-1 text-zinc-400 hover:border-sky-400/35 hover:text-emerald-200"
                    >
                      Öğrendim ✓
                    </button>
                  </div>
                </div>

                {isShown ? <AnswerRevealCard item={item} /> : null}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitRecall(item);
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
                    placeholder="Hatırladığın komutu yazıp test et..."
                    className="flex-1 rounded-lg border border-white/[0.08] bg-[#0a0d15] px-3 py-1.5 font-mono text-xs text-zinc-100 caret-sky-400 outline-none focus:border-sky-400/45"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-zinc-200 hover:border-sky-400/35"
                  >
                    Dene
                  </button>
                </form>

                {fb ? (
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={fb.ok ? "text-emerald-300" : "text-amber-300"}>{fb.text}</span>
                      {fb.ok ? (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="shrink-0 text-emerald-300 underline"
                        >
                          Listeden çıkar
                        </button>
                      ) : null}
                    </div>
                    {fb.syntaxHint ? <p className="text-amber-300/90">↳ {fb.syntaxHint}</p> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
