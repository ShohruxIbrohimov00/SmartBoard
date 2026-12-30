import {
  Box,
  ChartSpline,
  Circle,
  Eraser,
  Highlighter,
  ImagePlus,
  Lasso,
  MapPinPlus,
  Pencil,
  Redo2,
  Shapes,
  Slash,
  Square,
  Triangle,
  Type,
  Undo2,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Button, cn, IconButton, Pop, PopClose, Tip, useUI } from "./kit";

type Tool = [id: string, label: string, icon: LucideIcon];
const tools: Tool[] = [
  ["pen", "Qalam", Pencil],
  ["marker", "Marker", Highlighter],
  ["erase", "O‘chirg‘ich", Eraser],
  ["lasso", "Belgilash: yozuvni surish, kattalashtirish, nusxalash", Lasso],
  ["laser", "Lazer ko‘rsatkich", WandSparkles],
  ["text", "Matn yozish", Type],
  ["note", "Yechim varag‘i: misol yoniga metka qo‘yish", MapPinPlus],
];
const shapes: Tool[] = [
  ["line", "Kesma", Slash],
  ["rect", "To‘rtburchak", Square],
  ["tri", "Uchburchak", Triangle],
  ["circle", "Aylana", Circle],
];
const colors = [
  ["#182c50", "Qora"],
  ["#235bf5", "Ko‘k"],
  ["#e44249", "Qizil"],
  ["#059675", "Yashil"],
  ["#f8b82b", "Sariq"],
  ["#7c3aed", "Binafsha"],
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
      <div className="flex gap-1">
        {shapes.map((s) => (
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
    none = useUI((s) => ["lasso", "laser", "note"].includes(s.tool));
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
  const color = useUI((s) => s.color),
    [own, setOwn] = useState("#e86f1c"),
    isOwn = !colors.some(([c]) => c === color);
  const dot = "size-[21px] rounded-full ring-offset-2 ring-offset-white";
  return (
    <div id="colors" className="flex items-center">
      {colors.map(([c, label]) => (
        <Tip key={c} text={label}>
          <button
            aria-label={label}
            aria-pressed={c === color}
            onClick={() => useColor(c)}
            className="grid h-10 w-[33px] place-items-center rounded-lg @max-[1010px]:w-[30px]"
          >
            <i
              className={cn(dot, c === color && "ring-2")}
              style={{ background: c, ["--tw-ring-color" as string]: c }}
            />
          </button>
        </Tip>
      ))}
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
            useColor(e.target.value);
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
  const color = useUI((s) => s.color),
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
const lasers: [number, string][] = [[2, "Kichik"], [4, "O‘rtacha"], [8, "Katta"]];
const laserColors: [string, string][] = [
  ["#ff2d2d", "Qizil"],
  ["#16c60c", "Yashil"],
  ["#2f7bff", "Ko‘k"],
  ["#ff9f0a", "To‘q sariq"],
  ["#d633ff", "Binafsha"],
];
// Options of the tool in hand, over the top edge of the page.
export function ToolOptions() {
  const tool = useUI((s) => s.tool),
    whole = useUI((s) => s.whole),
    picked = useUI((s) => s.picked),
    clip = useUI((s) => s.clip),
    laserSize = useUI((s) => s.laserSize),
    laserColor = useUI((s) => s.laserColor);
  if (tool !== "erase" && tool !== "lasso" && tool !== "laser") return null;
  return (
    <div
      id="context"
      className="no-bar absolute inset-x-0 top-2 mx-auto flex w-fit max-w-[96%] items-center gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1 shadow-float"
    >
      {tool === "laser" ? (
        <>
          {lasers.map(([size, label], i) => (
            <Button key={size} data-laser-size={size} size="icon" aria-label={label} title={label} on={laserSize === size} onClick={() => setToolPref("laser", size)}>
              <i className="rounded-full" style={{ width: 6 + i * 5, height: 6 + i * 5, background: laserColor }} />
            </Button>
          ))}
          <Line />
          {laserColors.map(([color, label]) => (
            <button
              key={color}
              type="button"
              data-laser-color={color}
              aria-label={label}
              title={label}
              aria-pressed={laserColor === color}
              onClick={() => setToolPref("laserColor", color)}
              className="grid size-10 shrink-0 place-items-center"
            >
              <i className={cn("size-[21px] rounded-full ring-offset-2", laserColor === color && "ring-2 ring-blue")} style={{ background: color }} />
            </button>
          ))}
        </>
      ) : tool === "erase" ? (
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
          {picked ? (
            <>
              <Button id="twinInk" size="sm" onClick={twinPicked}>
                Ko‘paytirish
              </Button>
              <Button id="copyInk" size="sm" onClick={copyPicked}>
                Nusxa olish
              </Button>
            </>
          ) : (
            <span className="px-3 py-1.5 text-sm text-soft">
              Yozuvni o‘rab chizing yoki ustiga teging
            </span>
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
