/** All integrations. To add one: create a file in this folder and list it here. */
import { gmail } from "./gmail";
import { instagram } from "./instagram";
import { skroutz } from "./skroutz";
import { tiktok } from "./tiktok";

export const ADAPTERS = [skroutz, gmail, instagram, tiktok];
