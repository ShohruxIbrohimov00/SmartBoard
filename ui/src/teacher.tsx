// Everything only a teacher needs. Students never download it.
import { createPortal } from "react-dom";
import { Account, Books, Organizer, ShareBook } from "./books";
import { Footer } from "./footer";
import { GraphPanel } from "./graph";
import { Header } from "./header";
import { Button, useUI, Window } from "./kit";
import { CameraWindow, CopyRow } from "./invite";
import { place } from "./place";
import { Records } from "./records";
import { Settings, TabletWindow } from "./settings";
import { Gallery, SolidBar, SolidProps } from "./solids";
import { Toolbar, ToolOptions } from "./toolbar";

function Windows() {
  const dialog = useUI((s) => s.dialog),
    task = useUI((s) => s.task),
    link = useUI((s) => s.lessonLink),
    total = useUI((s) => s.total),
    user = useUI((s) => s.account?.user);
  const is = (name: string) => ({
    open: dialog === name,
    onClose: () => ui.close(name),
    id: name,
  });
  return (
    <>
      <Window {...is("settings")} title="Sozlamalar" side>
        <Settings />
      </Window>
      <Window {...is("tablet")} title="Stilus va kaft himoyasi" side>
        <TabletWindow />
      </Window>
      <Window {...is("camera")} id="cameraSettings" title="Kamera">
        <CameraWindow />
      </Window>
      <Window
        {...is("solids")}
        id="solidsDialog"
        title="3D jismlar"
        note="Varaqqa qo‘shish uchun jismni tanlang"
        wide
      >
        <Gallery />
      </Window>
      <Window {...is("organizer")} title="Varaqlar" note={total + " ta bet"} wide>
        <Organizer />
      </Window>
      <Window {...is("books")} title="Daftarlarim" wide>
        <Books />
      </Window>
      <Window {...is("records")} title="Yozib olingan darslar">
        <Records />
      </Window>
      <Window {...is("account")} title={user ? user.name : "Ustoz kirishi"}>
        <Account />
      </Window>
      <Window {...is("shareBook")} title="O‘quvchilarga havola">
        <ShareBook />
      </Window>
      <Window
        {...is("invite")}
        title="O‘quvchi havolasi"
        note="Havolani guruhga yuboring. Doskaga faqat siz yozasiz."
      >
        <CopyRow id="link" link={link} />
      </Window>
      <Window open={!!task} title={task?.title ?? ""} locked top id="progress">
        <p id="detail" className="min-h-6 break-words text-soft">
          {task?.detail}
        </p>
        <span className="h-1.5 overflow-hidden rounded-full bg-line">
          <i className="block h-full w-1/3 animate-[slide_1.2s_ease-in-out_infinite_alternate] rounded-full bg-blue" />
        </span>
        <Button id="abort" className="self-end" onClick={stopTask}>
          Bekor qilish
        </Button>
      </Window>
    </>
  );
}
export default function Teacher() {
  return (
    <>
      {createPortal(<Header />, place("top"))}
      {createPortal(<Toolbar />, place("tools"))}
      {createPortal(<Footer />, place("foot"))}
      {createPortal(
        <>
          <ToolOptions />
          <SolidProps />
          <SolidBar />
          <GraphPanel />
        </>,
        place("over"),
      )}
      <Windows />
    </>
  );
}
