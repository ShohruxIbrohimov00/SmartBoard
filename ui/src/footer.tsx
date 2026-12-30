import { useCallback, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  EyeOff,
  Grid3x3,
  Hand,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Move,
  PenLine,
  Plus,
  Rotate3d,
  Users,
  Video,
  VideoOff,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button, cn, IconButton, Pop, useUI } from "./kit";
import { papers } from "./settings";

const tones: [string, string][] = [
  ["", "Oq"],
  ["#fff6dc", "Sarg‘ish"],
  ["#e8f6ec", "Yashil"],
  ["#e7f1fd", "Ko‘k"],
  ["#fdecef", "Pushti"],
  ["#14171c", "Qora doska"],
  ["#1f4a3a", "Yashil doska"],
];
const rainbow = "conic-gradient(#e44249,#f8b82b,#059675,#235bf5,#7c3aed,#e44249)";
const toneDot = (on: boolean) => cn("size-9 rounded-full border border-line", on && "ring-2 ring-blue ring-offset-1");
// Any colour at all. The last one chosen stays in the row, on this device.
function OwnTone({ tone }: { tone: string }) {
  const [saved, setSaved] = useState(() => localStorage.getItem("paperTone") || "");
  // "change" comes once, when the choice is made: each movement in the picker would fill the undo list.
  const ref = useCallback((input: HTMLInputElement | null) => {
    if (!input) return;
    input.onchange = () => {
      localStorage.setItem("paperTone", input.value);
      setSaved(input.value);
      setTone(input.value);
    };
  }, []);
  return (
    <>
      {saved && (
        <button
          type="button"
          data-tone={saved}
          aria-label="Saqlangan rang"
          title="Saqlangan rang"
          aria-pressed={tone === saved}
          className={toneDot(tone === saved)}
          style={{ background: saved }}
          onClick={() => setTone(saved)}
        />
      )}
      <label title="Boshqa rang" className={cn(toneDot(false), "relative cursor-pointer")} style={{ background: rainbow }}>
        <input
          ref={ref}
          id="ownTone"
          type="color"
          aria-label="Boshqa rang"
          defaultValue={saved || "#20242c"}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </>
  );
}
// Applies to what is being written on: the page, or the solution window over it.
function Paper() {
  const paper = useUI((s) => s.paper),
    tone = useUI((s) => s.paperTone),
    fixed = useUI((s) => s.paperFixed);
  if (fixed) return null;
  return (
    <Pop
      side="top"
      trigger={
        <Button id="paperButton" size="icon" className="max-[470px]:hidden" aria-label="Qog‘oz turi va rangi" title="Qog‘oz turi va rangi">
          <Grid3x3 size={20} />
        </Button>
      }
    >
      <div id="paperMenu" className="flex w-56 flex-col gap-1">
        {papers.map(([kind, name]) => (
          <Button key={kind} data-paper={kind} size="sm" on={paper === kind} className="justify-start" onClick={() => setPaper(kind)}>
            {name}
          </Button>
        ))}
        <div className="mt-1 grid grid-cols-5 justify-items-center gap-2 border-t border-line pt-3">
          {tones.map(([color, name]) => (
            <button
              key={color}
              type="button"
              data-tone={color}
              aria-label={name}
              title={name}
              aria-pressed={tone === color}
              className={toneDot(tone === color)}
              style={{ background: color || "white" }}
              onClick={() => setTone(color)}
            />
          ))}
          <OwnTone tone={tone} />
        </div>
      </div>
    </Pop>
  );
}

const group = "flex items-center rounded-2xl";
function Pages() {
  const n = useUI((s) => s.pageNo),
    total = useUI((s) => s.total);
  return (
    <div id="pages" className={group}>
      <Button id="book" size="sm" className="h-10 text-blue" onClick={openOrganizer}>
        <BookOpen size={20} />
        <span className="max-[1080px]:hidden">Varaqlar</span>
      </Button>
      <IconButton
        id="prev"
        icon={ChevronLeft}
        label="Oldingi sahifa"
        disabled={n === 0}
        onClick={() => changePage(n - 1)}
      />
      <span id="counter" className="min-w-12 text-center text-sm tabular-nums max-[430px]:min-w-10">
        {n + 1} / {total}
      </span>
      <IconButton
        id="next"
        icon={ChevronRight}
        label="Keyingi sahifa"
        disabled={n >= total - 1}
        onClick={() => changePage(n + 1)}
      />
      <IconButton id="plus" look="soft" icon={Plus} label="Yangi sahifa" onClick={addPage} />
      <Paper />
    </div>
  );
}
function Call({
  icon: Icon,
  text,
  badge,
  alert,
  tone,
  ...rest
}: {
  icon: LucideIcon;
  text: string;
  badge?: ReactNode;
  alert?: boolean;
  tone?: "danger";
  id: string;
  on?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      look={tone ?? "quiet"}
      {...rest}
      className="relative h-12 min-w-16 flex-col gap-0.5 px-2 text-[11.5px] leading-none max-[420px]:min-w-0 max-[420px]:px-0.5 max-[420px]:text-[10px] [@media(max-height:550px)]:h-10"
    >
      <Icon size={21} strokeWidth={1.8} />
      {text}
      {badge !== undefined && (
        <b
          className={cn(
            "absolute top-0.5 left-1/2 ml-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums",
            alert ? "bg-margin text-white" : "bg-wash text-blue",
          )}
        >
          {badge}
        </b>
      )}
    </Button>
  );
}
function Calls() {
  const cam = useUI((s) => s.camVisible),
    sound = useUI((s) => s.sound),
    soundBusy = useUI((s) => s.soundBusy),
    students = useUI((s) => s.students),
    questions = useUI((s) => s.questions),
    mode = useUI((s) => s.qa.mode),
    recording = useUI((s) => s.recording),
    filming = useUI((s) => s.filming),
    panel = useUI((s) => s.panel);
  return (
    <div className={cn(group, "gap-1 max-[430px]:gap-0")}>
      <Call id="camButton" icon={cam ? Video : VideoOff} text="Kamera" on={cam} onClick={openCamera} />
      <Call
        id="audio"
        icon={sound ? Mic : MicOff}
        text="Mikrofon"
        on={sound}
        disabled={soundBusy}
        onClick={pressAudio}
      />
      <Call
        id="record"
        icon={CircleDot}
        text={recording ? "Yozilmoqda" : "Yozib olish"}
        tone={recording ? "danger" : undefined}
        on={recording}
        onClick={pressRecord}
      />
      <Call
        id="filming"
        icon={EyeOff}
        text={filming ? "Yashirilgan" : "Videoga"}
        tone={filming ? "danger" : undefined}
        on={filming}
        onClick={() => ui.set({ filming: !filming })}
      />
      <Call
        id="members"
        icon={Users}
        text="Guruh"
        on={panel === "members"}
        badge={students.length}
        onClick={() => panelOpen("members")}
      />
      <Call
        id="questions"
        icon={MessageSquare}
        text={mode === "open" ? "Qabul ochiq" : "Savollar"}
        on={panel === "questions"}
        badge={questions.filter((q) => q.status !== "done").length || undefined}
        onClick={() => panelOpen("questions")}
      />
      <Call id="end" icon={LogOut} text="Tugatish" tone="danger" onClick={endLesson} />
    </div>
  );
}
function View() {
  const zoom = useUI((s) => s.zoom),
    max = useUI((s) => s.maxZoom),
    canPan = useUI((s) => s.canPan),
    moving = useUI((s) => s.moving),
    model = useUI((s) => s.model),
    turning = useUI((s) => s.turning),
    touch = useUI((s) => s.tablet.touch);
  return (
    <div className={cn(group, "justify-end")}>
      {model && (
        <IconButton
          id="orbit"
          icon={Rotate3d}
          label="3D modelni aylantirish"
          on={turning}
          onClick={toggleTurning}
        />
      )}
      <IconButton
        id="less"
        icon={Minus}
        label="Kichraytirish"
        className="max-[385px]:hidden"
        disabled={zoom <= 1}
        onClick={() => setZoom(zoom / 1.35)}
      />
      <Button
        id="zoom"
        size="sm"
        className="h-10 w-14 px-0 tabular-nums max-[430px]:w-12"
        title="Asl o‘lcham"
        onClick={() => setZoom(1)}
      >
        {Math.round(zoom * 100)}%
      </Button>
      <IconButton
        id="moreZoom"
        icon={Plus}
        label="Kattalashtirish"
        className="max-[385px]:hidden"
        disabled={zoom >= max}
        onClick={() => setZoom(zoom * 1.35)}
      />
      <IconButton
        id="pan"
        icon={Move}
        label="Sahifani surish"
        className="max-[470px]:hidden"
        on={moving}
        disabled={!canPan}
        onClick={toggleMoving}
      />
      <Button
        id="finger"
        size="sm"
        className="ml-1 h-10 text-blue max-[420px]:px-2"
        title={touch ? "Stilus va barmoq bilan yozish" : "Faqat stilus bilan yozish"}
        onClick={() => {
          finishSolid();
          ui.open("tablet");
        }}
      >
        {touch ? <Hand size={20} /> : <PenLine size={20} />}
        <span className="max-[1080px]:hidden">{touch ? "Barmoq" : "Stilus"}</span>
      </Button>
    </div>
  );
}
export function Footer() {
  return (
    <footer className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 border-t border-line bg-white px-3 py-1.5 pb-[max(6px,env(safe-area-inset-bottom))] max-[830px]:grid-cols-[auto_auto] max-[830px]:justify-between max-[830px]:gap-y-1 max-[830px]:px-1.5 [@media(max-height:550px)]:py-0.5">
      <Pages />
      <div className="max-[830px]:order-last max-[830px]:col-span-2 max-[830px]:justify-self-center">
        <Calls />
      </div>
      <View />
    </footer>
  );
}
