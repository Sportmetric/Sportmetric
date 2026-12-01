import { PixelArt } from "../components/PixelArt";
import { Panel } from "../components/ui";
import { CrewMember } from "../station/Crew";
import * as S from "../station/sprites";
import type { ShellState } from "../shell/types";

export function ChillBar(_: { state: ShellState | null }) {
  return (
    <Panel color="#FF5470">
      <div className="room relative mx-auto h-[360px] max-w-3xl cursor-default" style={{ "--c": "#FF5470" } as React.CSSProperties}>
        <div className="ceiling">
          <span className="light" style={{ left: "25%" }} />
          <span className="light" style={{ left: "75%" }} />
        </div>
        <div className="absolute left-1/2 top-8 z-[6] -translate-x-1/2 -rotate-3 border-4 border-red bg-black/40 px-4 py-3 text-center font-pixel text-[14px] text-red glow-text sm:text-[20px]">
          <span className="blink-slow">COMING SOON</span>
        </div>
        <p className="absolute left-1/2 top-[104px] z-[6] w-[90%] -translate-x-1/2 text-center text-[12px] text-dim">A place for the crew to hang out. Ideas: team goals, wins wall, a Friday recap.</p>
        <div className="absolute bottom-[160px] right-[6%] z-[1] hidden sm:block">
          <PixelArt sprite={S.bottles} scale={4} />
        </div>
        <div className="bob absolute bottom-[20px] left-[18%] z-[1]">
          <PixelArt sprite={S.bot("#FF5470")} scale={4} />
        </div>
        <div className="absolute bottom-[20px] left-[4%] z-[3]">
          <PixelArt sprite={S.barCounter} scale={4} />
        </div>
        <div className="absolute bottom-[52px] left-[10%] z-[4]">
          <PixelArt sprite={S.glass("#FF4FD8")} scale={4} />
        </div>
        <div className="absolute bottom-[52px] left-[20%] z-[4]">
          <PixelArt sprite={S.glass("#3EF5C8")} scale={4} />
        </div>
        {["8%", "24%", "40%"].map((l) => (
          <div key={l} className="absolute bottom-[20px] z-[5]" style={{ left: l }}>
            <PixelArt sprite={S.stool} scale={4} />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 z-[4]">
          <CrewMember who="diplomat" mode="walk" from="58%" to="80%" dur={7} scale={3} />
        </div>
        <div className="floor" />
      </div>
    </Panel>
  );
}
