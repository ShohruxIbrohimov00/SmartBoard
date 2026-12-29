import { ExternalLink, Pause, Play, Trash2 } from "lucide-react";
import { CopyRow } from "./invite";
import { Button, Slide, useUI } from "./kit";

function clock(ms: number) {
  const s = Math.floor(ms / 1000),
    two = (n: number) => String(n).padStart(2, "0"),
    h = Math.floor(s / 3600);
  return (h ? h + ":" + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ":" + two(s % 60);
}
export function Records() {
  const reply = useUI((s) => s.records),
    failed = useUI((s) => s.recordsFailed);
  if (failed) return <p className="text-soft">Ro‘yxat ochilmadi. Internetni tekshirib, qayta oching.</p>;
  if (!reply) return <p className="text-soft" role="status">Yuklanmoqda…</p>;
  if (!reply.records.length)
    return <p className="text-soft">Hali yozuv yo‘q. Dars paytida pastdagi «Yozib olish»ni bosing.</p>;
  const mb = (n: number) => (n / 1024 ** 2).toFixed(1);
  return (
    <>
      <p className="text-sm text-soft">
        Havolani olgan har kim yozuvni ko‘ra oladi. O‘quvchilarning ismi va savollari yozilmaydi.
      </p>
      <ul id="recordList" className="flex flex-col gap-3">
        {reply.records.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-2xl border border-line p-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <b className="block truncate font-medium">{r.title}</b>
                <span className="text-sm text-soft tabular-nums">
                  {new Date(r.created * 1000).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}
                  {" · "}
                  {r.live ? "yozilmoqda" : clock(r.ms) + " · " + mb(r.size) + " MB"}
                </span>
              </div>
              {!r.live && (
                <>
                  <a
                    href={"/r/" + r.id}
                    target="_blank"
                    rel="noopener"
                    aria-label={r.title + " yozuvini ochish"}
                    title="Ochish"
                    className="grid size-10 place-items-center rounded-xl text-blue hover:bg-wash"
                  >
                    <ExternalLink size={19} />
                  </a>
                  <Button size="icon" aria-label={r.title + " yozuvini o‘chirish"} title="O‘chirish"
                    className="text-soft" onClick={() => deleteRecord(r)}>
                    <Trash2 size={18} />
                  </Button>
                </>
              )}
            </div>
            {!r.live && <CopyRow id={"record-" + r.id} link={location.origin + "/r/" + r.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
const rates = [1, 1.25, 1.5, 2];
export function Player() {
  const p = useUI((s) => s.player);
  return (
    <div className="flex flex-col gap-1 border-t border-line bg-white px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      {p.note ? (
        <p id="playerNote" role="status" className="py-2 text-center text-soft">{p.note}</p>
      ) : (
        <div className="flex items-center gap-3">
          <Button id="play" look="solid" size="icon" className="size-11 rounded-full" disabled={!p.ready}
            aria-label={p.playing ? "To‘xtatib turish" : "Ijro etish"} onClick={playTape}>
            {p.playing ? <Pause size={20} /> : <Play size={20} />}
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3 text-[13px] text-soft">
              <span className="truncate">{p.title}</span>
              <span id="playerTime" className="shrink-0 tabular-nums">{clock(p.now)} / {clock(p.total)}</span>
            </div>
            <Slide id="seek" label="Dars vaqti" min={0} max={Math.max(1, p.total)} step={1000}
              value={p.now} disabled={!p.ready} onChange={seekTape} />
          </div>
          <Button id="rate" look="soft" size="sm" className="w-14 px-0 tabular-nums" disabled={!p.ready}
            aria-label="Tezlik" onClick={() => rateTape(rates[(rates.indexOf(p.rate) + 1) % rates.length])}>
            {p.rate}×
          </Button>
        </div>
      )}
    </div>
  );
}
