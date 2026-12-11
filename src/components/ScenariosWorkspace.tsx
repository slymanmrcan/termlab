import { useEffect, useRef, useState } from "react";
import { scenarios } from "../content";
import { SANDBOX_WELCOME_LINES, simulateTerminalCommand } from "../lib/terminalSimulator";

interface ScenariosWorkspaceProps {
  completedScenarioIds: string[];
  onToggleScenarioComplete: (scenarioId: string) => void;
}

export function ScenariosWorkspace({
  completedScenarioIds,
  onToggleScenarioComplete,
}: ScenariosWorkspaceProps) {
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id ?? "");
  const [revealedSteps, setRevealedSteps] = useState(1);
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalLines, setTerminalLines] = useState<string[]>([...SANDBOX_WELCOME_LINES]);
  const outputRef = useRef<HTMLDivElement>(null);

  const activeScenario = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];

  useEffect(() => {
    outputRef.current?.scrollTo({
      top: outputRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [terminalLines]);

  const runSandboxCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;

    const response = simulateTerminalCommand(trimmed);
    if (response.clear) {
      setTerminalLines([...SANDBOX_WELCOME_LINES]);
      return;
    }

    setTerminalLines((prev) => [...prev, `ops@prod:~$ ${trimmed}`, ...response.lines]);
  };

  const selectScenario = (id: string) => {
    setSelectedId(id);
    setRevealedSteps(1);
  };

  if (!activeScenario) return null;

  const isCompleted = completedScenarioIds.includes(activeScenario.id);

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-[260px_1fr]">
      {/* Scenario list */}
      <div className="space-y-2 rounded-2xl border border-white/[0.06] bg-[#0c1115]/90 p-3">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono text-[0.68rem] uppercase tracking-wider text-zinc-500">
            Olaylar ({scenarios.length})
          </span>
          <span className="font-mono text-[0.65rem] text-emerald-400">
            {completedScenarioIds.length}/{scenarios.length}
          </span>
        </div>

        <div className="max-h-[38rem] space-y-1 overflow-y-auto pr-1">
          {scenarios.map((sc) => {
            const active = sc.id === activeScenario.id;
            const done = completedScenarioIds.includes(sc.id);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => selectScenario(sc.id)}
                className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? "border-emerald-400/30 bg-emerald-400/10 text-zinc-100"
                    : "border-transparent bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium leading-snug">{sc.title}</span>
                  {done ? <span className="font-mono text-[0.65rem] text-emerald-400">✓</span> : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scenario detail + live sandbox terminal */}
      <div className="flex flex-col gap-4">
        <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#0c1115]/90 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[0.65rem] uppercase tracking-wider text-amber-400">
                Incident Drill
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-zinc-100">{activeScenario.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">{activeScenario.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onToggleScenarioComplete(activeScenario.id)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                isCompleted
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                  : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-emerald-400/30"
              }`}
            >
              {isCompleted ? "✓ Cozuldu" : "Cozdum"}
            </button>
          </div>

          {/* Triage command flow */}
          <div className="space-y-2 border-t border-white/[0.06] pt-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[0.68rem] uppercase tracking-wider text-zinc-500">
                Onerilen Komut Akisi ({Math.min(revealedSteps, activeScenario.commandFlow.length)}/
                {activeScenario.commandFlow.length})
              </span>
              <div className="flex gap-1.5 font-mono text-[0.68rem]">
                {revealedSteps < activeScenario.commandFlow.length ? (
                  <button
                    type="button"
                    onClick={() => setRevealedSteps((n) => n + 1)}
                    className="rounded border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-amber-200 hover:bg-amber-400/20"
                  >
                    + Sonraki adimi goster
                  </button>
                ) : null}
                {revealedSteps < activeScenario.commandFlow.length ? (
                  <button
                    type="button"
                    onClick={() => setRevealedSteps(activeScenario.commandFlow.length)}
                    className="rounded border border-white/10 px-2 py-0.5 text-zinc-400 hover:text-zinc-200"
                  >
                    Tumunu goster
                  </button>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              {activeScenario.commandFlow.slice(0, revealedSteps).map((cmd, idx) => (
                <div
                  key={`${activeScenario.id}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-slate-950/60 px-3 py-2 font-mono text-xs"
                >
                  <div className="flex items-center gap-2 overflow-x-auto">
                    <span className="text-zinc-600">{idx + 1}.</span>
                    <code className="text-emerald-300">{cmd}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => runSandboxCommand(cmd)}
                    className="shrink-0 rounded border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[0.65rem] text-emerald-200 hover:bg-emerald-400/20"
                  >
                    Calistir ↵
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Sandbox Terminal */}
        <section className="flex min-h-[18rem] flex-col overflow-hidden rounded-2xl border border-emerald-400/15 bg-[#0b1014]/95">
          <div className="flex items-center justify-between border-b border-white/[0.06] bg-slate-950/50 px-4 py-2 font-mono text-[0.7rem]">
            <span className="text-zinc-300">Canli Sandbox Terminal (ops@prod)</span>
            <button
              type="button"
              onClick={() => setTerminalLines([...SANDBOX_WELCOME_LINES])}
              className="text-zinc-500 hover:text-zinc-300"
            >
              clear
            </button>
          </div>

          <div
            ref={outputRef}
            className="max-h-72 flex-1 space-y-1 overflow-y-auto px-4 py-3 font-mono text-xs"
          >
            {terminalLines.map((line, i) => (
              <p
                key={i}
                className={
                  line.startsWith("ops@prod:~$")
                    ? "pt-1 text-emerald-300"
                    : line.startsWith("[termlab]")
                      ? "text-zinc-500"
                      : "text-zinc-300"
                }
              >
                {line}
              </p>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSandboxCommand(terminalInput);
              setTerminalInput("");
            }}
            className="border-t border-white/[0.06] bg-slate-950/40 px-4 py-2.5"
          >
            <label className="flex items-center gap-2 font-mono text-xs">
              <span className="text-emerald-400">ops@prod:~$</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                spellCheck={false}
                placeholder="Komut dene (ss -tlnp, df -h, journalctl -u nginx, help...)"
                className="flex-1 bg-transparent text-zinc-100 outline-none placeholder:text-zinc-600"
              />
            </label>
          </form>
        </section>
      </div>
    </div>
  );
}
