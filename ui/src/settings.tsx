import { CircleDot, Eraser, FileDown, FilePlus2, PenLine, Share2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Choice, cn, Label, Segments, Slide, Toggle, useUI } from "./kit";

export const papers: [string, string][] = [
  ["grid", "Katakli"],
  ["lines", "Chiziqli"],
  ["dots", "Nuqtali"],
  ["axes", "Koordinata tekisligi"],
  ["plain", "Bo‘sh"],
];
export function Settings() {
  const paper = useUI((s) => s.paper),
    fixed = useUI((s) => s.paperFixed),
    penSize = useUI((s) => s.penSize),
    steady = useUI((s) => s.steady),
    smart = useUI((s) => s.smart),
    user = useUI((s) => !!s.account?.user);
  const row = "justify-start px-3";
  return (
    <>
      {!fixed && (
        <Label text="Varaq turi">
          <Choice id="paperKind" label="Varaq turi" value={paper} onChange={setPaper} items={papers} />
        </Label>
      )}
      <Label text="Qalam qalinligi">
        <div className="flex items-center gap-4">
          <Slide
            id="width"
            label="Qalam qalinligi"
            min={1}
            max={14}
            step={0.5}
            value={penSize}
            onChange={(v) => setToolPref("pen", v)}
          />
          <span className="grid size-9 shrink-0 place-items-center">
            <i className="rounded-full bg-ink" style={{ width: penSize * 1.6, height: penSize * 1.6 }} />
          </span>
        </div>
      </Label>
      <Toggle
        id="steady"
        label="Qalam ekranda bir xil qalinlikda"
        note="Bet kattalashganda chiziq yo‘g‘onlashmaydi."
        on={steady}
        onChange={(v) => setToolPref("steady", v)}
      />
      <Toggle
        id="smart"
        label="Shaklni tekislash"
        note="Chizib bo‘lgach, qalamni bir lahza ushlab turing. Ildiz, integral, yig‘indi, qavslar va strelka ham taniladi."
        on={smart}
        onChange={(on) => ui.set({ smart: on })}
      />
      <div className="-mx-3 flex flex-col border-t border-line pt-3">
        <Button id="tabletMenu" className={row} onClick={() => ui.open("tablet")}>
          <PenLine size={20} /> Stilus va kaft himoyasi
        </Button>
        <Button id="menuRecords" className={row} onClick={openRecords}>
          <CircleDot size={20} /> Yozib olingan darslar
        </Button>
        {user && (
          <Button id="menuShare" className={row} onClick={() => shareBook(true)}>
            <Share2 size={20} /> O‘quvchilarga havola
          </Button>
        )}
        <Button
          id="print"
          className={row}
          onClick={() => {
            ui.close();
            exportPDF();
          }}
        >
          <FileDown size={20} /> Daftarni PDF saqlash
        </Button>
        <Button
          id="clear"
          className={row}
          onClick={() => {
            clearPage();
            ui.close();
          }}
        >
          <Eraser size={20} /> Sahifani tozalash
        </Button>
        <Button id="newBoard" className={row} onClick={newBook}>
          <FilePlus2 size={20} /> Yangi daftar ochish
        </Button>
      </div>
    </>
  );
}

function Trial() {
  const canvas = useRef<HTMLCanvasElement>(null),
    last = useRef<{ x: number; y: number; id: number } | null>(null),
    [clean, setClean] = useState(true),
    [probe, setProbe] = useState("Stilusni ekranga tekkizing"),
    [force, setForce] = useState(0);
  function draw(e: PointerEvent) {
    const c = canvas.current!,
      ctx = c.getContext("2d")!,
      prefs = ui.state.tablet,
      pen = e.pointerType === "pen",
      allow = e.pointerType !== "touch" || (prefs.touch && !largeContact(e)),
      r = c.getBoundingClientRect(),
      x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height;
    setProbe(
      pen
        ? "Stilus bosimi: " + Math.round(e.pressure * 100) + "%"
        : e.pointerType === "touch"
          ? allow
            ? "Barmoq"
            : "Tegish bloklandi"
          : "Sichqoncha",
    );
    setForce(pen ? e.pressure : 0);
    if (!allow) return;
    setClean(false);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2c53e0";
    ctx.lineWidth = penWidth(
      {
        w: 11,
        gain: prefs.gain,
        q: prefs.pressure && pen ? [(e.pressure || 0.5) * 100] : null,
      },
      0,
    );
    ctx.beginPath();
    ctx.moveTo(last.current?.x ?? x - 0.1, last.current?.y ?? y);
    ctx.lineTo(x, y);
    ctx.stroke();
    last.current = { x, y, id: e.pointerId };
  }
  return (
    <div>
      <div className="squared relative overflow-hidden rounded-2xl border border-line">
        <canvas
          ref={canvas}
          id="trial"
          width="900"
          height="230"
          className="block h-28 w-full cursor-crosshair touch-none"
          onPointerDown={(e) => {
            e.preventDefault();
            if (last.current && e.pointerType !== "pen") return;
            last.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            draw(e.nativeEvent);
          }}
          onPointerMove={(e) => last.current?.id === e.pointerId && draw(e.nativeEvent)}
          onLostPointerCapture={(e) => {
            if (last.current?.id === e.pointerId) last.current = null;
          }}
        />
        {clean ? (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-soft">
            Shu yerda yozib ko‘ring
          </span>
        ) : (
          <Button
            id="wipeTrial"
            size="icon"
            aria-label="Sinovni tozalash"
            className="absolute top-1 right-1 text-soft"
            onClick={() => {
              const c = canvas.current!;
              c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
              setClean(true);
              setForce(0);
            }}
          >
            <Trash2 size={18} />
          </Button>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 text-sm text-soft">
        <span id="probe">{probe}</span>
        <span className="h-1.5 w-28 overflow-hidden rounded-full bg-line">
          <i className="block h-full bg-blue" style={{ width: force * 100 + "%" }} />
        </span>
      </div>
    </div>
  );
}
export function TabletWindow() {
  const t = useUI((s) => s.tablet),
    frame = useUI((s) => s.frameNote),
    saved = useUI((s) => s.deviceSaved);
  return (
    <>
      <Segments
        label="Yozish usuli"
        value={t.touch ? "touch" : "stylus"}
        onChange={(v) => setTablet({ touch: v === "touch" })}
        items={[
          ["stylus", "Faqat stilus"],
          ["touch", "Barmoq ham"],
        ]}
      />
      <p id="inputHint" className="-mt-1 text-sm text-soft">
        {t.touch
          ? "Barmoq yoki stilus bilan yozing. "
          : t.palm === "strict"
            ? "Bir barmoq varaqqa ta’sir qilmaydi. "
            : "Bir barmoq bilan daftarni suring. "}
        Ikki barmoq bilan sahifani suring yoki kattalashtiring.
      </p>
      <Label text="Kaft himoyasi">
        <Choice
          id="palm"
          label="Kaft himoyasi"
          value={t.palm}
          onChange={(palm) => setTablet({ palm })}
          items={[
            ["normal", "Odatiy"],
            ["strict", "Kuchli"],
          ]}
        />
      </Label>
      <Toggle
        id="usePressure"
        label="Bosimga sezgirlik"
        on={t.pressure}
        onChange={(pressure) => setTablet({ pressure })}
      />
      <div className={cn("flex items-center gap-3 text-sm text-soft", !t.pressure && "opacity-50")}>
        Yengil
        <Slide
          id="pressureLevel"
          label="Bosim ta’siri"
          min={1}
          max={5}
          value={t.gain}
          disabled={!t.pressure}
          onChange={(gain) => setTablet({ gain })}
        />
        Kuchli
      </div>
      <Toggle
        id="tapUndo"
        label="Ikki barmoq bilan tegib bekor qilish"
        on={t.undo}
        onChange={(undo) => setTablet({ undo })}
      />
      <Trial />
      {(frame || saved) && (
        <p className="text-[13px] text-soft">
          {[saved, frame].filter(Boolean).join(". ")}
        </p>
      )}
    </>
  );
}
