// Shared parts of the interface: Radix behaviour with our own look.
import { cva, type VariantProps } from "class-variance-authority";
import { Check, ChevronDown, X, type LucideIcon } from "lucide-react";
import {
  Dialog as D,
  Popover as P,
  Select as S,
  Slider as SL,
  Switch as SW,
  ToggleGroup as T,
  Tooltip as TT,
} from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export { cn } from "./cn";
export { useUI } from "./store";

const button = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition-colors select-none disabled:opacity-35 [&_svg]:shrink-0",
  {
    variants: {
      look: {
        quiet: "text-ink hover:bg-wash data-[on=true]:bg-wash data-[on=true]:text-blue",
        solid: "bg-blue text-white hover:bg-blue-dark",
        soft: "bg-wash text-blue hover:bg-[#dbe5ff]",
        line: "border border-line bg-white hover:border-blue/50 hover:bg-wash",
        danger: "bg-[#fdecee] text-[#bb2733] hover:bg-[#fadadd]",
      },
      size: {
        md: "h-11 px-4 text-[15px]",
        sm: "h-9 px-3 text-sm",
        icon: "size-10",
        tool: "size-10 @max-[1010px]:size-9 @max-[640px]:size-[34px]",
      },
    },
    defaultVariants: { look: "quiet", size: "md" },
  },
);
type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof button> & { on?: boolean };
export function Button({ look, size, on, className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      data-on={on}
      aria-pressed={on}
      className={cn(button({ look, size }), className)}
      {...rest}
    />
  );
}
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <TT.Root>
      <TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal>
        <TT.Content
          sideOffset={6}
          collisionPadding={8}
          className="z-60 max-w-64 rounded-lg bg-ink px-2.5 py-1.5 text-[13px] text-white"
        >
          {text}
        </TT.Content>
      </TT.Portal>
    </TT.Root>
  );
}
export const TipProvider = TT.Provider;
// A button with only an icon. The label is its tooltip and its accessible name.
export function IconButton({
  icon: Icon,
  label,
  stroke = 1.9,
  size = "icon",
  ...rest
}: ButtonProps & { icon: LucideIcon; label: string; stroke?: number }) {
  return (
    <Tip text={label}>
      <Button size={size} aria-label={label} {...rest}>
        <Icon size={20} strokeWidth={stroke} />
      </Button>
    </Tip>
  );
}

const overlay = "fixed inset-0 z-40 bg-ink/35 animate-[fade-in_.15s]";
export function Window({
  open,
  onClose,
  title,
  note,
  wide,
  side,
  locked,
  children,
  id,
  top,
}: {
  open: boolean;
  onClose?: () => void;
  title: string;
  note?: ReactNode;
  wide?: boolean;
  side?: boolean;
  locked?: boolean;
  children?: ReactNode;
  id?: string;
  top?: boolean;
}) {
  return (
    <D.Root open={open} onOpenChange={(o) => !o && !locked && onClose?.()}>
      <D.Portal>
        <D.Overlay className={cn(overlay, top && "z-50")} />
        <D.Content
          id={id}
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => locked && e.preventDefault()}
          className={cn(
            "fixed z-40 flex flex-col bg-white shadow-window outline-none",
            top && "z-50",
            side
              ? "inset-y-0 right-0 w-[min(400px,100vw)] animate-[sheet-in_.22s_cubic-bezier(.2,.8,.2,1)]"
              : "inset-0 m-auto h-fit max-h-[min(92dvh,820px)] w-[min(430px,94vw)] rounded-3xl animate-[window-in_.18s_ease-out]",
            wide && "w-[min(900px,96vw)]",
          )}
        >
          <div className="flex items-start gap-3 px-6 pt-5 pb-3 max-sm:px-4">
            <div className="min-w-0 flex-1">
              <D.Title className="text-xl leading-tight font-semibold tracking-tight text-balance break-words">
                {title}
              </D.Title>
              {note && <div className="mt-1 text-sm text-soft">{note}</div>}
            </div>
            {!locked && (
              <D.Close asChild>
                <Button size="icon" aria-label="Yopish" className="-mt-1.5 -mr-2 text-soft">
                  <X size={20} />
                </Button>
              </D.Close>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pt-1 pb-6 max-sm:px-4">
            {children}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Choice({
  value,
  onChange,
  items,
  label,
  id,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  items: [string, string][];
  label: string;
  id?: string;
  className?: string;
}) {
  return (
    <S.Root value={value} onValueChange={onChange}>
      <S.Trigger
        id={id}
        aria-label={label}
        className={cn(
          "flex h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-white pr-3 pl-3.5 text-left text-[15px] transition-colors hover:border-blue/50 data-[state=open]:border-blue",
          className,
        )}
      >
        <span className="truncate">
          <S.Value />
        </span>
        <S.Icon>
          <ChevronDown size={18} className="text-soft" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          collisionPadding={8}
          className="z-60 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) animate-[pop-in_.12s_ease-out] overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-window"
        >
          <S.Viewport>
            {items.map(([v, text]) => (
              <S.Item
                key={v}
                value={v}
                className="flex h-10 cursor-pointer items-center justify-between gap-5 rounded-xl px-3 text-[15px] outline-none select-none data-highlighted:bg-wash data-[state=checked]:font-medium data-[state=checked]:text-blue"
              >
                <S.ItemText>{text}</S.ItemText>
                <S.ItemIndicator>
                  <Check size={17} />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
// Two to four options that are all visible.
export function Segments({
  value,
  onChange,
  items,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  items: [string, ReactNode][];
  label: string;
}) {
  return (
    <T.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label={label}
      className="flex gap-1 rounded-2xl bg-desk/70 p-1"
    >
      {items.map(([v, text]) => (
        <T.Item
          key={v}
          value={v}
          data-value={v}
          className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-2 text-sm font-medium text-soft transition-colors data-[state=on]:bg-white data-[state=on]:text-blue data-[state=on]:shadow-[0_1px_4px_#16233f24]"
        >
          {text}
        </T.Item>
      ))}
    </T.Root>
  );
}
export function Toggle({
  label,
  note,
  on,
  onChange,
  id,
}: {
  label: string;
  note?: string;
  on: boolean;
  onChange: (on: boolean) => void;
  id?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        {label}
        {note && <span className="block text-[13px] text-soft">{note}</span>}
      </span>
      <SW.Root
        id={id}
        checked={on}
        onCheckedChange={onChange}
        className="h-7 w-12 shrink-0 rounded-full bg-[#c3cddf] p-0.5 transition-colors data-[state=checked]:bg-blue"
      >
        <SW.Thumb className="block size-6 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-5" />
      </SW.Root>
    </label>
  );
}
export function Slide({
  value,
  onChange,
  onDone,
  min,
  max,
  step = 1,
  label,
  id,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  onDone?: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  id?: string;
  disabled?: boolean;
}) {
  return (
    <SL.Root
      id={id}
      value={[value]}
      onValueChange={([v]) => onChange(v)}
      onValueCommit={([v]) => onDone?.(v)}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      className="relative flex h-9 w-full min-w-0 touch-none items-center data-disabled:opacity-40"
    >
      <SL.Track className="relative h-1.5 grow rounded-full bg-line">
        <SL.Range className="absolute h-full rounded-full bg-blue" />
      </SL.Track>
      <SL.Thumb
        aria-label={label}
        className="block size-6 rounded-full border-2 border-blue bg-white shadow-sm"
      />
    </SL.Root>
  );
}
export function Pop({
  trigger,
  children,
  side = "bottom",
}: {
  trigger: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom";
}) {
  return (
    <P.Root>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content
          side={side}
          sideOffset={8}
          collisionPadding={8}
          className="z-30 origin-(--radix-popover-content-transform-origin) animate-[pop-in_.12s_ease-out] rounded-2xl border border-line bg-white p-2 shadow-window"
        >
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
export const PopClose = P.Close;
export const Field = (p: ComponentProps<"input">) => (
  <input
    {...p}
    className={cn(
      "h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3.5 text-base outline-none placeholder:text-soft/70 focus:border-blue disabled:bg-desk/50",
      p.className,
    )}
  />
);
export const Label = ({ text, children }: { text: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-sm font-medium text-soft">{text}</span>
    {children}
  </div>
);
