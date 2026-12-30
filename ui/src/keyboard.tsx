import { ArrowLeft, ArrowRight, Delete } from "lucide-react";
import { useState } from "react";
import { Button } from "./kit";

// label, what is typed, how far the caret steps back into it.
type Key = [string, string?, number?];
const call = (name: string): Key => [name, name + "()", 1];
const tabs: Record<string, Key[][]> = {
  "123": [
    [["x"], ["a"], ["b"], ["7"], ["8"], ["9"], ["÷", "/"]],
    [["x²", "^2"], ["xⁿ", "^"], ["√", "sqrt()", 1], ["4"], ["5"], ["6"], ["×", "*"]],
    [["("], [")"], ["|x|", "||", 1], ["1"], ["2"], ["3"], ["−", "-"]],
    [["π", "pi"], ["k"], ["c"], ["0"], [",", "."], ["^"], ["+"]],
  ],
  "sin log": [
    [call("sin"), call("cos"), call("tg"), call("ctg")],
    [call("lg"), call("ln"), ["logₐ", "log_"], ["e"]],
    [["x³", "^3"], ["∛", "root_3()", 1], ["ⁿ√", "root_"], ["π", "pi"]],
    [["x"], ["("], [")"], ["^"]],
  ],
  "Yana": [
    [call("arcsin"), call("arccos")],
    [call("arctg"), call("arcctg")],
    [call("sec"), call("cosec")],
    [call("arcsec"), call("arccosec")],
    [["x"], ["m"], ["n"], [")"]],
  ],
};
const rules = [
  ["x^2, x^3, x^5", "daraja"],
  ["sqrt(x), root_3(x)", "kvadrat va n-darajali ildiz"],
  ["|x - 1|", "modul"],
  ["2x, ab, 3(x+1)", "ko‘paytirish belgisiz ham bo‘ladi"],
  ["x/(x-1)", "kasr: maxraj qavsda"],
  ["sin 2x, tg(x), ctg(x)", "trigonometriya (radianda)"],
  ["lg x, ln x, log_2(x)", "logarifmlar"],
  ["kx + b", "x dan boshqa harfga surgich chiqadi"],
];
// A whole function is deleted at once: "sin(" goes with one press.
const word = /(arc(sin|cos|cosec|ctg|tg|sec)|sqrt|root_\d*|log_\d*|cosec|sin|cos|ctg|tg|lg|ln|sec|pi)\(?$/;

export function MathKeyboard({ field, value, write, done }: { field: string; value: string; write: (v: string) => void; done: () => void }) {
  const [tab, setTab] = useState("123");
  const [help, setHelp] = useState(false);
  const input = () => document.querySelector<HTMLInputElement>(field);
  // The field keeps the caret: keys never take it away.
  const place = (text: string, at: number) => {
    write(text);
    requestAnimationFrame(() => {
      input()?.focus();
      input()?.setSelectionRange(at, at);
    });
  };
  const span = () => [input()?.selectionStart ?? value.length, input()?.selectionEnd ?? value.length];
  const type = ([label, text = label, back = 0]: Key) => {
    const [a, b] = span();
    if (value.length + text.length > 100) return;
    place(value.slice(0, a) + text + value.slice(b), a + text.length - back);
  };
  const erase = () => {
    let [a, b] = span();
    if (a === b) a -= value.slice(0, a).match(word)?.[0].length ?? 1;
    a = Math.max(0, a);
    // Empty brackets go together.
    if (value.slice(a, b).endsWith("(") && value[b] === ")") b++;
    place(value.slice(0, a) + value.slice(b), a);
  };
  const move = (by: number) => {
    const at = Math.max(0, Math.min(value.length, span()[0] + by));
    place(value, at);
  };
  return (
    <div id="mathKeyboard" onPointerDown={(e) => e.preventDefault()} className="flex flex-col gap-1 border-t border-line pt-2">
      <div className="flex gap-1">
        {Object.keys(tabs).map((name) => (
          <Button key={name} data-tab={name} size="sm" className="h-8 flex-1 px-1" on={tab === name && !help} onClick={() => { setTab(name); setHelp(false); }}>
            {name}
          </Button>
        ))}
        <Button id="rules" size="sm" className="h-8 flex-1 px-1" on={help} onClick={() => setHelp(!help)}>Qoida</Button>
      </div>
      {help ? (
        <ul className="max-h-40 overflow-y-auto text-sm">
          {rules.map(([code, about]) => (
            <li key={code} className="border-b border-line/70 py-1">
              <code>{code}</code>
              <span className="block text-xs text-soft">{about}</span>
            </li>
          ))}
        </ul>
      ) : (
        tabs[tab].map((row, i) => (
          <div key={i} className="flex gap-1">
            {row.map((k) => (
              <Button key={k[0]} data-key={k[0]} look={/^[0-9,÷×−+^]$/.test(k[0]) ? "line" : "soft"} className="h-10 min-w-0 flex-1 rounded-lg px-0 text-[15px] [@media(max-height:600px)]:h-8" onClick={() => type(k)}>
                {k[0]}
              </Button>
            ))}
          </div>
        ))
      )}
      <div className="flex items-center gap-1">
        <Button size="icon" aria-label="Chapga" onClick={() => move(-1)}><ArrowLeft size={18} /></Button>
        <Button size="icon" aria-label="O‘ngga" onClick={() => move(1)}><ArrowRight size={18} /></Button>
        <Button id="erase" size="icon" aria-label="O‘chirish" onClick={erase}><Delete size={18} /></Button>
        <span className="flex-1" />
        <Button id="keysDone" size="sm" look="solid" onClick={done}>Tayyor</Button>
      </div>
    </div>
  );
}
