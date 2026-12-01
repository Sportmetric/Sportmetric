import { PixelArt } from "../components/PixelArt";
import { Panel } from "../components/ui";
import { CrewMember } from "../station/Crew";
import * as S from "../station/sprites";
import type { ShellState } from "../shell/types";

export function ChillBar(_: { state: ShellState | null }) {
  return (
    <Panel color="#FF5470">
      <div className="room relative mx-auto h-[320px] max-w-3xl cursor-default" style={{ "--c": "#FF5470" } as React.CSSProperties}>
        <div className="absolute left-1/2 top-10 z-[4] -translate-x-1/2 -rotate-3 border-4 border-red px-4 py-3 text-center font-pixel text-[14px] text-red glow-text sm:text-[20px]">
          <span className="blink">COMING SOON</span>
        </div>
        <p className="absolute left-1/2 top-[120px] z-[4] w-[90%] -translate-x-1/2 text-center text-[12px] text-dim">A place for the crew to hang out. Ideas: team goals, wins wall, a Friday recap.</p>
        <div className="absolute bottom-[18px] left-[10%]">
          <PixelArt sprite={S.bar} scale={6} />
        </div>
        <div className="absolute bottom-[54px] left-[16%]">
          <PixelArt sprite={S.glass("#FF4FD8")} scale={5} />
        </div>
        <div className="absolute bottom-[54px] left-[30%]">
          <PixelArt sprite={S.glass("#3EF5C8")} scale={5} />
        </div>
        <div className="bob absolute bottom-[18px] right-[8%]">
          <PixelArt sprite={S.bot("#FF5470")} scale={5} />
        </div>
        <CrewMember color="#FFB347" mode="walk" from="48%" to="62%" dur={6} scale={4} />
        <div className="floor" />
      </div>
    </Panel>
  );
}
