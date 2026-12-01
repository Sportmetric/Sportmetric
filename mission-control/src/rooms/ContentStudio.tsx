import type { ShellState } from "../shell/types";
import { Empty, Panel } from "../components/ui";

export function ContentStudio(_: { state: ShellState | null }) {
  return (
    <Panel>
      <Empty>Under construction</Empty>
    </Panel>
  );
}
