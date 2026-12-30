import "./style.css";
import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { toast, Toaster } from "sonner";
import { Button, Field, TipProvider, useUI, Window } from "./kit";
import { Join, Panel } from "./lesson";
import { place } from "./place";
import { Mp4, Player } from "./records";

const Teacher = lazy(() => import("./teacher"));
function Question({ q }: { q: Ask }) {
  const [text, setText] = useState(q.field ?? "");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        q.done(q.field === undefined ? true : text);
      }}
    >
      {q.text && <p className="text-soft">{q.text}</p>}
      {q.field !== undefined && (
        <Field
          id="askField"
          autoFocus
          type={q.secret ? "password" : "text"}
          maxLength={80}
          aria-label={q.title}
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <div className="flex justify-end gap-2">
        {!q.only && (
          <Button id="askNo" onClick={() => q.done(null)}>
            Bekor qilish
          </Button>
        )}
        <Button id="askYes" type="submit" look={q.danger ? "danger" : "solid"}>
          {q.yes}
        </Button>
      </div>
    </form>
  );
}
function Windows() {
  const dialog = useUI((s) => s.dialog),
    finish = useUI((s) => s.finish),
    ask = useUI((s) => s.ask);
  return (
    <>
      <Window open={dialog === "join"} title="Darsga kirish" id="join" locked>
        <Join />
      </Window>
      <Window open={dialog === "done"} title={finish || "Dars tugadi"} id="done" locked>
        <p className="text-soft">Bu oynani yopishingiz mumkin.</p>
      </Window>
      <Window open={!!ask} onClose={() => ask?.done(null)} title={ask?.title ?? ""} top id="ask">
        {ask && <Question key={ask.id} q={ask} />}
      </Window>
    </>
  );
}
function Toasts() {
  const list = useUI((s) => s.toasts),
    filming = useUI((s) => s.filming),
    seen = useRef(0);
  useEffect(() => {
    for (const { id, text } of list)
      if (id > seen.current) {
        seen.current = id;
        // Messages can name a student, so none are shown on a filmed screen.
        if (!filming) toast(text);
      }
    if (filming) toast.dismiss();
  }, [list, filming]);
  return (
    <Toaster
      position={pupil ? "top-center" : "bottom-center"}
      offset={pupil ? 14 : 84}
      mobileOffset={pupil ? { top: 14, left: 0, right: 0 } : { bottom: 124, left: 0, right: 0 }}
      visibleToasts={2}
      duration={3600}
      toastOptions={{
        unstyled: true,
        className:
          "inset-x-0! mx-auto! w-fit! max-w-[92vw] rounded-2xl bg-ink px-4.5 py-3 text-[15px] text-white shadow-window font-sans",
      }}
    />
  );
}
function App() {
  return (
    <TipProvider delayDuration={500}>
      {!pupil && (
        <Suspense>
          <Teacher />
        </Suspense>
      )}
      {replay ? createPortal(<Player />, place("foot")) : createPortal(<Panel />, place("side"))}
      <Windows />
      {replay && <Mp4 />}
      <Toasts />
    </TipProvider>
  );
}
createRoot(place("ui")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
