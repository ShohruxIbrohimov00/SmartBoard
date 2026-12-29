import {
  ArrowLeft,
  ArrowRight,
  Copy,
  FileDown,
  FilePlus2,
  LogOut,
  Pencil,
  Plus,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Choice, cn, IconButton, useUI } from "./kit";
import { CopyRow } from "./invite";

// Exercise books on a shelf.
export function Books() {
  const reply = useUI((s) => s.books),
    failed = useUI((s) => s.booksFailed),
    now = useUI((s) => s.bookID);
  const mb = (n: number) => Math.round(n / 1024 ** 2);
  return (
    <>
      {failed ? (
        <p className="text-soft">Ro‘yxat ochilmadi. Internetni tekshirib, qayta oching.</p>
      ) : !reply ? (
        <p className="text-soft" role="status">
          Yuklanmoqda…
        </p>
      ) : (
        <div
          id="bookList"
          className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-5"
        >
          <button id="anotherBook" onClick={newBook} className="group text-left">
            <span className="grid aspect-3/4 place-items-center rounded-lg border-2 border-dashed border-line text-blue transition-colors group-hover:border-blue group-hover:bg-wash">
              <Plus size={34} strokeWidth={1.6} />
            </span>
            <span className="mt-2 block font-medium">Yangi daftar</span>
          </button>
          {reply.books.map((b) => (
            <div key={b.id} className="relative">
              <button
                className="bookName group block w-full text-left"
                data-book={b.id}
                aria-current={b.id === now || undefined}
                onClick={() => openBook(b.id)}
              >
                <span
                  className={cn(
                    "squared relative flex aspect-3/4 items-start rounded-l-sm rounded-r-xl border border-line p-3 pl-9 shadow-float transition-transform group-hover:-translate-y-1",
                    b.id === now && "outline-3 outline-offset-2 outline-blue",
                  )}
                >
                  <i className="absolute inset-y-0 left-7 w-[1.5px] bg-margin/80" />
                  <span className="mt-5 line-clamp-4 bg-white/85 py-0.5 font-semibold break-words text-blue">
                    {b.title}
                  </span>
                </span>
                <span className="mt-2 block text-sm text-soft">
                  {b.id === now ? "Hozir ochiq, " : ""}
                  {b.pages} bet, {new Date(b.updated_at).toLocaleDateString("ru-RU")}
                </span>
              </button>
              {b.id !== now && (
                <button
                  aria-label={b.title + " daftarini o‘chirish"}
                  title="O‘chirish"
                  onClick={() => deleteBook(b)}
                  className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-lg bg-white/90 text-soft hover:text-margin"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button id="giveBook" look="soft" size="sm" onClick={() => shareBook(true)}>
          <Share2 size={17} /> O‘quvchilarga havola
        </Button>
        <Button id="renameBook" look="line" size="sm" onClick={renameBook}>
          <Pencil size={16} /> Ochiq daftar nomi
        </Button>
        {reply && (
          <span id="bookSpace" className="ml-auto text-sm text-soft tabular-nums">
            {mb(reply.used)} / {mb(reply.quota)} MB band
          </span>
        )}
      </div>
    </>
  );
}
export function ShareBook() {
  const { note, link } = useUI((s) => s.share);
  return (
    <>
      <p id="shareNote" role="status" className="text-soft">
        {note}
      </p>
      {link && (
        <>
          <CopyRow id="bookLink" link={link} />
          <Button id="unshare" look="danger" className="self-start" size="sm" onClick={unshareBook}>
            Havolani o‘chirish
          </Button>
        </>
      )}
    </>
  );
}
export function Account() {
  const account = useUI((s) => s.account),
    note = useUI((s) => s.accountNote),
    login = useUI((s) => s.login),
    failed = useUI((s) => s.loginFailed),
    leaving = useUI((s) => s.leaving),
    cloudNote = useUI((s) => s.cloudNote);
  const user = account?.user;
  const alert = note && (
    <p id="accountNote" role="alert" className="rounded-xl bg-wash px-4 py-3">
      {note}
    </p>
  );
  if (!user)
    return (
      <>
        {alert}
        {login && (
          <ol className="flex flex-col gap-4">
            <li>
              <span className="text-soft">Bu raqamni eslab qoling</span>
              <strong
                id="telegramNumber"
                className="squared mt-2 block rounded-2xl border border-line py-4 text-center text-5xl font-semibold tracking-widest text-blue tabular-nums"
              >
                {login.number}
              </strong>
            </li>
            <li className="text-soft">
              Botni oching, «Start»ni bosing va shu raqamni tanlang.
            </li>
          </ol>
        )}
        {login && (
          <a
            id="telegramLink"
            href={login.link}
            target="_blank"
            rel="noopener"
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-blue font-medium text-white hover:bg-blue-dark"
          >
            <Send size={18} /> Telegramni ochish
          </a>
        )}
        {failed && (
          <Button
            id="telegramRetry"
            look="solid"
            className="h-12"
            onClick={() => {
              ui.set({ accountNote: "" });
              startLogin();
            }}
          >
            Qayta urinish
          </Button>
        )}
      </>
    );
  const until = new Date(user.until).toLocaleDateString("ru-RU");
  return (
    <>
      {alert}
      <div className="flex flex-col gap-1.5">
        <p id="plan">
          {user.active
            ? (user.plan === "trial" ? "Sinov muddati " : "Obuna ") + until + " gacha"
            : "Obuna muddati " +
              until +
              " da tugagan. Doska ishlaydi. Jonli dars va serverda saqlash uchun obunani uzaytiring."}
        </p>
        {account.contact && <p id="contact">Obuna uchun: {account.contact}</p>}
        <p id="telegramID" className="text-soft">
          Telegram ID: {user.telegram}
          {user.username && " (@" + user.username + ")"}
        </p>
        <p id="cloudState" role="status" className="text-sm text-soft">
          {cloudNote}
        </p>
      </div>
      <Button id="profileBooks" look="soft" onClick={openBooks}>
        Daftarlarim
      </Button>
      <Button id="logout" look="line" disabled={leaving} onClick={logout}>
        <LogOut size={18} /> Hisobdan chiqish
      </Button>
    </>
  );
}

function Thumb({ page }: { page: Page }) {
  const node = useRef<HTMLSpanElement>(null);
  // Only what is seen is drawn: a textbook may have hundreds of pages.
  useEffect(() => {
    let free: (() => void) | null = null;
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || free) return;
      free = thumbnail(node.current!, page);
      watch.disconnect();
    });
    watch.observe(node.current!);
    return () => {
      watch.disconnect();
      free?.();
    };
  }, [page]);
  return page.model ? (
    <span className="grid size-full place-items-center text-xl font-semibold text-blue">3D</span>
  ) : (
    <span
      ref={node}
      className="block size-full *:absolute *:inset-0 *:size-full [&>img]:object-contain"
    />
  );
}
export function Organizer() {
  useUI((s) => s.pagesChanged);
  const place = useUI((s) => s.place),
    [at, setAt] = useState(ui.state.pageNo),
    i = Math.min(at, pages.length - 1),
    list = useRef<HTMLDivElement>(null),
    drag = useRef(-1);
  useEffect(() => {
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  }, [i]);
  function move(from: number, to: number) {
    if (to < 0 || to >= pages.length) return;
    movePage(from, to);
    setAt(to);
  }
  function open(n: number) {
    changePage(n);
    ui.close("organizer");
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button id="importBtn" look="solid" size="sm" onClick={() => pickFiles(false, i)}>
          <FilePlus2 size={17} /> Fayl qo‘shish
        </Button>
        <Button
          id="insertBlank"
          look="line"
          size="sm"
          onClick={() => {
            insertBlank(i);
            setAt(ui.state.pageNo);
          }}
        >
          <Plus size={17} /> Bo‘sh varaq
        </Button>
        <Choice
          id="place"
          label="Qayerga qo‘shish"
          className="h-9 text-sm"
          value={place}
          onChange={(place) => ui.set({ place })}
          items={[
            ["end", "Oxiriga"],
            ["after", "Tanlangan betdan keyin"],
            ["before", "Tanlangan betdan oldin"],
          ]}
        />
        <Button
          id="export"
          size="sm"
          className="ml-auto max-sm:ml-0"
          onClick={() => {
            ui.close();
            exportPDF();
          }}
        >
          <FileDown size={17} /> PDF saqlash
        </Button>
      </div>
      <div
        ref={list}
        id="sheetList"
        className="-mx-2 grid min-h-40 grid-cols-[repeat(auto-fill,minmax(140px,1fr))] content-start gap-1 overflow-y-auto max-sm:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]"
      >
        {pages.map((a, n) => (
          <button
            key={a.pid ?? n}
            aria-pressed={n === i}
            title={a.name}
            draggable
            onClick={() => setAt(n)}
            onDoubleClick={() => open(n)}
            onDragStart={(e) => {
              drag.current = n;
              setAt(n);
              e.dataTransfer.setData("text/plain", String(n));
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (drag.current >= 0) move(drag.current, n);
            }}
            className="flex flex-col items-center justify-end gap-2 rounded-2xl p-2.5 aria-pressed:bg-wash"
          >
            <span
              className={cn(
                "relative max-h-36 w-full overflow-hidden rounded border border-line bg-white",
                n === i && "border-blue ring-1 ring-blue",
              )}
              style={{
                aspectRatio: 1600 / (a.h || 900),
                width: (a.h || 900) > 1600 ? (144 * 1600) / a.h! : undefined,
              }}
            >
              <Thumb page={a} />
            </span>
            <span className={cn("max-w-full truncate text-[13px]", n === i ? "text-blue" : "text-soft")}>
              <b className="font-semibold tabular-nums">{n + 1}</b> {a.name}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-line pt-4">
        <IconButton
          id="backPage"
          icon={ArrowLeft}
          label="Oldinga surish"
          disabled={i === 0}
          onClick={() => move(i, i - 1)}
        />
        <IconButton
          id="forwardPage"
          icon={ArrowRight}
          label="Keyinga surish"
          disabled={i === pages.length - 1}
          onClick={() => move(i, i + 1)}
        />
        <Button
          id="duplicate"
          size="sm"
          onClick={() => {
            copyPage(i);
            setAt(i + 1);
          }}
        >
          <Copy size={17} /> Nusxa
        </Button>
        <Button id="removePage" size="sm" className="text-[#bb2733]" onClick={() => deletePage(i)}>
          <Trash2 size={17} /> O‘chirish
        </Button>
        <Button id="openPage" look="solid" className="ml-auto" onClick={() => open(i)}>
          {i + 1}-betni ochish
        </Button>
      </div>
    </>
  );
}
