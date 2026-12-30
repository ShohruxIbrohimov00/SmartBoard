import { CircleDot, Hand, ChevronsDownUp, House, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useUI, Button, Slide } from "./kit";
import { MathKeyboard } from "./keyboard";

export function GraphPanel() {
  const graph = useUI((s) => s.graph),
    pan = useUI((s) => s.graphPan);
  const [active, setActive] = useState<number | null>(null);
  const rows = graph ? (graph.f.length ? graph.f : [""]) : [];
  // A new graph is waiting for its first formula: the keys are there at once.
  const fresh = !!graph && rows.length === 1 && !rows[0];
  useEffect(() => {
    if (!graph) setActive(null);
    else if (fresh) setActive(0);
  }, [!!graph, fresh]);
  if (!graph) return null;
  const read = rows.map((f) => formula(f));
  const params = [...new Set(read.flatMap((c, i) => (rows[i].trim() && !c.error ? c.params! : [])))];
  const write = (i: number, value: string) => setGraph({ f: rows.map((f, k) => (k === i ? value : f)) });
  const typing = active !== null && active < rows.length;
  const tool = "size-8 shrink-0";
  const op = graph.op || [],
    cycle = (i: number) => {
      const all = ["=", ">", "<", "≥", "≤"];
      setGraph({ op: rows.map((_, k) => (k === i ? all[(all.indexOf(op[k] || "=") + 1) % all.length] : op[k] || "=")) }, true);
    };
  const slider = (label: string, value: number, min: number, max: number, step: number, change: (v: number) => void) => (
    <div className="flex items-center gap-2 px-1">
      <span className="w-20 shrink-0 tabular-nums">
        {label} = {value}
      </span>
      <div className="flex-1">
        <Slide label={label} min={min} max={max} step={step} value={value} onChange={(v) => change(Math.round(v * 10) / 10)} onDone={commitGraph} />
      </div>
    </div>
  );
  return (
    <section
      id="graphPanel"
      aria-label="Grafik"
      // Beside the board on a wide screen, under it on a tall one.
      className="absolute top-2 left-2 z-10 flex max-h-[calc(100%-16px)] w-[312px] max-w-[calc(100%-16px)] flex-col gap-2 overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-window portrait:top-auto portrait:bottom-2 portrait:left-1/2 portrait:max-h-[62%] portrait:w-[min(520px,calc(100%-16px))] portrait:-translate-x-1/2"
    >
      <div className="flex items-center justify-between">
        <Button size="icon" className={tool} aria-label="Uzoqlashtirish" title="Uzoqlashtirish" onClick={() => zoomGraph(1.25)}>
          <Minus size={17} />
        </Button>
        <Button size="icon" className={tool} aria-label="Yaqinlashtirish" title="Yaqinlashtirish" onClick={() => zoomGraph(0.8)}>
          <Plus size={17} />
        </Button>
        <Button size="icon" className={tool} aria-label="Markazga qaytish" title="Markazga qaytish" onClick={homeGraph}>
          <House size={17} />
        </Button>
        <Button id="graphPan" size="icon" className={tool} on={pan} aria-label="Ichini surish" title="Ichini surish" onClick={() => ui.set({ graphPan: !pan })}>
          <Hand size={17} />
        </Button>
        <Button id="graphPoints" size="icon" className={tool} on={graph.pts} aria-label="Nuqtalar" title="Ildiz va nuqtalar" onClick={() => setGraph({ pts: !graph.pts }, true)}>
          <CircleDot size={17} />
        </Button>
        <Button id="graphFold" size="icon" className={tool} aria-label="Yig‘ish" title="Yig‘ib qo‘yish" onClick={foldGraph}>
          <ChevronsDownUp size={17} />
        </Button>
        <Button id="graphRemove" size="icon" className={tool + " text-soft"} aria-label="Grafikni o‘chirish" title="Grafikni o‘chirish" onClick={removeGraph}>
          <Trash2 size={17} />
        </Button>
        <Button id="graphClose" size="icon" className={tool} aria-label="Oynani yopish" title="Yopish" onClick={deselectGraph}>
          <X size={18} />
        </Button>
      </div>
      {rows.map((f, i) => (
        <div key={i}>
          <div className="flex items-center gap-1.5">
            <i className="size-3 shrink-0 rounded-full" style={{ background: GRAPH_COLORS[i] }} />
            <button type="button" data-sign={i} className="shrink-0 rounded-md px-1 text-soft hover:bg-black/5" title="Tengsizlik: bosib almashtiring" onClick={() => cycle(i)}>
              y {op[i] || "="}
            </button>
            <input
              data-formula={i}
              value={f}
              maxLength={100}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={i + 1 + "-funksiya"}
              placeholder="x^2 - 4x + 3"
              // The system keyboard would hide half the board: ours is used instead.
              inputMode="none"
              onFocus={() => setActive(i)}
              onBlur={commitGraph}
              className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2 text-base outline-none focus:border-blue"
              onChange={(e) => write(i, e.target.value)}
            />
            {rows.length > 1 && (
              <button type="button" aria-label="Funksiyani o‘chirish" className="text-soft" onClick={() => setGraph({ f: rows.filter((_, k) => k !== i), op: op.filter((_, k) => k !== i) }, true)}>
                <X size={16} />
              </button>
            )}
            {i === rows.length - 1 && rows.length < GRAPH_COLORS.length && (
              <Button id="graphAdd" size="icon" className={tool} aria-label="Funksiya qo‘shish" title="Funksiya qo‘shish" onClick={() => { setGraph({ f: [...rows, ""] }, true); setActive(rows.length); }}>
                <Plus size={17} />
              </Button>
            )}
          </div>
          {f.trim() && read[i].error && <p className="mt-0.5 pl-10 text-xs text-margin">{read[i].error}</p>}
        </div>
      ))}
      {params.map((name) => (
        <div key={name} data-param={name} className="flex items-center gap-2 px-1">
          <span className="w-16 shrink-0 tabular-nums">
            {name} = {graph.p[name] ?? 1}
          </span>
          <div className="flex-1">
            <Slide
              label={name}
              min={-10}
              max={10}
              step={0.1}
              value={graph.p[name] ?? 1}
              onChange={(v) => setGraph({ p: { ...graph.p, [name]: Math.round(v * 10) / 10 } })}
              onDone={commitGraph}
            />
          </div>
        </div>
      ))}
      <div className="flex gap-1.5">
        <Button id="graphArea" className="h-9 flex-1" on={!!graph.area} title="Egri chiziq ostidagi yoki ikki chiziq orasidagi yuza" onClick={() => setGraph({ area: graph.area ? null : areaLimits(graph) }, true)}>
          ∫ Yuza
        </Button>
        <Button id="graphTable" className="h-9 flex-1" on={!!graph.table} title="Qiymatlar jadvali" onClick={() => setGraph({ table: graph.table ? null : [-3, 1] }, true)}>
          ▦ Jadval
        </Button>
      </div>
      {graph.area && (
        <>
          {slider("a", graph.area[0], -10, 10, 0.1, (v) => setGraph({ area: [v, graph.area![1]] }))}
          {slider("b", graph.area[1], -10, 10, 0.1, (v) => setGraph({ area: [graph.area![0], v] }))}
        </>
      )}
      {graph.table && (
        <>
          {slider("x₀", graph.table[0], -10, 10, 0.5, (v) => setGraph({ table: [v, graph.table![1]] }))}
          {slider("qadam", graph.table[1], 0.1, 5, 0.1, (v) => setGraph({ table: [graph.table![0], v] }))}
        </>
      )}
      {typing && (
        <MathKeyboard field={`[data-formula="${active}"]`} value={rows[active]} write={(v) => write(active, v)} done={() => { commitGraph(); setActive(null); }} />
      )}
    </section>
  );
}
