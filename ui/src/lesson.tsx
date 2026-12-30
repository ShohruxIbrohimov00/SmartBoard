import { X } from "lucide-react";
import { useState } from "react";
import { Questions, StudentBar } from "./questions";
import { Button, cn, Field, Toggle, useUI } from "./kit";

function People() {
  const students = useUI((s) => s.students),
    filming = useUI((s) => s.filming);
  if (filming && students.length)
    return (
      <p id="people" className="text-soft">
        Videoga olish rejimi: ismlar yashirilgan. {students.length} ta o‘quvchi.
      </p>
    );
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
        </li>
      ))}
    </ul>
  );
}
export function Panel() {
  const panel = useUI(s => s.panel), online = useUI(s => s.online);
  return <>
    {pupil && online && <StudentBar panel={panel}/>}
    {panel && (
    <aside
      className={cn(
        "z-10 flex flex-col overflow-y-auto gap-2 bg-white p-4 pt-2",
        pupil
          ? "fixed right-0 bottom-0 h-[min(78dvh,620px)] w-[min(420px,100%)] rounded-t-3xl pb-[max(16px,env(safe-area-inset-bottom))] shadow-window"
          : "h-full w-[350px] border-l border-line max-[950px]:absolute max-[950px]:inset-y-0 max-[950px]:right-0 max-[950px]:max-w-full max-[950px]:shadow-window",
      )}
    >
      <div className="flex items-center gap-1">
        <strong id="panelTitle" className="flex-1 text-base">
          {panel === "members" ? "Guruh" : "Savol-javob"}
        </strong>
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
      {panel === "members" ? <People /> : <Questions />}
    </aside>
    )}
  </>;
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
      <Button type="submit" disabled={!name.trim()} look="solid" className="h-12">
        Darsga kirish
      </Button>
      <p className="text-sm text-soft">
        Doskani kattalashtirish uchun ikki marta teging. Savollar ismingiz bilan ko‘rinadi. Ustoz qabulni ochganda yuborishingiz mumkin.
      </p>
    </form>
  );
}
