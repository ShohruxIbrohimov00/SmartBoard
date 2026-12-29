import { Copy } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Choice, Field, Label, Segments, Slide, useUI } from "./kit";

export function CopyRow({ link, id }: { link: string; id: string }) {
  const [done, setDone] = useState(false),
    field = useRef<HTMLInputElement>(null);
  return (
    <div className="flex gap-2">
      <Field ref={field} id={id} readOnly value={link} aria-label="Havola" className="text-sm" />
      <Button
        look="solid"
        className="h-12"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setDone(true);
          } catch {
            field.current!.select();
          }
        }}
      >
        <Copy size={18} />
        {done ? "Nusxalandi" : "Nusxalash"}
      </Button>
    </div>
  );
}
export function CameraWindow() {
  const cam = useUI((s) => s.cam),
    devices = useUI((s) => s.devices),
    device = useUI((s) => s.device),
    quality = useUI((s) => s.quality),
    status = useUI((s) => s.camStatus),
    busy = useUI((s) => s.camBusy);
  return (
    <>
      <Label text="Kamera">
        <Choice
          id="devices"
          label="Kamera"
          value={device || "main"}
          onChange={chooseCamera}
          items={
            devices.length
              ? devices.map((d) => [d.id || "main", d.name])
              : [["main", "Asosiy kamera"]]
          }
        />
      </Label>
      <Segments
        label="Joylashuvi"
        value={cam.mode}
        onChange={(mode) => changeCamera({ mode })}
        items={[
          ["float", "Doska ustida"],
          ["side", "O‘ng panelda"],
        ]}
      />
      {cam.mode === "float" ? (
        <>
          <Segments
            label="Shakli"
            value={cam.round ? "round" : "box"}
            onChange={(v) => changeCamera({ round: v === "round" })}
            items={[
              ["round", "Dumaloq"],
              ["box", "To‘rtburchak"],
            ]}
          />
          <Label text="O‘lchami">
            <Slide
              id="camSize"
              label="Kamera o‘lchami"
              min={14}
              max={40}
              value={cam.size}
              onChange={(size) => changeCamera({ size }, false)}
              onDone={(size) => changeCamera({ size })}
            />
          </Label>
          <p className="-mt-2 text-sm text-soft">Kamerani doska ustida istalgan joyga suring.</p>
        </>
      ) : (
        <Label text="Panel eni">
          <Slide
            id="railSize"
            label="Panel eni"
            min={19}
            max={45}
            value={cam.side}
            onChange={(side) => changeCamera({ side }, false)}
            onDone={(side) => changeCamera({ side })}
          />
        </Label>
      )}
      <Label text="Video sifati">
        <Choice
          id="quality"
          label="Video sifati"
          value={quality}
          onChange={chooseQuality}
          items={[
            ["2", "Avtomatik"],
            ["1", "Tejamkor"],
            ["0", "Eng past"],
          ]}
        />
      </Label>
      <Button
        id="camOn"
        look={cam.on ? "danger" : "solid"}
        className="h-12"
        disabled={busy}
        onClick={pressCamera}
      >
        {cam.on ? "Kamerani o‘chirish" : "Kamerani yoqish"}
      </Button>
      <p id="camStatus" role="status" className="text-sm text-soft">
        {status}
      </p>
    </>
  );
}
