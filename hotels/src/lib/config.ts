/** Settings read from environment variables (set them in Vercel → Settings → Environment Variables). */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const CALENDLY_URL = process.env.NEXT_PUBLIC_CALENDLY_URL || "";
export const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "info@innoware.gr";
export const CONTACT_EMAIL = "info@innoware.gr";
