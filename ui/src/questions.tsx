import { Check, Crosshair, MessageCircle, Pin, SendHorizontal, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, cn, useUI } from "./kit";

const choices = ["Tushundim", "Qisman", "Tushunmadim"];
const time = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
function act(action: string, data: object = {}) {
  send({ t: "qa", action, ...data });
}
function Clock() {
  const until = useUI(s => s.qa.until);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    tick(Date.now());
    if (!until) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [until]);
  return until ? <span className="tabular-nums">{time(Math.max(0, Math.ceil((until - now) / 1000)))}</span> : null;
}

function preference(key: string, fallback: number) {
  try { return Number(localStorage.getItem("qa." + key) ?? fallback); }
  catch { return fallback; }
}
function Controls() {
  const qa = useUI(s => s.qa), online = useUI(s => s.online);
  const [duration, setDuration] = useState(() => preference("duration", 60));
  const [limit, setLimit] = useState(() => preference("limit", 1));
  const results = useUI(s => s.results), students = useUI(s => s.students);
  const total = results.reduce((a,b) => a+b, 0);
  if (!online) return <p className="text-sm text-soft">Avval «Jonli dars»ni boshlang.</p>;
  return (
    <div className="space-y-2 text-sm">
      {qa.mode === "closed" ? (
        <>
          <div className="flex gap-2">
            <select aria-label="Qabul vaqti" className="h-10 min-w-0 flex-1 rounded-xl border border-line px-2"
              value={duration} onChange={e => setDuration(+e.target.value)}>
              {[30,60,180,300,0].map(n => <option key={n} value={n}>{n === 30 ? "30 soniya" : n ? n/60 + " daqiqa" : "Vaqtsiz"}</option>)}
            </select>
            <select aria-label="Har bir o‘quvchiga" className="h-10 min-w-0 flex-1 rounded-xl border border-line px-2"
              value={limit} onChange={e => setLimit(+e.target.value)}>
              {[1,2,0].map(n => <option key={n} value={n}>{n ? n + " ta savol" : "Cheksiz"}</option>)}
            </select>
          </div>
          <Button id="qaOpen" look="solid" className="w-full" onClick={() => {
            try {
              localStorage.setItem("qa.duration", String(duration));
              localStorage.setItem("qa.limit", String(limit));
            } catch {}
            act("open", {duration, limit});
          }}>Savol qabulini ochish</Button>
          <Button id="qaPoll" look="soft" size="sm" className="w-full" onClick={() => act("poll")}>
            Tushunarlimi? · 10 soniya
          </Button>
        </>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-wash p-2 font-medium text-blue">
          <span>{qa.mode === "poll" ? "So‘rov" : qa.mode === "show" ? "Muhokama" : "Qabul ochiq"} <Clock /></span>
          <Button id="qaClose" size="sm" look="line" onClick={() => act("close")}>{qa.mode === "show" ? "Qaytish" : "Yopish"}</Button>
        </div>
      )}
      {!!qa.poll && (
        <details key={qa.poll} open={qa.mode === "poll"} className="rounded-xl border border-line px-3 py-2">
          <summary className="cursor-pointer">So‘rov natijasi · {total} ta javob</summary>
          {choices.map((label, i) => <div className="mt-1 flex justify-between" key={label}>
            {label}<b>{results[i]}</b>
          </div>)}
          {qa.mode === "poll" && <p className="text-soft">Kutilmoqda · {Math.max(0, students.length-total)}</p>}
        </details>
      )}
    </div>
  );
}
function Composer() {
  const qa = useUI(s => s.qa), draft = useUI(s => s.questionDraft);
  const online = useUI(s => s.online), used = useUI(s => s.used);
  const full = qa.limit > 0 && used >= qa.limit;
  const enabled = online && qa.mode === "open" && !full;
  return (
    <div className="shrink-0 space-y-2 border-t border-line pt-2">
      <p className={cn("text-sm", enabled ? "font-medium text-blue" : "text-soft")}>
        {!online ? "Aloqa tiklanmoqda" : qa.mode !== "open" ? "Qabul yopiq · Qoralama sizda saqlanadi" :
          full ? "Limit tugadi · Keyingi qabulni kuting" : <>Qabul ochiq <Clock /> {qa.limit > 0 && " · " + (qa.limit-used) + " ta savol"}</>}
      </p>
      <textarea id="questionText" maxLength={350} rows={2} value={draft.text}
        aria-label="Savolingiz" placeholder="Savolingizni yozing…"
        onChange={e => saveQuestionDraft({...draft, text: e.target.value})}
        className="block w-full resize-none rounded-xl border border-line p-2 text-base focus:border-blue focus:outline-none"/>
      <div className="flex items-center justify-between gap-1">
        {draft.mark ? (
          <Button size="sm" look="soft" title="Belgini olib tashlash" onClick={() => saveQuestionDraft({text:draft.text})}>
            {draft.mark.page + 1}-sahifa <X size={16}/>
          </Button>
        ) : (
          <Button id="markQuestion" size="sm" className="px-2" onClick={() => setMarking(true)}>
            <Crosshair size={17}/> Belgilash
          </Button>
        )}
        <Button id="sendQuestion" size="sm" look="solid" disabled={!enabled || !draft.text.trim()} onClick={askQuestion}>
          Yuborish <SendHorizontal size={16}/>
        </Button>
      </div>
    </div>
  );
}
function Card({q}: {q: Question}) {
  const qa = useUI(s => s.qa), mine = useUI(s => s.mine.includes(q.id));
  const used = useUI(s => s.used), answered = useUI(s => s.feedback.includes(q.id));
  const score = useUI(s => s.scores[q.id]), image = useUI(s => s.questionImage);
  const active = q.id === qa.active, done = q.status === "done";
  const command = (action: string) => act(action, {id:q.id, round:qa.round});
  return (
    <article data-id={q.id} className={cn("space-y-2 rounded-2xl border p-3", active ? "border-blue bg-wash" : "border-line")}>
      <div className="flex items-center gap-1 text-xs text-soft">
        <b className="truncate text-ink">{q.name}</b>
        <span className="tabular-nums">· {time(q.at)}</span>
        {q.mark && <span>· {q.mark.page+1}-bet</span>}
        <span className="ml-auto shrink-0 font-medium text-blue">{q.count} kishi</span>
      </div>
      <p className="break-words whitespace-pre-wrap">{q.text}</p>
      {active && image?.id === q.id && <img className="w-full rounded-lg" src={image.src} alt="Savol berilgan joy"/>}
      {(active || done || q.status === "later") && <p className="text-sm font-medium text-blue">
        {active ? "Hozir muhokamada" : done ? "Javob berildi" : "Keyinroq"}
      </p>}
      {pupil ? (
        <>
          {mine && !done && <p className="flex items-center gap-1 text-sm text-blue"><Check size={15}/> Sizning savolingiz</p>}
          {!mine && !done && qa.mode === "open" && q.round === qa.round && (
            <Button look="soft" size="sm" disabled={!!qa.limit && used >= qa.limit} onClick={() => command("support")}>
              Menda ham shu savol
            </Button>
          )}
          {mine && done && !answered && <div className="flex flex-wrap gap-1">
            {[true,false].map(value => <Button key={String(value)} size="sm" look="line" className="px-2"
              onClick={() => act("feedback", {id:q.id,value})}>{value ? "Tushundim" : "Tushunmadim"}</Button>)}
          </div>}
        </>
      ) : (
        <>
          {score && <p className="text-sm text-soft">{score[0]} tushundi · {score[1]-score[0]} tushunmadi</p>}
          <div className="flex flex-wrap items-center gap-1">
            {active ? <Button look="solid" size="sm" onClick={() => command("done")}>Javob berildi</Button> :
              qa.mode === "closed" && <Button look="soft" size="sm" onClick={() => command("show")}>{q.mark ? "Doskada ochish" : "Javob berish"}</Button>}
            {!done && (active || qa.mode === "closed") && <Button size="sm" className="px-2" onClick={() => command("later")}>Keyinroq</Button>}
            <Button aria-label="Muhim" size="icon" className="ml-auto size-8" on={!!q.pinned} onClick={() => command("pin")}><Pin size={16}/></Button>
            <Button aria-label="Savolni o‘chirish" size="icon" className="size-8 text-soft" onClick={async () => {
              if (await ui.ask({title:"Savol o‘chirilsinmi?", yes:"O‘chirish", danger:true})) command("delete");
            }}><Trash2 size={16}/></Button>
          </div>
        </>
      )}
    </article>
  );
}
export function Questions() {
  const qa = useUI(s => s.qa), questions = useUI(s => s.questions);
  const mine = useUI(s => s.mine), feedback = useUI(s => s.feedback);
  const filming = useUI(s => s.filming);
  const [history, setHistory] = useState(false);
  useEffect(() => setHistory(false), [qa.round, qa.active]);
  const priority = (q: Question) => q.id === qa.active ? 5 :
    pupil && mine.includes(q.id) && q.status === "done" && !feedback.includes(q.id) ? 4 :
    q.pinned ? 3 : q.round === qa.round ? 2 : 1;
  const visible = questions.filter(q => q.id === qa.active || (q.status === "done") === history ||
    (pupil && mine.includes(q.id) && q.status === "done" && !feedback.includes(q.id)));
  visible.sort((a,b) => priority(b)-priority(a) || b.count-a.count);
  if (!pupil && filming) return (
    <>
      <Controls/>
      <p id="hiddenQuestions" className="rounded-xl bg-wash p-3 text-sm">
        Videoga olish rejimi: ismlar va savollar yashirilgan.{" "}
        <b>{questions.filter(q => q.status !== "done").length} ta savol</b> kutmoqda.
      </p>
    </>
  );
  return (
    <>
      {!pupil && <Controls/>}
      {questions.some(q => q.status === "done") &&
        <button className="self-start text-sm font-medium text-blue" onClick={() => setHistory(!history)}>
          {history ? "← Savollarga qaytish" : "Javob berilganlar (" + questions.filter(q => q.status === "done").length + ")"}
        </button>}
      <div key={qa.active || String(history)} className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {!visible.length && <p className="py-5 text-center text-sm text-soft">{history ? "Javoblar yo‘q" :
          pupil ? "Savol yozing yoki boshqalarning savoliga qo‘shiling." : "Savollar shu yerda to‘planadi."}</p>}
        {visible.map(q => <Card key={q.id} q={q}/>)}
      </div>
      {pupil && <Composer/>}
    </>
  );
}
export function StudentBar({panel}: {panel:string}) {
  const qa = useUI(s => s.qa), marking = useUI(s => s.marking);
  const answer = useUI(s => s.answer), active = useUI(s => s.questions.find(q => q.id === qa.active));
  const questions = useUI(s => s.questions), mine = useUI(s => s.mine), feedback = useUI(s => s.feedback);
  const review = questions.some(q => q.status === "done" && mine.includes(q.id) && !feedback.includes(q.id));
  const box = "fixed top-3 left-1/2 z-20 w-[min(94%,460px)] -translate-x-1/2 rounded-2xl bg-white p-3 text-center shadow-window";
  if (marking) return <div className={box}>Doskadagi joyga teging <Button size="sm" onClick={() => setMarking(false)}>Bekor qilish</Button></div>;
  if (qa.mode === "poll" && answer === null) return (
    <div className={box}>
      <b>Mavzuni tushundingizmi? <Clock/></b>
      <div className="mt-2 flex flex-wrap justify-center gap-1">
        {choices.map((label,value) => <Button size="sm" className="px-2" look="soft" key={label}
          onClick={() => act("answer", {poll:qa.poll,value})}>{label}</Button>)}
      </div>
    </div>
  );
  if (panel) return null;
  return <>
    {active && <button className={box} onClick={() => panelOpen("questions")}>
      <span className="block truncate text-xs font-medium text-blue">Muhokama · {active.name} · {active.count} kishi</span>
      <span className="line-clamp-2 break-words">{active.text}</span>
    </button>}
    <Button id="questions" look={qa.mode === "open" ? "solid" : "line"}
      className="fixed right-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-10 shadow-window"
      onClick={() => panelOpen("questions")}>
      <MessageCircle size={18}/> {qa.mode === "open" ? <>Savol berish <Clock/></> : review ? "Javob berildi" : "Savollar"}
    </Button>
  </>;
}
