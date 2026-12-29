import "./style.css";
import { Maximize2, Minimize2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { cn } from "./cn";
import { useUI } from "./store";

function Header() {
  const { title, teacher, total } = useUI((s) => s.reader),
    [n, setN] = useState("1"),
    typing = useRef(false),
    now = useUI((s) => s.reader.now);
  useEffect(() => {
    if (!typing.current) setN(String(now));
  }, [now]);
  return (
    <header className="flex h-14 items-center gap-3 border-b border-line bg-white px-4">
      <div className="min-w-0 flex-1 leading-tight">
        <h1 id="title" className="truncate font-semibold tracking-tight">
          {title}
        </h1>
        <p id="teacher" className="truncate text-[13px] text-soft">
          {teacher}
        </p>
      </div>
      {total > 0 && (
        <form
          className="flex items-center gap-1.5 text-sm text-soft tabular-nums"
          onSubmit={(e) => {
            e.preventDefault();
            goToPage(+n || 1);
            (document.activeElement as HTMLElement).blur();
          }}
        >
          <input
            id="jump"
            type="text"
            inputMode="numeric"
            aria-label="Bet"
            value={n}
            onFocus={(e) => {
              typing.current = true;
              e.target.select();
            }}
            onBlur={() => {
              typing.current = false;
              goToPage(+n || 1);
            }}
            onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
            className="h-10 w-14 rounded-xl border border-line text-center text-base text-ink outline-none focus:border-blue"
          />
          / <span id="total">{total}</span>
        </form>
      )}
    </header>
  );
}
// The solution of one problem: a window that is dragged on wide screens, a sheet on phones.
function Solution({ note }: { note: { id: string; label: string } }) {
  const [big, setBig] = useState(false),
    [at, setAt] = useState<[number, number] | null>(null),
    box = useRef<HTMLElement>(null),
    body = useRef<HTMLDivElement>(null),
    grab = useRef<[number, number] | null>(null);
  useEffect(() => fillSolution(body.current!, note), [note]);
  const button = "grid size-10 place-items-center rounded-xl hover:bg-white/20";
  return (
    <section
      ref={box}
      id="solution"
      aria-label={"Yechim: " + note.label}
      style={at && !big && innerWidth > 720 ? { left: at[0], top: at[1], right: "auto" } : undefined}
      className={cn(
        "fixed z-20 flex flex-col overflow-hidden bg-white shadow-window",
        big
          ? "inset-0"
          : "top-20 right-5 h-[min(70dvh,680px)] w-[min(620px,46vw)] resize rounded-2xl max-[720px]:inset-x-0 max-[720px]:top-auto max-[720px]:bottom-0 max-[720px]:h-[72dvh] max-[720px]:w-full max-[720px]:resize-none max-[720px]:rounded-b-none max-[720px]:rounded-t-3xl",
      )}
    >
      <div
        id="bar"
        className="flex h-12 shrink-0 cursor-move touch-none items-center bg-blue pr-1 pl-4 text-white select-none"
        onPointerDown={(e) => {
          if (big || (e.target as HTMLElement).closest("button")) return;
          const r = box.current!.getBoundingClientRect();
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = [e.clientX - r.left, e.clientY - r.top];
        }}
        onPointerMove={(e) => {
          if (!grab.current) return;
          setAt([
            Math.max(0, Math.min(innerWidth - 120, e.clientX - grab.current[0])),
            Math.max(0, Math.min(innerHeight - 60, e.clientY - grab.current[1])),
          ]);
        }}
        onLostPointerCapture={() => (grab.current = null)}
      >
        <b id="solutionTitle" className="flex-1 truncate font-semibold">
          Yechim {note.label}
        </b>
        <button
          id="big"
          className={button}
          aria-label={big ? "Kichraytirish" : "Katta qilish"}
          onClick={() => setBig(!big)}
        >
          {big ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
        <button
          id="shut"
          className={button}
          aria-label="Yopish"
          onClick={() => ui.set({ solution: null })}
        >
          <X size={20} />
        </button>
      </div>
      <div ref={body} id="answer" className="flex-1 overflow-auto overscroll-contain" />
    </section>
  );
}
function App() {
  const note = useUI((s) => s.reader.note),
    solution = useUI((s) => s.solution);
  return (
    <>
      {createPortal(<Header />, document.getElementById("top")!)}
      {note && (
        <p id="note" role="status" className="px-6 py-16 text-center text-soft">
          {note}
        </p>
      )}
      {solution && <Solution key="solution" note={solution} />}
    </>
  );
}
createRoot(document.getElementById("ui")!).render(<App />);
