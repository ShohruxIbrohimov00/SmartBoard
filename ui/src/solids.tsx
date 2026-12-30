import {
  Move,
  Pause,
  Play,
  Rotate3d,
  Scaling,
  RotateCcw,
  SlidersHorizontal,
  SquareDashed,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button, cn, IconButton, Pop, PopClose, Segments, Slide, Toggle, useUI } from "./kit";

export function SolidBar() {
  const s = useUI((s) => s.solid),
    propsOpen = useUI((s) => s.propsOpen);
  if (!s) return null;
  return (
    <div
      id="solidTools"
      className="no-bar absolute inset-x-0 bottom-2 mx-auto flex w-fit max-w-[98%] items-center gap-0.5 overflow-x-auto rounded-2xl border border-line bg-white p-1 shadow-float"
    >
      <strong id="solidTitle" className="max-w-44 px-3 text-sm leading-tight @max-[900px]:hidden">
        {s.title}
      </strong>
      <Button
        id="rotateSolid"
        size="sm"
        className="h-10"
        on={s.mode === "turn"}
        onClick={() => setSolidMode("turn")}
      >
        <Rotate3d size={20} />
        <span className="@max-[720px]:hidden">Burish</span>
      </Button>
      <Button
        id="moveSolid"
        size="sm"
        className="h-10"
        on={s.mode === "move"}
        onClick={() => setSolidMode("move")}
      >
        <Move size={20} />
        <span className="@max-[720px]:hidden">Surish</span>
      </Button>
      {s.stretchable && (
        <Button id="shapeSolid" size="sm" className="h-10" on={s.mode === "shape"} title="Yoqlarni tortib o‘lchamini o‘zgartirish" onClick={() => setSolidMode("shape")}>
          <Scaling size={20} />
          <span className="@max-[720px]:hidden">Cho‘zish</span>
        </Button>
      )}
      <Button id="solidMore" size="sm" className="h-10" on={propsOpen} onClick={toggleProps}>
        <SlidersHorizontal size={20} />
        <span className="@max-[560px]:hidden">Xossalar</span>
      </Button>
      <IconButton
        id="shrinkSolid"
        icon={ZoomOut}
        label="Jismni kichraytirish"
        onClick={() => modifySolid((o) => (o.size /= 1.15))}
      />
      <IconButton
        id="growSolid"
        icon={ZoomIn}
        label="Jismni kattalashtirish"
        onClick={() => modifySolid((o) => (o.size *= 1.15))}
      />
      <IconButton
        id="spinSolid"
        icon={s.spinning ? Pause : Play}
        label={s.spinning ? "Aylanishni to‘xtatish" : "Avtomatik aylanish"}
        on={s.spinning}
        onClick={toggleSpin}
      />
      <IconButton
        id="hiddenSolid"
        icon={SquareDashed}
        label="Yashirin qirralar"
        on={s.hidden}
        onClick={() => modifySolid((o) => (o.hidden = !o.hidden))}
      />
      <Pop
        side="top"
        trigger={
          <Button id="tintSolid" size="icon" aria-label="Jism rangi" title="Jism rangi">
            <i className="size-5 rounded-full" style={{ background: solidSwatches[s.color] }} />
          </Button>
        }
      >
        <div className="flex gap-1">
          {solidSwatches.map((c, i) => (
            <PopClose asChild key={c}>
              <Button
                size="icon"
                on={i === s.color}
                aria-label={i + 1 + "-rang"}
                onClick={() => tintSolid(i)}
              >
                <i className="size-5 rounded-full" style={{ background: c }} />
              </Button>
            </PopClose>
          ))}
        </div>
      </Pop>
      <IconButton id="resetSolid" icon={RotateCcw} label="Asl holat" onClick={resetSolid} />
      <IconButton
        id="trashSolid"
        icon={Trash2}
        label="Jismni o‘chirish"
        className="text-[#bb2733]"
        onClick={trashSolid}
      />
      <Button id="finishSolid" look="solid" size="sm" className="ml-1 h-10" onClick={finishSolid}>
        Tayyor
      </Button>
    </div>
  );
}
const Chip = ({
  on,
  text,
  run,
  id,
}: {
  on?: boolean;
  text: string;
  run: () => void;
  id?: string;
}) => (
  <button
    id={id}
    aria-pressed={on}
    onClick={run}
    className={cn(
      "h-9 rounded-full border px-3 text-sm transition-colors",
      on ? "border-blue bg-blue text-white" : "border-line bg-white hover:border-blue/50 hover:bg-wash",
    )}
  >
    {text}
  </button>
);
export function SolidProps() {
  const s = useUI((s) => s.solid),
    open = useUI((s) => s.propsOpen);
  if (!s || !open) return null;
  const head = "mt-3.5 mb-1.5 text-[13px] font-medium text-soft";
  return (
    <section
      id="solidProps"
      aria-label="Jism xossalari"
      className="absolute top-2 right-2 max-h-[calc(100%-76px)] w-[min(318px,94%)] overflow-y-auto rounded-2xl border border-line bg-white p-3.5 pt-2 shadow-float"
    >
      <div className="flex items-center justify-between">
        <strong className="text-[15px]">{s.title}</strong>
        <Button
          id="closeProps"
          size="icon"
          aria-label="Yopish"
          className="-mr-2 text-soft"
          onClick={toggleProps}
        >
          <X size={19} />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {solidViews.map(([text, rx, ry]) => (
          <Chip key={text} text={text} run={() => movePose({ rx, ry })} />
        ))}
      </div>
      {SpaceMath.canOpen(s.kind) && (
        <>
          <h4 className={head}>Yoyilma</h4>
          <div className="flex items-center gap-3.5">
            <Button id="unfold" look="solid" size="sm" onClick={unfold}>
              {s.open > 0.5 ? "Yig‘ish" : "Yoyish"}
            </Button>
            <Slide
              id="unfoldBy"
              label="Yoyilish darajasi"
              min={0}
              max={1}
              step={0.01}
              value={s.open}
              onChange={(v) => unfoldTo(v, false)}
              onDone={(v) => unfoldTo(v, true)}
            />
          </div>
          {["sphere", "hemisphere"].includes(s.kind) && (
            <p className="mt-1.5 text-[13px] text-soft">
              Shar aniq yoyilmaydi. Bu taxminiy ko‘rinish.
            </p>
          )}
        </>
      )}
      <h4 className={head}>Chizmalar</h4>
      <div id="solidFeatures" className="flex flex-wrap gap-1.5">
        {SpaceMath.features(s.kind).map((f) => {
          const now = s.show[f.id] || 0;
          return (
            <Chip
              key={f.id}
              on={now > 0}
              text={f.title + (f.double && now ? (now === 1 ? ": bitta" : ": hammasi") : "")}
              run={() => toggleFeature(f)}
            />
          );
        })}
      </div>
      <h4 className={head}>Nuqtalar bilan</h4>
      <div className="flex flex-wrap gap-1.5">
        <Chip
          id="joinPoints"
          text="Nuqtalarni ulash"
          on={s.points === "seg"}
          run={() => setPointMode("seg")}
        />
        {SpaceMath.canCut(s.kind) && (
          <Chip
            id="cutPoints"
            text="Uch nuqtadan kesim"
            on={s.points === "cut"}
            run={() => setPointMode("cut")}
          />
        )}
        {s.own && <Chip id="clearPoints" text="Tozalash" run={clearPoints} />}
      </div>
      {s.points && (
        <p id="pointHint" role="status" className="mt-2 text-[13px] text-soft">
          Jismdagi {s.points === "seg" ? "ikki" : "uch"} nuqtaga ketma-ket teging: {s.chosen} /{" "}
          {s.points === "seg" ? 2 : 3}
        </p>
      )}
    </section>
  );
}
export function Gallery() {
  const names = Object.keys(solidGroups),
    [group, setGroup] = useState(names[0]),
    [help, setHelp] = useState(false),
    cube = useUI((s) => s.cube);
  const items = useMemo(
    () =>
      solidGroups[group].map((kind, i) => {
        const color = [0, 1, 2, 3, 0, 2, 1, 4, 3, 0][i];
        return {
          kind,
          color,
          svg: SpaceMath.graphic({ kind, color, rx: 0.39, ry: -0.56, hidden: false }),
        };
      }),
    [group],
  );
  return (
    <>
      <div id="shapeFilter" className="no-bar shrink-0 overflow-x-auto">
        <div className="w-fit min-w-full">
          <Segments
            label="Jism turlari"
            value={group}
            onChange={setGroup}
            items={names.map((n) => [n, <span className="px-1.5 whitespace-nowrap">{n}</span>])}
          />
        </div>
      </div>
      <div
        id="gallery"
        className="grid min-h-40 grid-cols-[repeat(auto-fill,minmax(132px,1fr))] content-start gap-2 overflow-y-auto"
      >
        {items.map(({ kind, color, svg }) => (
          <button
            key={kind}
            data-kind={kind}
            onClick={() => {
              ui.close("solids");
              insertSolid(kind, color);
            }}
            className="group flex flex-col items-center gap-1.5 rounded-2xl p-3 text-[13px] leading-tight hover:bg-wash"
          >
            <svg
              viewBox="-104 -104 208 208"
              aria-hidden="true"
              className="size-24 transition-transform group-hover:scale-106 max-sm:size-20"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            {solidNames.get(kind)}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <Toggle
          id="recognize"
          label="Qo‘lda chizilgan kubni tanish"
          note="Kub chizsangiz, u 3D jismga aylanadi."
          on={cube}
          onChange={setCube}
        />
        <button
          id="trySketch"
          onClick={() => setHelp(!help)}
          className="self-start text-sm font-medium text-blue"
        >
          {help ? "Yopish" : "Qanday chiziladi?"}
        </button>
        {help && (
          <div className="flex items-center gap-4 text-sm text-soft">
            <svg
              viewBox="0 0 100 90"
              className="w-20 shrink-0 text-blue"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d="M11 29H64V82H11Z M35 8H88V61H35Z M11 29L35 8M64 29L88 8M11 82L35 61M64 82L88 61" />
            </svg>
            <p>
              Ikkita teng kvadratni biroz siljitib chizing. Mos burchaklarini to‘rtta kesma bilan
              ulang. Qalamni ko‘targach, bir lahza kuting. Bekor qilish tugmasi eskizni qaytaradi.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
