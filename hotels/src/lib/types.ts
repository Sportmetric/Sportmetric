export const STATUSES = ["new", "contacted", "quote_sent", "won", "lost"] as const;
export type Status = (typeof STATUSES)[number];

export type Lead = {
  id: string;
  created_at: string;
  updated_at: string;
  kind: "quote" | "demo";
  status: Status;
  lang: string | null;
  hotel_name: string;
  country: string | null;
  city: string | null;
  rooms: number | null;
  contact_name: string;
  contact_role: string | null;
  email: string;
  phone: string | null;
  quantity: number | null;
  duration: string | null;
  branding: string | null;
  comments: string | null;
  demo_at: string | null;
  demo_timezone: string | null;
  notes: string | null;
};

export type NewLead = Omit<Lead, "id" | "created_at" | "updated_at" | "status" | "notes">;
