"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { adminEmails, sendEmail } from "@/lib/email";

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

// Customers change their address themselves (decision 02.12.2026); the country stays as approved
export async function updateAddressAction(formData: FormData) {
  const { supabase } = await getSession();
  const address = [
    `${text(formData.get("street"), 200)} ${text(formData.get("house_no"), 20)}`.trim(),
    text(formData.get("line2"), 200),
    `${text(formData.get("postal_code"), 20)} ${text(formData.get("city"), 100)}`.trim(),
  ].filter(Boolean).join(", ");
  const { error } = await supabase.rpc("update_my_company_address", { p_address: address });
  if (error) redirect(`/portal/company?tab=address&error=${encodeURIComponent("Please fill in the address.")}`);
  revalidatePath("/portal/company");
  redirect("/portal/company?tab=address&saved=1");
}

// After a licence upload: tell Bionostix so the new validity date gets checked and entered
export async function licenceUploadedAction(fileName: string) {
  const { account } = await getSession();
  if (!account?.company) return;
  await sendEmail({
    to: adminEmails(),
    subject: `New licence uploaded: ${account.company.name}`,
    text: `${account.company.name} uploaded a new licence (${fileName.slice(0, 120)}).\n\nPlease check it and enter the new validity date under Admin → Companies.`,
  });
  revalidatePath("/portal/company");
}
