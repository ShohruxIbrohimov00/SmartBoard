import {
  Box,
  ChartSpline,
  Circle,
  CircleDot,
  DraftingCompass,
  Equal,
  Gauge,
  Ruler,
  Eraser,
  Highlighter,
  ImagePlus,
  Lasso,
  MapPinPlus,
  Pencil,
  Redo2,
  Shapes,
  Slash,
  Triangle,
  TriangleRight,
  Type,
  Undo2,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Button, cn, IconButton, Pop, PopClose, Tip, useUI } from "./kit";

type Tool = [id: string, label: string, icon: LucideIcon];
// School constructions have no icons in the set, so they are drawn here.
function glyph(d: string) {
  return function Glyph({ size = 20 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    );
  };
}
const tools: Tool[] = [
  ["pen", "Qalam", Pencil],
  ["marker", "Marker", Highlighter],
  ["erase", "O‘chirg‘ich", Eraser],
  ["lasso", "Belgilash: yozuvni surish, kattalashtirish, nusxalash", Lasso],
  ["laser", "Lazer ko‘rsatkich", WandSparkles],
  ["text", "Matn yozish", Type],
  ["note", "Yechim varag‘i: misol yoniga metka qo‘yish", MapPinPlus],
];
const figure = (id: string, label: string, d: string): Tool => [id, label, glyph(d) as LucideIcon];
// Grouped as a lesson goes: what to draw, then what to build on it.
const groups: [string, Tool[]][] = [
  [
    "Chizish",
    [
      ["line", "Kesma", Slash],
      ["circle", "Aylana", Circle],
      ["compass", "Sirkul: markazdan tortib chizish", DraftingCompass],
      ["point", "Nuqta: A, B, C … (qayta tegilsa harf joyi aylanadi)", CircleDot],
      figure("axis", "Son o‘qi", "M2 14H22M18 10L22 14L18 18M8 11v6M14 14a2.5 2.5 0 1 0 .1 0M6 7h4M8 5v4"),
      figure("sector", "Sektor", "M12 21L3 8A11 11 0 0 1 21 8Z"),
      figure("arc", "Yoy", "M3 16A11 11 0 0 1 21 16M12 21h.1"),
      figure("ngon", "Muntazam ko‘pburchak", "M12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"),
      figure("chart", "Diagramma (statistika)", "M3 3V21H21M7 21V12H10V21M13 21V7H16V21"),
      figure("unit", "Birlik aylana (trigonometriya)", "M12 5a7 7 0 1 0 .1 0M2 12H22M12 2V22M12 12L18 8V12"),
    ],
  ],
  [
    "Uchburchak va to‘rtburchak",
    [
      ["tri", "Ixtiyoriy uchburchak", Triangle],
      figure("iso", "Teng yonli uchburchak", "M12 4L5 20H19ZM7 11L10 12.5M17 11L14 12.5"),
      figure("eq", "Teng tomonli uchburchak", "M12 4L3 20H21ZM6 11.5L9 13M18 11.5L15 13M12 18V22"),
      figure("right", "To‘g‘ri burchakli uchburchak", "M4 4V20H20ZM4 16H8V20"),
      figure("square", "Kvadrat", "M5 5H19V19H5ZM5 15H9V19"),
      figure("rect", "To‘g‘ri to‘rtburchak", "M3 7H21V17H3ZM3 14H6V17"),
      figure("pgram", "Parallelogramm", "M7 6H22L17 18H2Z"),
      figure("rhombus", "Romb", "M12 3L21 12L12 21L3 12Z"),
      figure("trap", "Trapetsiya", "M7 7H17L22 18H2Z"),
      figure("quad", "Ixtiyoriy to‘rtburchak", "M6 5L20 8L17 19L3 17Z"),
    ],
  ],
  [
    "Yasash",
    [
      ["angle", "Burchak belgisi", TriangleRight],
      figure("med", "Mediana", "M3 20H21L9 4ZM9 4L12 20M7.5 18V22M16.5 18V22"),
      figure("bis", "Bissektrisa", "M21 20H3L17 4M3 20L20 11M9 14.5Q11 15 11.5 16.5M11.8 17Q12.5 18 12 20"),
      figure("perp", "Balandlik (perpendikulyar)", "M3 20H21M12 20V4M12 15H17V20"),
      figure("mid", "O‘rta chiziq", "M12 3L3 21H21ZM7.5 12H16.5"),
      ["para", "Parallel to‘g‘ri chiziq", Equal],
      figure("tan", "Urinma", "M12 7a7 7 0 1 0 .1 0M3 7H21M12 7V14"),
      figure("in", "Ichki chizilgan aylana", "M12 3L2 21H22ZM12 11a4.5 4.5 0 1 0 .1 0"),
      figure("out", "Tashqi chizilgan aylana", "M12 3a9 9 0 1 0 .1 0M12 3L4.5 17H19.5Z"),
      figure("len", "Tomon uzunligi", "M3 17H21M3 13V21M21 13V21M9 9L15 3M15 9L9 3"),
    ],
  ],
];
const shapes: Tool[] = groups.flatMap(([, list]) => list);
const instruments: Tool[] = [
  ["ruler", "Chizg‘ich", Ruler],
  ["protractor", "Transportir", Gauge],
];
const colors = [
  ["#182c50", "Qora"],
  ["#235bf5", "Ko‘k"],
  ["#e44249", "Qizil"],
  ["#059675", "Yashil"],
  ["#f8b82b", "Sariq"],
  ["#7c3aed", "Binafsha"],
];
// Bright colours for a beam of light.
const laserColors = [
  ["#ff2d2d", "Qizil"],
  ["#16e00c", "Yashil"],
  ["#2f7bff", "Ko‘k"],
  ["#ff9f0a", "To‘q sariq"],
  ["#ff2bd6", "Pushti"],
  ["#a855f7", "Binafsha"],
];
function ToolButton({ tool: [id, label, icon] }: { tool: Tool }) {
  const on = useUI((s) => s.tool === id);
  return (
    <IconButton
      id={"tool-" + id}
      size="tool"
      icon={icon}
      label={label}
      on={on}
      onClick={() => setTool(id)}
    />
  );
}
// A sample of each kind of line, drawn as it will look.
const lineStyles: [number, string, string][] = [
  [0, "Tutash", ""],
  [1, "Punktir", "5 4"],
  [2, "Shtrix-punktir (o‘q)", "9 3 2 3"],
];
const lineEndings: [number, string, string][] = [
  [0, "Kesma", ""],
  [3, "Nur", "M5 7a2 2 0 1 0 .1 0"],
  [1, "Vektor", "M28 4L34 9L28 14"],
  [2, "Ikki tomonli strelka", "M28 4L34 9L28 14M10 4L4 9L10 14"],
];
function Sample({ dash, end }: { dash?: string; end?: string }) {
  return (
    <svg width="38" height="18" viewBox="0 0 38 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9H34" strokeDasharray={dash} />
      {end && <path d={end} />}
    </svg>
  );
}
function LineOptions() {
  const dash = useUI((s) => s.dash),
    ends = useUI((s) => s.ends),
    degrees = useUI((s) => s.degrees);
  return (
    <div className="mt-1 flex flex-col gap-1 border-t border-line pt-1">
      <div className="flex gap-1">
        {lineStyles.map(([value, label, pattern]) => (
          <Button key={value} data-dash={value} size="sm" className="flex-1 px-1" on={dash === value} aria-label={label} title={label} onClick={() => setToolPref("dash", value)}>
            <Sample dash={pattern} />
          </Button>
        ))}
      </div>
      <div className="flex gap-1">
        {lineEndings.map(([value, label, end]) => (
          <Button key={value} data-ends={value} size="sm" className="flex-1 px-1" on={ends === value} aria-label={label} title={label} onClick={() => setToolPref("ends", value)}>
            <Sample end={end} />
          </Button>
        ))}
      </div>
      <Button id="degrees" size="sm" on={degrees} onClick={() => setToolPref("degrees", !degrees)}>
        Burchakda gradus yozilsin
      </Button>
    </div>
  );
}
function ShapeTools() {
  const tool = useUI((s) => s.tool),
    [last, setLast] = useState(shapes[0]),
    now = shapes.find((s) => s[0] === tool);
  return (
    <Pop
      trigger={
        <Button
          id="shapes"
          size="tool"
          on={!!now}
          aria-label="Shakllar"
          title="Shakllar"
          onClick={() => now || setTool(last[0])}
        >
          {now ? <ShapeIcon tool={now} /> : <Shapes size={20} strokeWidth={1.9} />}
        </Button>
      }
    >
      <div className="max-h-[52vh] w-[266px] overflow-y-auto">
        {groups.map(([title, list]) => (
          <div key={title}>
            <p className="px-1 text-xs text-soft">{title}</p>
            <div className="grid grid-cols-6 gap-1">
              {list.map((s) => (
                <PopClose asChild key={s[0]}>
                  <Button
                    id={"tool-" + s[0]}
                    size="icon"
                    on={tool === s[0]}
                    aria-label={s[1]}
                    title={s[1]}
                    onClick={() => {
                      setTool(s[0]);
                      setLast(s);
                    }}
                  >
                    <ShapeIcon tool={s} />
                  </Button>
                </PopClose>
              ))}
            </div>
          </div>
        ))}
        <p className="px-1 text-xs text-soft">Asboblar</p>
        <div className="grid grid-cols-6 gap-1">
          {instruments.map((s) => (
            <PopClose asChild key={s[0]}>
              <Button id={"add-" + s[0]} size="icon" aria-label={s[1]} title={s[1]} onClick={() => insertInstrument(s[0])}>
                <ShapeIcon tool={s} />
              </Button>
            </PopClose>
          ))}
        </div>
      </div>
      <LineOptions />
    </Pop>
  );
}
function ShapeIcon({ tool: [, , Icon] }: { tool: Tool }) {
  return <Icon size={20} strokeWidth={1.9} />;
}
function Sizes() {
  const key = useUI((s) => s.sizeKey),
    size = useUI((s) => s.size),
    // The place stays, so the other buttons do not move under the hand.
    none = useUI((s) => ["lasso", "note"].includes(s.tool));
  return (
    <div id="sizes" className={cn("flex", none && "invisible")}>
      {["Ingichka", "O‘rtacha", "Yo‘g‘on"].map((label, i) => (
        <Tip key={i} text={label}>
          <Button
            size="tool"
            className="w-9 @max-[1010px]:w-8"
            aria-label={label}
            on={SIZES[key][i] === size}
            onClick={() => setToolPref(key, SIZES[key][i])}
          >
            <i
              className="rounded-full bg-current"
              style={{ width: 5 + i * 5, height: 5 + i * 5 }}
            />
          </Button>
        </Tip>
      ))}
    </div>
  );
}
function Colors() {
  const laser = useUI((s) => s.tool === "laser"),
    ink = useUI((s) => s.color),
    beam = useUI((s) => s.laserColor),
    color = laser ? beam : ink,
    tone = useUI((s) => s.paperTone),
    // On a dark sheet the black pen writes white, and its dot says so.
    chalk = !!tone && [0.299, 0.587, 0.114].reduce((n, k, i) => n + k * parseInt(tone.substr(1 + i * 2, 2), 16), 0) < 128,
    list = laser ? laserColors : colors,
    pick = (c: string) => (laser ? setToolPref("laserColor", c) : useColor(c)),
    [own, setOwn] = useState("#e86f1c"),
    isOwn = !list.some(([c]) => c === color);
  const dot = "size-[21px] rounded-full ring-offset-2 ring-offset-white";
  return (
    <div id="colors" className="flex items-center">
      {list.map(([c, name]) => {
        const label = chalk && c === "#182c50" ? "Oq" : name;
        return (
        <Tip key={c} text={label}>
          <button
            aria-label={label}
            aria-pressed={c === color}
            onClick={() => pick(c)}
            className="grid h-10 w-[33px] place-items-center rounded-lg @max-[1010px]:w-[30px]"
          >
            <i
              className={cn(dot, c === color && "ring-2")}
              style={
                chalk && c === "#182c50"
                  ? { background: "#f4f6fb", border: "1px solid #94a3b8", ["--tw-ring-color" as string]: "#94a3b8" }
                  : { background: c, ["--tw-ring-color" as string]: c }
              }
            />
          </button>
        </Tip>
      );
      })}
      <label
        title="Boshqa rang"
        className="relative grid h-10 w-[33px] cursor-pointer place-items-center rounded-lg @max-[1010px]:w-[30px]"
      >
        <input
          id="ownColor"
          type="color"
          aria-label="Boshqa rang"
          value={own}
          onChange={(e) => {
            setOwn(e.target.value);
            pick(e.target.value);
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
        <i
          className={cn(dot, isOwn && "ring-2")}
          style={{
            background: isOwn
              ? color
              : "conic-gradient(#e44249,#f8b82b,#059675,#235bf5,#7c3aed,#e44249)",
            ["--tw-ring-color" as string]: color,
          }}
        />
      </label>
    </div>
  );
}
const Line = ({ className }: { className?: string }) => (
  <i className={cn("mx-1 h-6 w-px shrink-0 bg-line", className)} />
);
export function Toolbar() {
  const color = useUI((s) => (s.tool === "laser" ? s.laserColor : s.color)),
    solid = useUI((s) => !!s.solid),
    canUndo = useUI((s) => s.canUndo),
    canRedo = useUI((s) => s.canRedo);
  return (
    <div className="no-bar mx-auto flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-line bg-white p-1 shadow-float">
      <div id="pens" className="flex items-center gap-0.5">
        {tools.map((t) => (
          <ToolButton key={t[0]} tool={t} />
        ))}
        <ShapeTools />
      </div>
      <Tip text="3D jismlar">
        <Button
          id="geometry"
          look={solid ? "solid" : "soft"}
          size="tool"
          className="w-auto gap-1.5 px-2.5 font-semibold @max-[1010px]:w-auto @max-[640px]:w-auto @max-[640px]:px-2"
          aria-label="3D jismlar"
          onClick={openSolids}
        >
          <Box size={20} />
          <span className="@max-[640px]:hidden">3D</span>
        </Button>
      </Tip>
      <IconButton id="graphButton" size="tool" icon={ChartSpline} label="Funksiya grafigi" onClick={insertGraph} />
      <Line />
      <div className="flex items-center @max-[830px]:hidden">
        <Sizes />
        <Line />
        <Colors />
      </div>
      <div className="hidden @max-[830px]:block">
        <Pop
          trigger={
            <Button id="style" size="tool" aria-label="Rang va qalinlik" title="Rang va qalinlik">
              <i className="size-[21px] rounded-full" style={{ background: color }} />
            </Button>
          }
        >
          <div className="flex flex-col items-center gap-1">
            <Colors />
            <Sizes />
          </div>
        </Pop>
      </div>
      <Line />
      <IconButton
        id="undo"
        size="tool"
        icon={Undo2}
        label="Bekor qilish"
        className="@max-[520px]:-order-1"
        disabled={!canUndo}
        onClick={undoStep}
      />
      <IconButton
        id="redo"
        size="tool"
        icon={Redo2}
        label="Qaytarish"
        disabled={!canRedo}
        onClick={redoStep}
      />
      <IconButton
        id="addImage"
        size="tool"
        icon={ImagePlus}
        label="Rasm, PDF yoki 3D model qo‘shish"
        className="text-blue"
        onClick={() => pickFiles(true)}
      />
    </div>
  );
}
// Options of the tool in hand, over the top edge of the page.
export function ToolOptions() {
  const tool = useUI((s) => s.tool),
    whole = useUI((s) => s.whole),
    picked = useUI((s) => s.picked),
    clip = useUI((s) => s.clip);
  // Nothing to offer means no bar over the page.
  if (tool !== "erase" && !(tool === "lasso" && (picked || clip))) return null;
  return (
    <div
      id="context"
      className="no-bar absolute inset-x-0 top-2 mx-auto flex w-fit max-w-[96%] items-center gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1 shadow-float"
    >
      {tool === "erase" ? (
        <>
          <Button id="erasePart" size="sm" on={!whole} onClick={() => setToolPref("whole", false)}>
            Qisman o‘chirish
          </Button>
          <Button id="eraseWhole" size="sm" on={whole} onClick={() => setToolPref("whole", true)}>
            Butun chiziq
          </Button>
        </>
      ) : (
        <>
          {picked && (
            <>
              <Button id="twinInk" size="sm" onClick={twinPicked}>
                Ko‘paytirish
              </Button>
              <Button id="copyInk" size="sm" onClick={copyPicked}>
                Nusxa olish
              </Button>
            </>
          )}
          {clip && (
            <Button id="pasteInk" size="sm" onClick={pastePicked}>
              Qo‘yish
            </Button>
          )}
          {picked && (
            <Button id="deleteInk" size="sm" look="danger" onClick={() => changePicked(() => null)}>
              O‘chirish
            </Button>
          )}
        </>
      )}
    </div>
  );
}
