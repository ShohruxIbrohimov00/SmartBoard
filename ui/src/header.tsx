import {
  ChevronDown,
  Eye,
  LibraryBig,
  Link2,
  Maximize,
  Settings2,
} from "lucide-react";
import { Button, cn, IconButton, Tip, useUI } from "./kit";

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2c53e0" />
      <path
        d="M7 21L18 8l-5 13 9-10-3 11 6-5"
        stroke="white"
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
function Status() {
  const { text, live } = useUI((s) => s.status),
    time = useUI((s) => s.time);
  return (
    <span
      id="status"
      role="status"
      className={cn(
        "flex items-center gap-1.5 truncate text-[13px] tabular-nums",
        live ? "font-medium text-live" : "text-soft",
      )}
    >
      <i className="size-2 shrink-0 rounded-full bg-current" />
      <span className="truncate">
        {text}
        {time && <time className="ml-1.5 max-sm:hidden">{time}</time>}
      </span>
    </span>
  );
}
function Account() {
  const account = useUI((s) => s.account);
  if (!account?.accounts) return null;
  const name = account.user?.name;
  return name ? (
    <Tip text={name}>
      <button
        id="accountButton"
        aria-label={"Hisob: " + name}
        onClick={() => openAccount()}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-white uppercase"
      >
        {[...name][0]}
      </button>
    </Tip>
  ) : (
    <Button id="accountButton" size="sm" look="line" onClick={() => openAccount()}>
      Kirish
    </Button>
  );
}
export function Header() {
  const title = useUI((s) => s.bookTitle),
    user = useUI((s) => s.account?.user),
    saved = useUI((s) => s.saved),
    label = useUI((s) => s.inviteLabel),
    inviting = useUI((s) => s.inviting);
  return (
    <header className="flex h-14 items-center gap-1.5 border-b border-line bg-white px-4 max-sm:h-12 max-sm:gap-1 max-sm:px-2 [@media(max-height:550px)]:h-11">
      <Logo />
      <div className="ml-1.5 flex min-w-0 flex-col justify-center leading-tight">
        {user ? (
          <button
            id="bookTitle"
            onClick={openBooks}
            title="Daftarlarim"
            className="flex min-w-0 items-center gap-1 text-left font-semibold tracking-tight hover:text-blue"
          >
            <span className="truncate">{title || "Yangi daftar"}</span>
            <ChevronDown size={16} className="shrink-0 text-soft" />
          </button>
        ) : (
          <b className="truncate font-semibold tracking-tight">SmartBoard</b>
        )}
        <Status />
      </div>
      <div className="flex-1" />
      {saved.text && (
        <span
          id="savedLocal"
          role="status"
          className={cn("mr-1 text-xs font-medium", saved.error ? "text-[#bb2733]" : "text-live")}
        >
          {saved.text}
        </span>
      )}
      {user && (
        <IconButton
          id="myBooks"
          className="max-sm:hidden"
          icon={LibraryBig}
          label="Daftarlarim"
          onClick={openBooks}
        />
      )}
      <IconButton
        id="see"
        icon={Eye}
        label="O‘quvchi ko‘rinishi. Qaytish uchun doskaga teging"
        onClick={togglePreview}
      />
      <IconButton
        id="full"
        className="max-[400px]:hidden"
        icon={Maximize}
        label="To‘liq ekran"
        onClick={toggleFullScreen}
      />
      <IconButton
        id="more"
        icon={Settings2}
        label="Sozlamalar"
        onClick={() => {
          finishSolid();
          ui.open("settings");
        }}
      />
      <Account />
      <Button
        id="invite"
        look="solid"
        className="ml-1 h-10 max-sm:px-3"
        disabled={inviting}
        onClick={() => begin()}
      >
        <Link2 size={19} className="max-sm:hidden" />
        <span>{label}</span>
      </Button>
    </header>
  );
}
