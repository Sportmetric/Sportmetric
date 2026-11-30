import type { Metadata } from "next";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { listLeads, storageMode } from "@/lib/db";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { AdminBoard } from "@/components/admin/AdminBoard";

export const metadata: Metadata = { title: "Admin · Innometrics Hotels", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!adminConfigured()) {
    return (
      <main lang="el" className="grid min-h-screen place-items-center bg-sand-50 p-6">
        <p className="max-w-md text-center text-navy-900/70">
          Το admin δεν έχει ρυθμιστεί ακόμη. Προσθέστε τη μεταβλητή <b>ADMIN_PASSWORD</b> (βλ. README, Βήμα 5).
        </p>
      </main>
    );
  }
  if (!(await isAdmin())) return <AdminLogin />;

  let leads: Awaited<ReturnType<typeof listLeads>> = [];
  let error = "";
  try {
    leads = await listLeads();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return <AdminBoard leads={leads} error={error} mode={storageMode()} />;
}
