// Draft legal texts of the partner portal (02.12.2026), written as a basis for the lawyer (SPEC.md, "Vom Anwalt zu klären").
// Not yet in force: the pages show them with a "draft" notice. When the lawyer's final text arrives, replace the
// sections here and change LEGAL_VERSION in src/lib/legal.ts (users then accept the new version).
// Commission rates are never part of these texts: each seller's rate is agreed individually (SPEC.md, Provision individuell).
import { COMPANY } from "@/content/company";

export type LegalSection = { id?: string; title: string; paras: string[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

const OPERATOR = `${COMPANY.owner}, trading as “${COMPANY.name}”, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}`;

export const TERMS_OF_USE: LegalDoc = {
  title: "Terms of use",
  intro: "These terms apply to every company using the Bionostix Germany partner portal, as buyer, seller or both. " +
    "They include the confidentiality and non-circumvention agreement (sections 9 and 10).",
  sections: [
    { title: "1. Operator and scope", paras: [
      `The partner portal (“portal”) is operated by ${OPERATOR} (“Bionostix”).`,
      "The portal is a business-to-business marketplace for licensed pharmaceutical wholesalers, importers, manufacturers and " +
      "comparable companies in the fields of pharmaceuticals, in-vitro diagnostics, food supplements and health products. " +
      "It is not open to consumers. Each company using the portal is a “member”.",
      "Sellers additionally accept the seller terms, buyers the subscription terms. Terms of members that differ from these " +
      "terms do not apply, even if Bionostix does not object to them.",
    ] },
    { title: "2. Registration and verification", paras: [
      "Members register with true and complete information about the company, its sites and its licences, and keep this " +
      "information up to date, in particular expiry dates of licences.",
      "Bionostix checks each company and approves roles (buying, selling), product categories and sites separately. There is " +
      "no right to approval. Bionostix may ask for further documents and may suspend access if documents expire, information " +
      "turns out to be false or these terms are breached.",
      "Access data must be kept secret. Each member is responsible for the actions of its users.",
    ] },
    { title: "3. Role of Bionostix", paras: [
      "Bionostix provides the portal and checks members and their licences. Bionostix is not the seller or buyer of the " +
      "goods and does not become a party to contracts concluded between members.",
      "Sellers are solely responsible for their listings, the products, their quality, regulatory status and documents, and " +
      "for delivery. Buyers are solely responsible for payment and for the lawful import, storage, distribution and use of " +
      "the products in the delivery country and the final destination.",
      "Bionostix does not handle payments between members.",
    ] },
    { title: "4. Listings, requests and conclusion of contract", paras: [
      "Listings are a non-binding invitation to order. A buyer’s request for a listing is a binding offer to buy on the terms " +
      "shown, or at the price proposed by the buyer. The buyer can withdraw it until the seller answers.",
      "The seller answers the request in the portal by accepting it, declining it or making a counter-offer (for example a " +
      "different quantity or price). If the seller accepts, the contract is concluded directly between buyer and seller.",
      "A counter-offer rejects the buyer’s request and is a new binding offer of the seller to the buyer, on the terms of the " +
      "request as changed by the counter-offer. The seller is bound by it until the buyer answers it in the portal. The " +
      "contract is only concluded when the buyer accepts the counter-offer in the portal; if the buyer declines it, the " +
      "request ends without a contract.",
      "Exception: a listing a seller creates for a buyer’s search request is a binding offer to that buyer until its " +
      "“valid until” date, at the listed price and up to the listed quantity. When the buyer confirms it in the portal, " +
      "the contract is concluded at once.",
      "Details of delivery, payment and documents are agreed between buyer and seller. The seller issues the invoice.",
    ] },
    { title: "5. Anonymity and disclosure", paras: [
      "Until a contract is concluded, the seller is shown to buyers only by its seller number and country, and the buyer is " +
      "shown to the seller only by its country and verification details. Once the contract is concluded, both sides see each " +
      "other’s company details and the buyer’s licences.",
    ] },
    { title: "6. Search requests", paras: [
      "Buyers can publish search requests. Approved sellers of the category see them without the buyer’s company name, " +
      "including quantity, target price, delivery country and the buyer’s country. Buyers must not add their company name or " +
      "contact details to search requests.",
    ] },
    { title: "7. Obligations of all members", paras: [
      "Members comply with all laws applying to them, in particular on medicinal products, medical and in-vitro diagnostic " +
      "devices, good distribution practice, customs, export control and sanctions.",
      "Members only offer and buy products they may lawfully trade, and give true information on products, quantities, " +
      "delivery countries and final destinations.",
      "Members do not misuse the portal, in particular not to collect data about other members or to contact them for " +
      "business outside the portal (section 10).",
    ] },
    { title: "8. Fees", paras: [
      "Buyers pay a subscription fee under the subscription terms. Any further fees are agreed separately between Bionostix " +
      "and the member concerned and are confidential.",
    ] },
    { id: "confidentiality", title: "9. Confidentiality", paras: [
      "Members treat as strictly confidential all information they receive through the portal about other members and their " +
      "business, in particular identities, prices, terms, quantities, products and contacts (“confidential information”), " +
      "and use it only to conclude and perform contracts through the portal.",
      "This does not apply to information that was known to the recipient before, was developed independently, is or becomes " +
      "publicly available without a breach of this agreement, was received from a third party without confidentiality " +
      "obligation, or whose disclosure the disclosing member approved in writing.",
      "Members may pass confidential information to affiliated companies and advisers if they are bound by equivalent " +
      "confidentiality obligations. If a member is legally obliged to disclose confidential information, it informs the " +
      "member concerned promptly, where legally permitted.",
      "The obligation continues for three years after the end of the membership.",
    ] },
    { title: "10. Non-circumvention", paras: [
      "Members do not circumvent the portal: for 24 months after another member was first shown to them through the portal " +
      "(by search request, listing, request or contract), they do not conclude, directly or through third parties, contracts " +
      "on products of the categories of the portal with that member outside the portal. This also applies to companies " +
      "affiliated with the members.",
      "This does not apply if the member proves that it already had a business relationship with the other member before, and " +
      "informs Bionostix in writing within 14 days of the first contact through the portal.",
      "For each culpable breach, the breaching member pays Bionostix a contractual penalty of EUR 10,000. Each circumvented " +
      "contract or transaction counts as a separate breach; the defence of a continuing breach is excluded.",
      "Bionostix may claim a higher damage, in particular lost revenue from the circumvented business; the contractual penalty " +
      "is credited against it. The member may prove that Bionostix suffered no damage or a substantially lower damage.",
    ] },
    { title: "11. Availability and changes of the portal", paras: [
      "Bionostix aims for high availability but does not owe uninterrupted access. Bionostix may develop the portal further " +
      "and change functions, as long as this is reasonable for the members.",
    ] },
    { title: "12. Liability", paras: [
      "Bionostix is liable without limitation for intent and gross negligence, for injury to life, body or health, and under " +
      "the Product Liability Act. For slight negligence, Bionostix is only liable for breaches of essential obligations whose " +
      "fulfilment makes the proper use of the portal possible and on which members may rely, limited to the typical, " +
      "foreseeable damage. Otherwise, liability is excluded.",
      "Bionostix is not liable for the products, listings, payments or performance of contracts between members.",
    ] },
    { title: "13. Data protection", paras: [
      "Bionostix processes personal data according to its privacy policy. After a contract is concluded, the contact details " +
      "of buyer and seller are passed to the other side to perform the contract.",
    ] },
    { title: "14. Term, termination and changes to these terms", paras: [
      "The membership runs for an indefinite period. Each member can end it at any time with effect for the future; the " +
      "subscription terms apply to the subscription. Bionostix can end it with 30 days’ notice, or without notice for good " +
      "cause, in particular for serious breaches of sections 7, 9 or 10. Sections 9 and 10 continue to apply after the end.",
      "Bionostix may change these terms with effect for the future. Members are informed by e-mail and asked to accept the " +
      "new version at their next sign-in; without acceptance, the portal can no longer be used.",
    ] },
    { title: "15. Final provisions", paras: [
      "German law applies, excluding the UN Convention on Contracts for the International Sale of Goods (CISG). The exclusive " +
      "place of jurisdiction is Stuttgart, Germany, if the member is a merchant, a legal entity under public law or has no " +
      "general place of jurisdiction in Germany.",
      "If a provision is invalid, the remaining provisions stay valid.",
    ] },
  ],
};

export const SELLER_TERMS: LegalDoc = {
  title: "Seller terms",
  intro: "These terms apply in addition to the terms of use to every member approved for selling. " +
    "The commission rate is not part of these terms: it is agreed individually with each seller.",
  sections: [
    { title: "1. Seller access", paras: [
      "Bionostix approves selling per product category after checking the seller’s licences. Before approval, Bionostix and " +
      "the seller agree the commission rate (section 3). The seller confirms this rate in the portal before publishing the " +
      "first listing.",
    ] },
    { title: "2. Listings", paras: [
      "The seller only lists products it may lawfully sell and that are available in the listed quantity. Listings must be " +
      "true and complete, in particular product, strength, pack, expiry, packaging language, delivery terms and documents.",
      "The seller answers requests promptly. Listings are binding as described in the terms of use (section 4), in particular " +
      "listings created for a buyer’s search request.",
      "The seller is responsible for its listings and products. It indemnifies Bionostix against claims of third parties " +
      "arising from its listings or products, unless Bionostix is at fault.",
    ] },
    { title: "3. Commission", paras: [
      "For every contract concluded through the portal, the seller pays Bionostix the commission rate agreed individually " +
      "and confirmed in the portal, calculated on the net order value (price excluding VAT, multiplied by the quantity of the " +
      "concluded contract). This includes contracts concluded by acceptance of a counter-offer and by direct confirmation of " +
      "a listing made for a search request.",
      "The commission is also owed for further contracts the seller or its affiliated companies conclude, directly or through " +
      "third parties, within 24 months with a buyer first shown to it through the portal, also outside the portal.",
      "The commission becomes due when the contract is concluded. It remains owed if buyer and seller later cancel or do not " +
      "perform the contract, unless the seller proves that this was solely the buyer’s fault and that it received no payment.",
    ] },
    { title: "4. Invoice and payment", paras: [
      "Bionostix invoices the commission after the contract is concluded. The invoice is payable within 14 days by bank " +
      "transfer in euros to the account named on the invoice; bank charges on the seller’s side are borne by the seller. " +
      "Amounts in other currencies are converted at the exchange rate of the day of payment.",
    ] },
    { title: "5. Information and audit", paras: [
      "On request, the seller provides Bionostix with a written statement of the contracts concluded with buyers met through " +
      "the portal (date, buyer, products, quantities, net prices) and allows inspection of the underlying orders, invoices and " +
      "payment records. A shortfall revealed in this way is paid at once.",
    ] },
    { title: "6. Change of the commission rate", paras: [
      "Bionostix and the seller can agree a different rate. The new rate applies to contracts concluded after the seller has " +
      "confirmed it in the portal. Until then, the seller cannot publish new listings; existing listings remain active at the " +
      "previous rate.",
    ] },
    { title: "7. No further remuneration", paras: [
      "Beyond the commission, the seller owes no other fees. Bionostix does not owe the seller any expenses or remuneration.",
    ] },
    { title: "8. Term", paras: [
      "These terms apply as long as the seller is approved for selling. The commission for contracts concluded before the end, " +
      "and for contracts under section 3, second paragraph, remains owed after the end.",
    ] },
  ],
};

export const SUBSCRIPTION_TERMS: LegalDoc = {
  title: "Subscription terms for buyers",
  intro: "These terms apply in addition to the terms of use to every member approved for buying.",
  sections: [
    { title: "1. Subscription fee", paras: [
      "Access to the buying functions of the portal costs EUR 9.99 per period of 30 days, plus VAT where applicable " +
      "(German companies 19 %; EU companies with a VAT ID under the reverse charge procedure).",
    ] },
    { title: "2. Free period", paras: [
      "The first three months are free of charge. They begin when the first buying category is approved. The subscription " +
      "can be cancelled during the free period without any costs.",
    ] },
    { title: "3. Term and cancellation", paras: [
      "The subscription runs in periods of 30 days, counted from its conclusion (after the free period, from its end), and is " +
      "renewed automatically for a further 30 days unless it is cancelled.",
      "It can be cancelled at any time with effect from the end of the current 30-day period, in the portal or by e-mail to " +
      `${COMPANY.email}. Bionostix confirms the cancellation by e-mail.`,
      "Bionostix can cancel with 30 days’ notice to the end of a period, or without notice for good cause.",
    ] },
    { title: "4. Payment", paras: [
      "The fee is charged in advance at the start of each period to the credit card stored in the portal, through the payment " +
      "provider Mollie. There is no separate notice before a charge, also not at the end of the free period. Invoices are " +
      "provided electronically in the portal.",
    ] },
    { title: "5. Non-payment", paras: [
      "If a charge fails, Bionostix tries again. If the fee remains unpaid, access to the buying functions is blocked; the " +
      "obligation to pay continues, and each further period is invoiced until the subscription ends by regular cancellation. " +
      "Once the outstanding amounts are paid, access is released at once.",
    ] },
    { title: "6. Price changes", paras: [
      "Bionostix announces price changes by e-mail at least 30 days in advance. The buyer can cancel by the time the new price " +
      "applies; otherwise the new price applies from the next period.",
    ] },
  ],
};
