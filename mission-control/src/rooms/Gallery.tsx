/** Hidden page (#/gallery) that shows every sprite large, to check or redraw the art. */
import { PixelArt } from "../components/PixelArt";
import { Panel } from "../components/ui";
import { LOOKS, crewFrames } from "../station/characters";
import { CrewSprite } from "../station/Crew";
import * as S from "../station/sprites";

export function Gallery() {
  return (
    <div className="space-y-4">
      <Panel title="Crew">
        <div className="flex flex-wrap gap-8">
          {Object.entries(LOOKS).map(([id, look]) => {
            const f = crewFrames(look);
            return (
              <div key={id} className="text-center">
                <div className="mb-2 font-pixel text-[9px] text-dim">{id}</div>
                <div className="flex items-end gap-2">
                  {[...f.walk, ...f.work, f.idle[0]].map((fr, i) => (
                    <PixelArt key={i} sprite={fr} scale={4} />
                  ))}
                  <CrewSprite who={id} pose="walk" scale={4} />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Props">
        <div className="flex flex-wrap items-end gap-6">
          {Object.entries(S).map(([name, v]) => {
            const sprite = typeof v === "function" ? (v as (c: string) => S.Sprite)("#FF4FD8") : (v as S.Sprite);
            if (!sprite || !("rows" in sprite)) return null;
            return (
              <div key={name} className="text-center">
                <PixelArt sprite={sprite} scale={4} />
                <div className="mt-1 font-pixel text-[7px] text-dim">{name}</div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
