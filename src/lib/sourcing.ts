// Sourcing requests: products a customer looks for that are not in the catalog.
export type SourcingStatus = "draft" | "open" | "in_progress" | "offered" | "closed";

export const SOURCING_STATUS: Record<SourcingStatus, { label: string; tag: string; hint: string }> = {
  draft: { label: "To confirm", tag: "tag-attention", hint: "Prepared by Bionostix. Please check and confirm." },
  open: { label: "Published", tag: "tag-success", hint: "Verified sellers in this category see your request (without your company name). You get an email as soon as a matching listing is published." },
  in_progress: { label: "Searching", tag: "tag-info", hint: "Published, and Bionostix is also asking manufacturers for you." },
  offered: { label: "Offer available", tag: "tag-success", hint: "See our message below." },
  closed: { label: "Closed", tag: "tag-neutral", hint: "This request is closed." },
};

export type SourcingRequest = {
  id: string;
  number: string;
  product: string;
  details: string | null;
  quantity: string | null;
  target_price: string | null;
  needed_by: string | null;
  delivery_country: string;
  status: SourcingStatus;
  reply: string | null;
  created_at: string;
  updated_at: string;
};
