import { Lock, LockOpen, SendHorizontal, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, cn, Field, Toggle, useUI } from "./kit";

function People() {
  const students = useUI((s) => s.students);
  if (!students.length)
    return (
      <p id="people" className="text-soft">
        Hozircha o‘quvchi yo‘q. Taklif havolasini guruhga yuboring.
      </p>
    );
  return (
    <ul id="people" className="-mx-1 flex-1 overflow-y-auto">
      {students.map((s) => (
        <li key={s.id} className="flex min-h-11 items-center gap-2 border-b border-line/70 px-1">
          <span className="min-w-0 flex-1 break-words">{s.name}</span>
          {s.hand && (
            <Button look="soft" size="sm" onClick={() => send({ t: "lower", id: s.id })}>
              Qo‘lni tushirish
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
function Chat() {
  const messages = useUI((s) => s.messages),
    online = useUI((s) => s.online),
    locked = useUI((s) => s.locked),
    [text, setText] = useState(""),
    list = useRef<HTMLDivElement>(null);
  const enabled = online && !(pupil && locked);
  useEffect(() => {
    list.current!.scrollTop = list.current!.scrollHeight;
  }, [messages]);
  return (
    <>
      <div ref={list} id="messages" className="min-h-8 flex-1 overflow-y-auto">
        {messages.map((m) => (
          <article key={m.id} data-id={m.id} className="group py-2">
            <div
              className={cn(
                "flex items-center text-[13px] font-medium",
                m.master ? "text-blue" : "text-soft",
              )}
            >
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              {!pupil && (
                <button
                  aria-label="Xabarni o‘chirish"
                  title="Xabarni o‘chirish"
                  onClick={() => send({ t: "delete", id: m.id })}
                  className="p-1.5 text-soft hover:text-margin"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
            <p className="break-words whitespace-pre-wrap">{m.text}</p>
          </article>
        ))}
      </div>
      <form
        id="chatForm"
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (sendChat(text)) setText("");
        }}
      >
        <Field
          id="text"
          required
          maxLength={350}
          aria-label="Xabar"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!enabled}
          placeholder={
            !online ? "Dars boshlanmagan" : enabled ? "Xabar yozing…" : "Chat yopilgan"
          }
        />
        <Button
          id="send"
          type="submit"
          look="solid"
          className="size-12 px-0"
          aria-label="Yuborish"
          disabled={!enabled}
        >
          <SendHorizontal size={20} />
        </Button>
      </form>
    </>
  );
}
export function Panel() {
  const panel = useUI((s) => s.panel),
    online = useUI((s) => s.online),
    locked = useUI((s) => s.locked);
  if (!panel) return null;
  return (
    <aside
      className={cn(
        "z-10 flex flex-col gap-2 bg-white p-4 pt-2",
        pupil
          ? "fixed right-0 bottom-0 h-[min(60dvh,540px)] w-[min(420px,100%)] rounded-t-3xl pb-[max(16px,env(safe-area-inset-bottom))] shadow-window"
          : "h-full w-[330px] border-l border-line max-[950px]:absolute max-[950px]:inset-y-0 max-[950px]:right-0 max-[950px]:max-w-full max-[950px]:shadow-window",
      )}
    >
      <div className="flex items-center gap-1">
        <strong id="panelTitle" className="flex-1 text-base">
          {panel === "members" ? "Guruh" : "Dars chati"}
        </strong>
        {!pupil && panel === "chat" && (
          <Button
            id="lock"
            size="sm"
            disabled={!online}
            onClick={() => send({ t: "lock", on: !locked })}
          >
            {locked ? <LockOpen size={17} /> : <Lock size={17} />}
            {locked ? "Ochish" : "Yopib qo‘yish"}
          </Button>
        )}
        <Button
          id="close"
          size="icon"
          aria-label="Yopish"
          className="-mr-2 text-soft"
          onClick={() => panelOpen("")}
        >
          <X size={20} />
        </Button>
      </div>
      {panel === "members" ? <People /> : <Chat />}
    </aside>
  );
}
export function Join() {
  const [name, setName] = useState(""),
    [noVideo, setNoVideo] = useState(false);
  return (
    <form
      id="joinForm"
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        joinLesson(name, noVideo);
      }}
    >
      <Field
        id="name"
        required
        autoFocus
        maxLength={32}
        autoComplete="given-name"
        placeholder="Ismingiz"
        aria-label="Ism"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Toggle
        id="noVideo"
        label="Faqat doska va ovoz"
        note="Internet sekin bo‘lsa, videosiz kiring."
        on={noVideo}
        onChange={setNoVideo}
      />
      <Button type="submit" look="solid" className="h-12">
        Darsga kirish
      </Button>
      <p className="text-sm text-soft">
        Doskani kattalashtirish uchun ikki marta teging. Chatni ochish uchun bosib turing.
      </p>
    </form>
  );
}
