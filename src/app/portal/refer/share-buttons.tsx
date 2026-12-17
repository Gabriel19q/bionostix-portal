"use client";

import { useState } from "react";

// Ways to send the personal referral link (17.12.2026): copy, WhatsApp, email, LinkedIn
export function ShareButtons({ link, company }: { link: string; company: string }) {
  const [copied, setCopied] = useState(false);
  const message =
    `Hello, ${company} uses the Bionostix Germany partner portal, a B2B marketplace for pharmaceutical and ` +
    `healthcare products for licensed wholesalers, importers and manufacturers. I think it could be useful for you as well. ` +
    `You can request access here: ${link}`;
  const subject = "Invitation to the Bionostix Germany partner portal";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy your referral link:", link);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-stretch gap-2">
        <input readOnly aria-label="Your referral link" className="input min-w-0 flex-1 font-mono text-sm" value={link}
          onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn-primary" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <a className="btn-secondary" target="_blank" rel="noopener noreferrer"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}>WhatsApp</a>
        <a className="btn-secondary" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}>Email</a>
        <a className="btn-secondary" target="_blank" rel="noopener noreferrer"
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`}>LinkedIn</a>
      </div>
    </div>
  );
}
