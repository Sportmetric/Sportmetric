/** The crew. To add an agent: create a file like treasurer.ts, add it here and give it a schedule in mission.config.ts. */
import { analyst } from "./analyst";
import { diplomat } from "./diplomat";
import { prospector } from "./prospector";
import { quartermaster } from "./quartermaster";
import { storyteller } from "./storyteller";
import { treasurer } from "./treasurer";
import type { Agent } from "./types";

export const AGENTS: Agent[] = [treasurer, quartermaster, diplomat, prospector, storyteller, analyst];
export const agentById = (id: string) => AGENTS.find((a) => a.id === id);
