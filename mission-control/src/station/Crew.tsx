import { PixelArt } from "../components/PixelArt";
import { crewSprite } from "./sprites";

/** An animated crew member. "walk" paces across the room, "work" bobs in place, "wait" shows a "!" bubble. */
export function CrewMember({ color, hair, mode, scale = 3, from = "8%", to = "70%", dur = 10, label }: { color: string; hair?: string; mode: "walk" | "work" | "wait"; scale?: number; from?: string; to?: string; dur?: number; label?: string }) {
  const [a, b] = crewSprite(color, hair);
  const body =
    mode === "walk" ? (
      <div className="flip relative" style={{ animationDuration: `${dur * 2}s` }}>
        <PixelArt sprite={a} scale={scale} className="frame-a" />
        <PixelArt sprite={b} scale={scale} className="frame-b absolute left-0 top-0" />
      </div>
    ) : (
      <div className={mode === "work" ? "bob" : ""}>
        <PixelArt sprite={a} scale={scale} />
      </div>
    );
  return (
    <div
      className={mode === "walk" ? "walker" : "absolute z-[3]"}
      style={mode === "walk" ? ({ "--from": from, "--to": to, "--dur": `${dur}s` } as React.CSSProperties) : { left: from, bottom: 14 }}
      title={label}
    >
      {mode === "wait" && <div className="blink absolute -top-5 left-1/2 -translate-x-1/2 bg-amber px-1 font-pixel text-[9px] text-navy">!</div>}
      {mode === "work" && <div className="absolute -top-4 left-1/2 -translate-x-1/2 font-pixel text-[8px] text-teal blink">···</div>}
      {body}
    </div>
  );
}
