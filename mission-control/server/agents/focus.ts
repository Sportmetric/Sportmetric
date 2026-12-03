import { config } from "../../mission.config";

/** True when a product is in the focus list (mission.config.ts → focusModels). Empty list = every product. */
export const inFocus = (p: { model: string } | undefined) =>
  !!p && (!config.focusModels.length || config.focusModels.some((m) => p.model.toLowerCase().startsWith(m.toLowerCase())));
