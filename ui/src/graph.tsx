import { Hand, House, Minus, Plus, Trash2, X } from "lucide-react";
import { useUI, Button, cn, Slide } from "./kit";

const examples = ["x^2 - 4x + 3", "ax^2 + bx + c", "kx + b", "sin x", "1/x"];

export function GraphPanel() {
  const graph = useUI((s) => s.graph),
    pan = useUI((s) => s.graphPan);
  if (!graph) return null;
  const rows = graph.f.length ? graph.f : [""];
  const read = rows.map((f) => formula(f));
  const params = [...new Set(read.flatMap((c, i) => (rows[i].trim() && !c.error ? c.params! : [])))];
  const write = (i: number, value: string) => setGraph({ f: rows.map((f, k) => (k === i ? value : f)) });
  return (
    <section
      id="graphPanel"
      aria-label="Grafik"
      className="absolute bottom-3 left-3 z-10 flex max-h-[min(72%,520px)] w-[min(300px,calc(100%-24px))] flex-col gap-2 overflow-y-auto rounded-2xl border border-line bg-white p-3 shadow-window"
    >
      <div className="flex items-center">
        <b className="flex-1">Grafik</b>
        <Button id="graphClose" size="icon" className="size-8" aria-label="Oynani yopish" onClick={deselectGraph}>
          <X size={18} />
        </Button>
      </div>
      {rows.map((f, i) => (
        <div key={i}>
          <div className="flex items-center gap-1.5">
            <i className="size-3 shrink-0 rounded-full" style={{ background: GRAPH_COLORS[i] }} />
            <span className="text-soft">y =</span>
            <input
              data-formula={i}
              value={f}
              maxLength={100}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={i + 1 + "-funksiya"}
              placeholder="x^2 - 4x + 3"
              className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2 text-base outline-none focus:border-blue"
              onChange={(e) => write(i, e.target.value)}
              onBlur={commitGraph}
            />
            {rows.length > 1 && (
              <button type="button" aria-label="Funksiyani o‘chirish" className="text-soft" onClick={() => setGraph({ f: rows.filter((_, k) => k !== i) }, true)}>
                <X size={16} />
              </button>
            )}
          </div>
          {f.trim() && read[i].error && <p className="mt-0.5 pl-10 text-xs text-margin">{read[i].error}</p>}
        </div>
      ))}
      {rows.length === 1 && !rows[0].trim() && (
        <div className="flex flex-wrap gap-1">
          {examples.map((x) => (
            <Button key={x} size="sm" look="soft" className="px-2" onClick={() => setGraph({ f: [x] }, true)}>
              {x}
            </Button>
          ))}
        </div>
      )}
      {rows.length < GRAPH_COLORS.length && (
        <Button id="graphAdd" size="sm" look="line" onClick={() => setGraph({ f: [...rows, ""] }, true)}>
          <Plus size={16} /> Funksiya
        </Button>
      )}
      {params.map((name) => (
        <div key={name} data-param={name} className="flex items-center gap-2">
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
      <div className="flex items-center justify-between border-t border-line pt-2">
        <Button size="icon" aria-label="Uzoqlashtirish" title="Uzoqlashtirish" onClick={() => zoomGraph(1.25)}>
          <Minus size={18} />
        </Button>
        <Button size="icon" aria-label="Yaqinlashtirish" title="Yaqinlashtirish" onClick={() => zoomGraph(0.8)}>
          <Plus size={18} />
        </Button>
        <Button size="icon" aria-label="Markazga qaytish" title="Markazga qaytish" onClick={homeGraph}>
          <House size={18} />
        </Button>
        <Button id="graphPan" size="icon" on={pan} aria-label="Grafikni surish" title="Grafikni surish" onClick={() => ui.set({ graphPan: !pan })}>
          <Hand size={18} />
        </Button>
        <Button id="graphRemove" size="icon" className="text-soft" aria-label="Grafikni o‘chirish" title="Grafikni o‘chirish" onClick={removeGraph}>
          <Trash2 size={18} />
        </Button>
      </div>
      <Button id="graphPoints" size="sm" className={cn("justify-start", graph.pts && "text-blue")} on={graph.pts} onClick={() => setGraph({ pts: !graph.pts }, true)}>
        Ildiz va nuqtalar: {graph.pts ? "ko‘rinadi" : "yashirin"}
      </Button>
    </section>
  );
}
