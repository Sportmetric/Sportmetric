"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, login, logout } from "@/lib/auth";
import { updateLead } from "@/lib/db";
import { STATUSES, type Status } from "@/lib/types";

export async function loginAction(_: unknown, form: FormData) {
  await new Promise((r) => setTimeout(r, 400)); // slows down password guessing
  const ok = await login(String(form.get("password") || ""));
  if (!ok) return { error: "Λάθος κωδικός." };
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin");
}

export async function setStatusAction(id: string, status: Status) {
  if (!(await isAdmin())) throw new Error("unauthorized");
  if (!STATUSES.includes(status)) throw new Error("bad status");
  await updateLead(id, { status });
  revalidatePath("/admin");
}

export async function setNotesAction(id: string, notes: string) {
  if (!(await isAdmin())) throw new Error("unauthorized");
  await updateLead(id, { notes: notes.slice(0, 10000) });
  revalidatePath("/admin");
}
