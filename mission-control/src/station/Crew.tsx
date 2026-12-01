import { useEffect, useMemo, useState } from "react";
import { PixelArt } from "../components/PixelArt";
import { LOOKS, crewFrames, genericLook, type Pose } from "./characters";

const SPEED: Record<Pose, number> = { walk: 140, work: 260, idle: 700 };

/** Cycles through a character's frames. */
export function CrewSprite({ who, color, pose, scale = 3, flip = false }: { who?: string; color?: string; pose: Pose; scale?: number; flip?: boolean }) {
  const frames = useMemo(() => crewFrames(LOOKS[who ?? ""] ?? genericLook(color ?? "#FF4FD8"))[pose], [who, color, pose]);
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setI((n) => (n + 1) % frames.length), SPEED[pose]);
    return () => window.clearInterval(t);
  }, [frames.length, pose]);
  return <PixelArt sprite={frames[i % frames.length]} scale={scale} flip={flip} />;
}

/**
 * A crew member in a room. "walk" paces left and right, "work" types at a desk,
 * "wait" stands with a "!" bubble (drafts are waiting for you).
 */
export function CrewMember({
  who,
  color,
  mode,
  scale = 3,
  from = "8%",
  to = "70%",
  dur = 10,
  label,
}: {
  who?: string;
  color?: string;
  mode: "walk" | "work" | "wait";
  scale?: number;
  from?: string;
  to?: string;
  dur?: number;
  label?: string;
}) {
  if (mode === "walk")
    return (
      <div className="walker" style={{ "--from": from, "--to": to, "--dur": `${dur}s` } as React.CSSProperties} title={label}>
        <div className="flip" style={{ animationDuration: `${dur * 2}s` }}>
          <CrewSprite who={who} color={color} pose="walk" scale={scale} />
        </div>
        <Shadow scale={scale} />
      </div>
    );
  return (
    <div className="absolute z-[3]" style={{ left: from, bottom: 14 }} title={label}>
      {mode === "wait" && (
        <div className="float absolute -top-6 left-1/2 -translate-x-1/2 border-2 border-[#140a26] bg-amber px-1.5 py-0.5 font-pixel text-[10px] text-navy" style={{ boxShadow: "0 0 10px #FFB347" }}>
          !
        </div>
      )}
      {mode === "work" && <div className="blink absolute -top-4 left-1/2 -translate-x-1/2 font-pixel text-[8px] text-teal">···</div>}
      <CrewSprite who={who} color={color} pose={mode === "work" ? "work" : "idle"} scale={scale} />
      <Shadow scale={scale} />
    </div>
  );
}

const Shadow = ({ scale }: { scale: number }) => <div className="mx-auto -mt-[3px] h-[4px] rounded-[50%] bg-black/50" style={{ width: scale * 12 }} />;
