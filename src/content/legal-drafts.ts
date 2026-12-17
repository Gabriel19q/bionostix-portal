// Legal texts of the partner portal, in force since 03.12.2026 (version 2026-12-03, decision Jan: without lawyer review,
// no draft notice). When a text changes, change it here and change LEGAL_VERSION in src/lib/legal.ts (users then accept
// the new version; terms of use, section 18).
// Structure (decided 03.12.2026, SPEC.md "Rechtstexte"):
// - Terms of use: every member, accepted at registration (incl. confidentiality and non-circumvention).
// - Buyer terms (incl. subscription): buyers, accepted at registration.
// - Seller terms: sellers, accepted at the first sign-in after approval together with the commission rate agreed
//   individually. The seller terms page is not linked publicly; the terms of use never mention seller fees.
import { COMPANY } from "@/content/company";

export type LegalSection = { id?: string; title: string; paras: string[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

const OPERATOR = `${COMPANY.owner}, trading as “${COMPANY.name}”, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}`;
const EMAIL = COMPANY.email;

export const TERMS_OF_USE: LegalDoc = {
  title: "Terms of use",
  intro: "These terms of use apply to every company that uses the Bionostix Germany partner portal, as buyer, seller or " +
    "both. They include the confidentiality and non-circumvention agreement (sections 11 and 12). Buyers additionally " +
    "accept the buyer terms; sellers additionally conclude the seller terms with Bionostix.",
  sections: [
    { title: "1. Operator, scope and contract documents", paras: [
      `The partner portal (“portal”) is operated by ${OPERATOR} (“Bionostix”, “we”).`,
      "The portal is a closed business-to-business marketplace for licensed pharmaceutical wholesalers, importers, " +
      "manufacturers, laboratories and comparable companies in the fields of medicinal products, in-vitro diagnostics, " +
      "medical devices, food supplements and other medical products. It is open only to companies acting in their commercial or " +
      "professional capacity (§ 14 BGB), not to consumers.",
      "The contract between Bionostix and a member consists of: (a) any individual agreement in text form, (b) the seller " +
      "terms for sellers and the buyer terms for buyers, (c) these terms of use. In case of contradictions, they apply in " +
      "this order. General terms of a member do not apply, even if Bionostix does not object to them or accepts a service " +
      "without reservation.",
      "These terms are written in English. Translations are for information only; the English version is binding.",
    ] },
    { title: "2. Definitions", paras: [
      "“Member”: a company approved by Bionostix for the portal. “Buyer” / “seller”: a member approved for buying / " +
      "selling in at least one product category. “User”: a person a member allows to use the portal on its behalf.",
      "“Listing”: an offer of goods published by a seller. “Search request”: a description of goods a buyer wants to buy. " +
      "“Request”: a buyer’s order for a listing. “Counter-offer”: a seller’s answer to a request that changes it. " +
      "“Member contract”: a contract on goods between a buyer and a seller concluded through the portal.",
      "“Affiliated company”: a company affiliated with a member within the meaning of §§ 15 et seq. of the German Stock " +
      "Corporation Act (AktG).",
    ] },
    { title: "3. Registration, verification and access", paras: [
      "Applicants register with true, complete and current information about the company, its sites, its licences and " +
      "the persons acting for it, and upload the requested documents. Members keep this information up to date and " +
      "inform Bionostix without delay if a licence is revoked, suspended, restricted or expires.",
      "Bionostix checks each applicant and approves roles (buying, selling), product categories and sites separately. " +
      "There is no right to approval. Bionostix may ask for further documents at any time, also after approval.",
      "Each member is responsible for the actions of its users and keeps access data secret. Declarations made in the " +
      "portal with a member’s access data are attributed to the member. A member informs Bionostix without delay if it " +
      "suspects misuse of its access.",
    ] },
    { title: "4. Role of Bionostix", paras: [
      "Bionostix provides the portal, verifies members and brings buyers and sellers together. Bionostix is not the seller " +
      "or buyer of goods, does not become a party to member contracts and does not represent either side.",
      "Bionostix does not handle payments between members and does not check goods, their quality, documents or " +
      "delivery. Sellers are responsible for their listings and goods, buyers for payment and for the lawful import, " +
      "storage, distribution and use of the goods.",
      "The verification of members by Bionostix is a service to the members. It does not replace the checks each member " +
      "must carry out itself by law, in particular the qualification of customers and suppliers under good distribution " +
      "practice (GDP) and the checks of distributors and importers under the IVDR and MDR.",
    ] },
    { title: "5. Listings, requests and conclusion of member contracts", paras: [
      "Listings are not offers in the legal sense but an invitation to the buyer to make an offer.",
      "A request is a binding offer of the buyer to buy the goods on the terms shown in the listing, in the quantity, at " +
      "the price (or the lower price proposed by the buyer) and with the further details entered in the request. The " +
      "buyer can withdraw a request in the portal as long as the seller has not answered it.",
      "The seller answers a request in the portal by accepting it, declining it or making a counter-offer (in particular a " +
      "different quantity or price). If the seller accepts, the member contract is concluded directly between buyer and " +
      "seller.",
      "A counter-offer rejects the buyer’s request and is a new binding offer of the seller on the terms of the request as " +
      "changed by the counter-offer. The seller is bound by it until the buyer answers it in the portal. The member " +
      "contract is concluded only when the buyer accepts the counter-offer in the portal. If the buyer declines it, the " +
      "request ends without a contract.",
      "A listing a seller creates for a buyer’s search request is, in deviation from the first paragraph, a binding offer " +
      "to that buyer until its “valid until” date, at the listed price and up to the listed quantity. When the buyer " +
      "confirms it in the portal, the member contract is concluded at once. If the buyer proposes a different price or " +
      "asks for documents the seller does not list, this is a request under the second paragraph.",
      "The content of a member contract follows from the listing (including the sales terms stated in it), the request " +
      "and any accepted counter-offer. Incoterms refer to Incoterms® 2020. Where these do not regulate a point, the " +
      "standard terms of sale in the annex to these terms apply between buyer and seller. Further general terms of either " +
      "side only apply if both agree to them in text form. The seller issues the invoice.",
      "Each member accepts the rules of this section, of section 6, of sections 11 and 12 and of the annex also in " +
      "relation to the other members.",
    ] },
    { title: "6. Anonymity and disclosure", paras: [
      "Until a member contract is concluded, the seller is shown to buyers only by its seller number and country, and the " +
      "buyer is shown to the seller only by its country and verification details. Once the contract is concluded, buyer " +
      "and seller see each other’s company and contact details, and the seller sees the buyer’s licences.",
      "Search requests are shown to approved sellers of the category without the buyer’s name. Members do not add company " +
      "names, contact details or other information identifying themselves to listings, search requests, requests or " +
      "messages before a member contract is concluded.",
    ] },
    { title: "7. Content rules, checks and measures", paras: [
      "Members may only publish content in the portal that is true, complete and lawful. Prohibited in particular are: " +
      "goods that may not be traded lawfully, including falsified, stolen or illegally imported goods; medicinal products " +
      "without the required authorisation and medical devices or in-vitro diagnostics without the required conformity " +
      "assessment, where these are required for the intended trade; goods subject to sanctions or embargoes; misleading " +
      "information on products, quantities, expiry dates or documents; contact details and other information violating " +
      "section 6.",
      "Bionostix may check content at random or on notice, ask for evidence, and refuse, correct the presentation of, " +
      "hide or remove content, or restrict a member’s access, if there are concrete indications that content or conduct " +
      "violates the law or these terms. Bionostix chooses the mildest effective measure and takes into account the " +
      "legitimate interests of the member concerned.",
      "Bionostix informs the member concerned of a measure and its reasons in text form, unless this is prohibited by law " +
      "or by an authority. The member may object to a measure by email; Bionostix reviews the objection and informs the " +
      "member of the result.",
      `Anyone can report content they consider illegal to ${EMAIL}, stating the content concerned, the reasons and their ` +
      `contact details. This address is also the point of contact for members and for authorities.`,
    ] },
    { title: "8. Obligations of all members", paras: [
      "Members comply with all laws that apply to them and to their transactions, in particular on medicinal products " +
      "(including the German Medicinal Products Act (AMG) and good distribution practice), medical devices and in-vitro " +
      "diagnostics (in particular Regulations (EU) 2017/745 and 2017/746, the German Medical Devices Implementation Act " +
      "(MPDG) and the Medical Devices Dispensing Ordinance (MPAV)), food law, customs, export control and sanctions.",
      "Members only buy and sell goods that they may lawfully trade, hold the licences required for this, and give true " +
      "information on products, quantities, delivery countries and final destinations.",
      "Members do not misuse the portal. In particular, they do not collect or extract data of other members, do not use " +
      "automated tools to access the portal without permission, do not interfere with its operation, and do not use the " +
      "portal to contact other members for business outside the portal (section 12).",
      "Members inform Bionostix without delay of recalls, safety notices or official measures concerning goods traded " +
      "through the portal, so far as they affect other members.",
    ] },
    { title: "9. Sanctions and export control", paras: [
      "Each member confirms that neither it, its owners or managers, nor its affiliated companies are listed on a sanctions " +
      "list of the European Union, the United Nations or the Federal Republic of Germany, or are owned or controlled by " +
      "listed persons. A member informs Bionostix without delay if this changes.",
      "Members do not use the portal for transactions that violate embargoes, sanctions or export control rules, including " +
      "the rules of the final destination.",
      "Bionostix may check members against sanctions lists and suspend access, hide content or refuse transactions if " +
      "there are indications of a violation.",
    ] },
    { title: "10. Fees", paras: [
      "Buyers pay a subscription fee under the buyer terms. Any further fees are agreed separately between Bionostix and " +
      "the member concerned and are confidential.",
      "All fees are net amounts plus value added tax where applicable.",
    ] },
    { id: "confidentiality", title: "11. Confidentiality", paras: [
      "Members treat as strictly confidential all information they receive through the portal about other members and " +
      "their business, in particular identities, prices, terms, quantities, products, documents and contacts, as well as " +
      "the terms agreed with Bionostix (“confidential information”). They use it only to conclude and perform member " +
      "contracts through the portal and protect it with at least reasonable care.",
      "This does not apply to information that was demonstrably known to the recipient before, was developed " +
      "independently, is or becomes publicly available without a breach of this obligation, was lawfully received from a " +
      "third party without a confidentiality obligation, or whose disclosure the member concerned approved in text form.",
      "Members may pass confidential information to affiliated companies, employees and professional advisers who need it " +
      "for the purpose stated above and are bound by equivalent confidentiality obligations. A member that is obliged by " +
      "law or by an authority to disclose confidential information informs the member concerned beforehand, where " +
      "legally permitted, and discloses only what is required.",
      "The obligation continues for three years after the end of the membership.",
    ] },
    { title: "12. Non-circumvention", paras: [
      "Members do not circumvent the portal. For 24 months after another member was first shown to them through the portal " +
      "(by a search request, listing, request, counter-offer or member contract), they do not conclude, directly or through " +
      "third parties, contracts on goods of the product categories of the portal with that member, or with its affiliated " +
      "companies, outside the portal. They do not induce third parties to do so. Members are also responsible for their " +
      "affiliated companies in this respect.",
      "This does not apply if the member proves that it already had a business relationship with the other member on " +
      "goods of these categories before the first contact through the portal and informs Bionostix of this in text form " +
      "within 14 days of that first contact.",
      "For each culpable breach, the breaching member pays Bionostix a contractual penalty of EUR 10,000. Each contract " +
      "concluded in breach of the first paragraph is a separate breach.",
      "Bionostix may claim compensation for further damage, in particular for lost revenue from the circumvented business. " +
      "The contractual penalty is credited against such compensation. Bionostix may also demand that the breach be " +
      "stopped.",
    ] },
    { title: "13. Content and data", paras: [
      "Each member grants Bionostix the non-exclusive, free right to store, process, display and pass on to other members " +
      "the content it provides, to the extent necessary to operate the portal, for the duration of the membership and as " +
      "long as statutory retention obligations require.",
      "Bionostix may evaluate data of the portal in anonymised and aggregated form, without reference to individual members, " +
      "to improve the portal and to produce market statistics.",
      "Members ensure that their content does not infringe rights of third parties.",
    ] },
    { title: "14. Availability and further development", paras: [
      "Bionostix aims for high availability of the portal but does not owe uninterrupted access. Maintenance, security " +
      "measures and circumstances outside Bionostix’s control may lead to interruptions.",
      "Bionostix may develop the portal further and change, add or remove functions, as long as the essential functions " +
      "remain available and the change is reasonable for the members.",
    ] },
    { title: "15. Liability", paras: [
      "Bionostix is liable without limitation for intent and gross negligence, for injury to life, body or health, under a " +
      "guarantee and under the Product Liability Act.",
      "For slight negligence, Bionostix is liable only for breaches of essential contractual obligations (obligations " +
      "whose fulfilment makes the proper use of the portal possible in the first place and on whose fulfilment members may " +
      "regularly rely), limited to the damage typical for this kind of contract and foreseeable at the time of conclusion. " +
      "Otherwise, liability for slight negligence is excluded. These limits also apply to Bionostix’s employees and agents.",
      "Bionostix is not liable for goods, listings, the solvency of members or the performance of member contracts.",
      "Each member indemnifies Bionostix against claims of third parties, including authorities, arising from its content, " +
      "its goods or its culpable breach of these terms, including reasonable costs of legal defence.",
    ] },
    { title: "16. Data protection", paras: [
      "Bionostix processes personal data in accordance with its privacy policy. Once a member contract is concluded, " +
      "Bionostix passes the company and contact details of buyer and seller to the other side so that they can perform the " +
      "contract. Each member processes the personal data it receives through the portal only for this purpose and in " +
      "compliance with data protection law.",
    ] },
    { title: "17. Term, suspension and termination", paras: [
      "The membership runs for an indefinite period. A member can end it at any time with effect for the future by " +
      `email to ${EMAIL}; the buyer terms apply to the subscription and the seller terms to the seller agreement. ` +
      "Bionostix can end it with 30 days’ notice.",
      "The right of both sides to terminate without notice for good cause remains unaffected. Good cause for Bionostix " +
      "exists in particular if a member gave false information at registration, no longer holds a required licence, " +
      "seriously or repeatedly breaches sections 7 to 9, 11 or 12, or is in default with fees despite a reminder.",
      "Instead of terminating, Bionostix may suspend the access of a member in whole or in part, as long as the reason " +
      "continues. Section 7, third paragraph, applies accordingly.",
      "Member contracts already concluded are not affected by the end of the membership. Sections 11, 12, 15 and 20 " +
      "continue to apply.",
    ] },
    { title: "18. Changes to these terms", paras: [
      "Bionostix may change these terms with effect for the future if there is a valid reason, in particular changes in the " +
      "law, in court decisions, or new functions of the portal. Bionostix informs the members of changes in text form at " +
      "least 14 days before they take effect.",
      "Members accept the new version in the portal. Without acceptance, the portal can no longer be used after the change " +
      "takes effect; the member can end the membership under section 17.",
    ] },
    { title: "19. Communication", paras: [
      "Bionostix communicates with members through the portal and by email to the addresses stored in the portal. Members " +
      "ensure that these addresses are current and checked regularly.",
      "Text form (e.g. email) is sufficient for declarations under these terms, unless stated otherwise.",
    ] },
    { title: "20. Final provisions", paras: [
      "The law of the Federal Republic of Germany applies, excluding the UN Convention on Contracts for the International " +
      "Sale of Goods (CISG).",
      "If the member is a merchant, a legal entity under public law or a special fund under public law, or has no general " +
      "place of jurisdiction in Germany, the exclusive place of jurisdiction for all disputes arising from this contract is " +
      "Stuttgart, Germany. Bionostix may also sue the member at its general place of jurisdiction.",
      "Members may set off only claims that are undisputed or have been finally determined by a court. They may assign " +
      "claims against Bionostix only with Bionostix’s consent; § 354a of the German Commercial Code (HGB) remains " +
      "unaffected.",
      "If a provision of these terms is or becomes invalid, the remaining provisions stay valid.",
    ] },
    { id: "standard-terms-of-sale", title: "Annex: Standard terms of sale for member contracts", paras: [
      "1. Scope. These standard terms of sale apply to every member contract between buyer and seller, so far as the " +
      "listing (including its sales terms), the request and any accepted counter-offer do not provide otherwise. " +
      "Bionostix is not a party to member contracts.",
      "2. Prices. Prices are net prices per pack in euros, plus value added tax where applicable, for delivery according to " +
      "the Incoterm stated in the listing. The seller invoices the buyer after the member contract is concluded.",
      "3. Payment. Unless the listing states other payment terms, the buyer pays 100 % of the invoice amount in advance " +
      "within 7 days of receipt of the invoice, by bank transfer without deduction. Each side bears its own bank charges. " +
      "The seller need not ship before the payment due before shipment has been received. If the buyer is in default, " +
      "statutory default interest applies (§ 288 (2) BGB); after a reasonable period set in text form has expired without " +
      "result, the seller may withdraw from the contract.",
      "4. Delivery. The seller delivers within the lead time stated in the listing; with prepayment, the lead time begins " +
      "when the payment is received, otherwise when the contract is concluded. If no lead time is stated, the seller " +
      "delivers within 14 days. Delivery, costs and passing of risk follow the Incoterm stated. Partial deliveries are only " +
      "permitted if the listing allows them or the buyer agrees. If the seller is in default, the buyer may withdraw from " +
      "the contract after a reasonable period set in text form has expired without result; payments already made are " +
      "refunded without delay.",
      "5. Shelf life and documents. At delivery, the goods have at least the expiry date or the minimum remaining shelf " +
      "life stated in the listing. The seller provides the documents stated in the listing and requested in the order, " +
      "at the latest with the delivery.",
      "6. Retention of title. The goods remain the property of the seller until the purchase price has been paid in full. " +
      "The buyer may resell the goods in the ordinary course of business; it hereby assigns to the seller, as security, " +
      "its claims from the resale up to the amount of the outstanding purchase price. The buyer may collect these claims " +
      "as long as it meets its payment obligations.",
      "7. Inspection and defects. The buyer inspects the goods without delay after delivery and notifies the seller of " +
      "defects in text form, of obvious defects within 5 business days of delivery and of hidden defects within 5 business " +
      "days of their discovery (§ 377 HGB). In the case of a defect, the seller first remedies it by replacement or, " +
      "where appropriate, by repair, at its choice. If the remedy fails or is refused, the buyer may reduce the price or " +
      "withdraw from the contract and claim damages under section 8. Claims for defects expire 12 months after delivery, " +
      "or after the period stated in the listing. This limitation does not apply in cases of intent, fraudulent " +
      "concealment of a defect, a guarantee, or injury to life, body or health.",
      "8. Liability. Buyer and seller are liable to each other without limitation for intent and gross negligence, for " +
      "injury to life, body or health, under a guarantee and under the Product Liability Act. For slight negligence, they " +
      "are liable only for breaches of essential contractual obligations, limited to the damage typical for this kind of " +
      "contract and foreseeable at the time of conclusion.",
      "9. Force majeure. Neither side is liable for delays or failure to perform caused by events outside its control, " +
      "in particular natural disasters, war, epidemics, official measures, export bans or industrial action at third " +
      "parties, for as long as the event lasts. The affected side informs the other without delay. If the event lasts " +
      "longer than 60 days, either side may withdraw from the contract for the part not yet performed; payments already " +
      "made for that part are refunded.",
      "10. Compliance. The buyer uses, distributes and exports the goods only in accordance with the applicable law, in " +
      "particular the rules on medicinal products, medical devices, sanctions and export control (terms of use, sections " +
      "8 and 9), and only to the delivery country and final destination stated in the order.",
      "11. Law and jurisdiction. The law of the Federal Republic of Germany applies, excluding the UN Convention on " +
      "Contracts for the International Sale of Goods (CISG), unless buyer and seller agree otherwise. Each side may sue " +
      "the other at the other side’s general place of jurisdiction.",
    ] },
  ],
};

export const BUYER_TERMS: LegalDoc = {
  title: "Buyer terms",
  intro: "These buyer terms apply in addition to the terms of use to every member approved for buying. Buyers accept " +
    "them at registration. They include the terms of the subscription (sections 4 to 9).",
  sections: [
    { title: "1. Obligations of buyers", paras: [
      "Buyers only buy goods they may lawfully acquire, store and distribute at their sites and in the delivery country, " +
      "and hold the licences required for this, in particular a wholesale or import licence for medicinal products.",
      "By sending a request for a medical device or in-vitro diagnostic that is not intended for use by lay persons, the " +
      "buyer confirms that it belongs to the professional circles to which such goods may be supplied (in Germany: § 4 " +
      "MPAV), in particular as a laboratory, healthcare institution, medical practice or company trading professionally " +
      "in medical devices.",
      "Buyers who bring goods into the European Economic Area from outside are responsible for the duties of the importer, " +
      "in particular under Article 13 of Regulation (EU) 2017/746 (IVDR) or of Regulation (EU) 2017/745 (MDR), " +
      "including the registration in EUDAMED. They enter the EUDAMED registration number (SRN) of the importer where the " +
      "portal asks for it.",
      "Buyers give the true delivery country and, where known, the final destination of the goods, and comply with the " +
      "import, distribution and export rules of these countries.",
      "Buyers inspect delivered goods without delay and notify the seller of defects in accordance with § 377 of the " +
      "German Commercial Code (HGB), where applicable. Claims for defects are directed against the seller.",
      "Buyers pay the seller in accordance with the member contract; if the listing states no payment terms, the buyer pays " +
      "100 % in advance within 7 days of the invoice (standard terms of sale, annex to the terms of use). In a request, " +
      "buyers may propose other terms in the comment; they apply only if the seller accepts them. Bionostix is not involved in payments between " +
      "members.",
    ] },
    { title: "2. Search requests", paras: [
      "Search requests describe a genuine, current need. They are not binding. Buyers keep them up to date and close them " +
      "when the need no longer exists.",
      "A listing a seller creates for a buyer’s search request can be confirmed by that buyer directly; the member contract " +
      "is then concluded at once (terms of use, section 5).",
    ] },
    { title: "3. Requests", paras: [
      "A request is binding as described in section 5 of the terms of use. Buyers only send requests they intend to " +
      "perform, and withdraw a request without delay if their need ends before the seller answers.",
    ] },
    { title: "4. Subscription fee", paras: [
      "Access to the buying functions of the portal costs EUR 9.99 per period of 30 days, plus value added tax where " +
      "applicable (German companies 19 %; companies in another EU member state with a valid VAT ID under the reverse " +
      "charge procedure; no German VAT for companies outside the EU).",
    ] },
    { title: "5. Free period", paras: [
      "The first three months are free of charge. They begin when the first buying category is approved. The subscription " +
      "can be cancelled during the free period without any costs.",
    ] },
    { title: "6. Term and cancellation", paras: [
      "The subscription runs in periods of 30 days, counted from its start (after the free period, from the end of the " +
      "free period). It is renewed automatically for a further 30 days unless it is cancelled.",
      `The buyer can cancel at any time with effect from the end of the current 30-day period, in the portal or by email ` +
      `to ${EMAIL}. Bionostix confirms the cancellation by email.`,
      "Bionostix can cancel with 30 days’ notice to the end of a period. The right of both sides to terminate without " +
      "notice for good cause remains unaffected.",
      "When the subscription ends, the buying functions end. Member contracts already concluded remain unaffected.",
    ] },
    { title: "7. Payment and invoices", paras: [
      "The fee is due in advance at the start of each period and is charged to the payment method stored in the portal " +
      "(credit card) through the payment service provider Mollie B.V. There is no separate notice before a charge, also " +
      "not at the end of the free period.",
      "Invoices are provided electronically in the portal. The buyer agrees to receive invoices in electronic form.",
      "Fees already paid for a period are not refunded if the buyer cancels or uses the portal less. If Bionostix ends the " +
      "subscription without good cause before the end of a paid period, it refunds the fee for the rest of that period " +
      "pro rata.",
    ] },
    { title: "8. Non-payment", paras: [
      "If a charge fails, Bionostix informs the buyer and tries again. If the fee remains unpaid, Bionostix may block the " +
      "buying functions after a reminder. The obligation to pay continues until the subscription ends by cancellation; " +
      "once the outstanding amounts are paid, access is released without delay.",
      "Costs caused by a failed charge for which the buyer is responsible (e.g. bank charges) are borne by the buyer.",
    ] },
    { title: "9. Price changes", paras: [
      "Bionostix may change the subscription fee for future periods. Bionostix announces price changes by email at least " +
      "30 days before they take effect. The buyer can cancel by the time the new price applies; otherwise the new price " +
      "applies from the next period after it takes effect. Bionostix points this out in the announcement.",
    ] },
  ],
};

export const SELLER_TERMS: LegalDoc = {
  title: "Seller terms",
  intro: "These seller terms are concluded between Bionostix and each member approved for selling, in addition to the " +
    "terms of use. The seller accepts them in the portal at the first sign-in after approval, together with the " +
    "commission rate agreed individually with Bionostix. The seller terms and the agreed rate are confidential.",
  sections: [
    { title: "1. Conclusion of the seller agreement", paras: [
      "After verifying the seller, Bionostix agrees the commission rate with it and enters the rate in the portal when " +
      "approving selling. The seller agreement is concluded when the seller accepts these terms and confirms the rate in " +
      "the portal. Before that, the seller cannot publish listings.",
      "The seller agreement consists of these terms and the confirmed commission rate. Individual agreements in text form " +
      "take precedence.",
      "The seller keeps these terms and the agreed rate confidential (terms of use, section 11) and does not disclose them " +
      "to buyers.",
    ] },
    { title: "2. Goods, listings and sales terms", paras: [
      "The seller only lists goods it may lawfully sell and that are available in the listed quantity, at the listed " +
      "location and until the “valid until” date. It removes or corrects listings without delay when goods are sold " +
      "elsewhere or information changes.",
      "Listings are true and complete, in particular product, strength, pack, expiry, packaging language, delivery terms " +
      "and available documents. Documents listed as available are provided to the buyer on request in the agreed form.",
      "Goods are marketable in accordance with the law that applies to them, in particular with a valid marketing " +
      "authorisation where required, with CE marking and the required conformity documentation for medical devices and " +
      "in-vitro diagnostics, and stored and transported in accordance with the manufacturer’s requirements and good " +
      "distribution practice.",
      "Sellers in the European Economic Area that sell medical devices or in-vitro diagnostics fulfil the obligations of " +
      "distributors (Article 14 MDR / IVDR) and supply goods not intended for lay persons only to the professional circles " +
      "permitted by law. Sellers outside the European Economic Area provide the buyer with the information the importer " +
      "needs, in particular the EU declaration of conformity, the authorised representative and the UDI.",
      "The seller states sales terms that deviate from the standard terms of sale (annex to the terms of use), in " +
      "particular payment terms, partial deliveries, the period for claims for defects and other terms, in the fields of " +
      "the listing provided for this. Otherwise, the standard terms of sale apply to its member contracts.",
      "Sales terms are written in English and must not contain the seller’s name, contact details or references to " +
      "general terms that are not shown in full in the listing.",
    ] },
    { title: "3. Customers", paras: [
      "Bionostix verifies buyers before approval. The seller nevertheless remains responsible for the checks of its " +
      "customers required by law, in particular the qualification of customers under good distribution practice. It may " +
      "ask Bionostix for the verification details available for the buyer after a member contract is concluded.",
    ] },
    { title: "4. Answering requests", paras: [
      "The seller answers requests in the portal promptly, as a rule within three business days, by accepting, declining " +
      "or making a counter-offer. It performs member contracts in accordance with their terms.",
      "A listing created for a buyer’s search request is a binding offer to that buyer (terms of use, section 5).",
    ] },
    { title: "5. Commission", paras: [
      "For every member contract concluded through the portal, the seller pays Bionostix the agreed commission rate on " +
      "the net order value. The net order value is the price excluding value added tax multiplied by the quantity of the " +
      "concluded contract, including contracts concluded by acceptance of a counter-offer or by direct confirmation of a " +
      "listing made for a search request.",
      "The commission is also owed for contracts that the seller or its affiliated companies conclude, directly or through " +
      "third parties, within 24 months after a buyer was first shown to them through the portal, with that buyer or its " +
      "affiliated companies outside the portal, on goods of the product categories of the portal (follow-up business). " +
      "Terms of use, section 12, second paragraph, applies accordingly.",
      "The commission is earned and becomes due when the member contract is concluded. It remains owed in full if the " +
      "buyer does not pay, if buyer and seller later change, cancel or do not perform the contract, or if the quantity is " +
      "reduced. The seller enforces its claims against the buyer itself; the risk of the buyer’s non-payment lies with " +
      "the seller.",
      "The commission is a net amount plus value added tax where applicable (reverse charge procedure for sellers in " +
      "another EU member state with a valid VAT ID).",
    ] },
    { title: "6. Invoice and payment", paras: [
      "Bionostix invoices the commission after the member contract is concluded, individually or collectively per month. " +
      "Invoices are payable within 14 days without deduction by bank transfer in euros to the account named on the " +
      "invoice. Bank charges on the seller’s side are borne by the seller. Amounts in other currencies are converted at the " +
      "reference rate of the European Central Bank on the day the contract was concluded.",
      "If the seller is in default, statutory default interest applies (§ 288 (2) BGB). Bionostix may suspend the " +
      "publication of new listings until the outstanding amounts are paid.",
    ] },
    { title: "7. Reporting and audit", paras: [
      "The seller keeps the status of each member contract in the portal up to date (payment, shipment, cancellation).",
      "On request, the seller provides Bionostix with a statement of the contracts concluded with buyers first shown to it " +
      "through the portal, within the period under section 5, second paragraph (date, buyer, goods, quantities, net " +
      "prices), and allows an independent auditor bound to professional secrecy to inspect the underlying records. If the " +
      "audit reveals a shortfall of more than 5 %, the seller bears the costs of the audit. Shortfalls are paid at once.",
    ] },
    { title: "8. Change of the commission rate", paras: [
      "Bionostix and the seller can agree a different rate at any time. Bionostix enters the new rate in the portal and " +
      "informs the seller by email. The new rate applies to member contracts concluded after the seller has confirmed it " +
      "in the portal. Until then, the seller cannot publish new listings; existing listings remain active at the " +
      "previous rate.",
    ] },
    { title: "9. Indemnity", paras: [
      "The seller indemnifies Bionostix against claims of third parties, including authorities, arising from its listings " +
      "or goods, including reasonable costs of legal defence, unless Bionostix is responsible for the claim.",
    ] },
    { title: "10. No further remuneration", paras: [
      "Beyond the commission, the seller owes Bionostix no fees for selling unless agreed separately. Bionostix owes the " +
      "seller no remuneration or reimbursement of expenses.",
    ] },
    { title: "11. Term and termination", paras: [
      "The seller agreement runs for an indefinite period. Each side can terminate it with 30 days’ notice in text form; " +
      "the right to terminate without notice for good cause remains unaffected. With its end, selling in the portal ends.",
      "The commission for member contracts concluded before the end and for follow-up business under section 5, second " +
      "paragraph, remains owed after the end, as do sections 7 and 9.",
    ] },
  ],
};

// Referral programme "Refer a partner" (17.12.2026, decision Jan): draft for the lawyer (SPEC.md, Empfehlungsprogramm).
// The reward tiers live here and in referral_reward_for() (migration 20261217000045); change both together.
export const REFERRAL_TIERS: { from: number; reward: number }[] = [
  { from: 1000, reward: 20 },
  { from: 10000, reward: 200 },
  { from: 25000, reward: 500 },
  { from: 50000, reward: 1000 },
  { from: 100000, reward: 2000 },
  { from: 250000, reward: 5000 },
];
const eur = (n: number) => `EUR ${n.toLocaleString("en-GB")}`;

export const REFERRAL_TERMS: LegalDoc = {
  title: "Referral terms",
  intro: "These terms apply to the referral programme “Refer a partner” of the Bionostix Germany partner portal. " +
    "They supplement the terms of use, which apply to the programme as well.",
  sections: [
    { title: "1. Who can refer", paras: [
      `Every company approved as a member of the portal (“referrer”) can take part. On the page “Refer a partner” it ` +
      `finds its personal referral link and code. The programme is offered by ${OPERATOR} (“Bionostix”).`,
    ] },
    { title: "2. Eligible referred companies", paras: [
      "A referred company must be new to the portal: it must not be, or have been, registered as a member or applicant " +
      "before. It must not belong to the same group of companies as the referrer or be under common control with it.",
      "The referred company must register with the referrer’s link or enter the referral code at registration. If the code " +
      "was forgotten, Bionostix may add it later at its own discretion; there is no claim to this.",
      "The referred company is reviewed and approved under the usual rules of the portal. There is no claim to its approval.",
    ] },
    { title: "3. Reward", paras: [
      "The referrer receives a one-time reward for the first completed transaction of the referred company through the " +
      "portal, as buyer or as seller. A transaction is completed when the seller has accepted the buyer’s request (member " +
      "contract concluded) and it has not been withdrawn or cancelled. The first completed transaction must take place " +
      "within 12 months after the approval of the referred company.",
      "The reward depends on the net value of this first transaction (quantity × agreed price, without VAT and shipping costs):",
      ...REFERRAL_TIERS.map((t, i) => {
        const next = REFERRAL_TIERS[i + 1];
        return `• ${next ? `${eur(t.from)} to ${eur(next.from - 0.01)}` : `${eur(t.from)} or more`}: reward ${eur(t.reward)}`;
      }),
      "Below EUR 1,000 no reward is paid. Only the first completed transaction counts, also if it is below EUR 1,000.",
    ] },
    { title: "4. Payment", paras: [
      "The reward is paid once the commission for the first transaction has been received by Bionostix in full.",
      "Bionostix settles the reward by credit note (self-billing, “Gutschrift”) issued to the referrer. Rewards are net " +
      "amounts; VAT is added where it applies. The referrer agrees to settlement by credit note and informs Bionostix " +
      "without delay if the credit note is incorrect. The referrer is responsible for its own taxes.",
      "Payment is made by bank transfer to the account the referrer enters in the portal. For referrers that are sellers, " +
      "Bionostix may instead set the reward off against commission invoices.",
    ] },
    { title: "5. One reward per company, no abuse", paras: [
      "For each referred company only one reward is paid, to the first referrer whose valid code was used.",
      "No reward is paid for referring oneself or a company of the same group, or for transactions made only to obtain " +
      "the reward. In case of abuse Bionostix may refuse the reward or reclaim a reward already paid.",
    ] },
    { title: "6. Changes and end of the programme", paras: [
      "Bionostix may change or end the programme with effect for the future. Changes are announced in the portal. For " +
      "companies that registered with a referral code before the change, the terms in force at their registration apply.",
    ] },
  ],
};

// Privacy policy of the partner portal (since 03.12.2026). Filled from the actual setup: Netlify (hosting, functions in
// US East; the Vercel reserve is left out because it is being deleted), Supabase (database, sign-in, files; region Frankfurt), IONOS (e-mail),
// Mollie (subscription payments, once active), only the sign-in cookie, no analytics, fonts from our own server,
// activity log deleted after 12 months (migration 20261108000010).
export const PRIVACY_POLICY: LegalDoc = {
  title: "Privacy policy",
  intro: "This privacy policy explains how personal data is processed in the Bionostix Germany partner portal " +
    "(portal.bionostix-germany.de). The portal is a closed business-to-business marketplace; the personal data processed " +
    "is mainly that of the contact persons and users of member companies.",
  sections: [
    { title: "1. Controller", paras: [
      `The controller under the General Data Protection Regulation (GDPR) is ${OPERATOR}, ${EMAIL}. ` +
      "A data protection officer is not required and has not been appointed.",
    ] },
    { title: "2. Hosting and server logs", paras: [
      "The portal is hosted by Netlify, Inc., USA; the server functions run in data centres in the USA. When pages are called, the hosting provider processes " +
      "the IP address, date and time, the page called, the referring page and information on browser and operating system " +
      "in order to deliver the pages and protect the service against attacks. Legal basis: Art. 6 (1) (f) GDPR " +
      "(legitimate interest in secure operation).",
    ] },
    { title: "3. Database, sign-in and files", paras: [
      "Company data, user accounts, listings, requests, orders and uploaded documents are stored with Supabase, Inc. in a " +
      "data centre in Frankfurt am Main, Germany. Supabase also provides the sign-in (e-mail address and password; " +
      "passwords are stored only in encrypted form). Supabase acts as our processor.",
    ] },
    { title: "4. Registration and verification", paras: [
      "When a company applies, we process the company name, sites and addresses, VAT ID, the name, e-mail address and " +
      "telephone number of the contact person, the product categories, and the documents uploaded (e.g. wholesale or " +
      "manufacturing licences, GDP certificates, registration numbers such as the EUDAMED SRN). We use this data to " +
      "verify the company, to decide on approval and to run the membership.",
      "Legal basis: Art. 6 (1) (b) GDPR (contract with the member company and steps prior to it) and Art. 6 (1) (f) GDPR " +
      "(legitimate interest in admitting only licensed companies and in communicating with the persons acting for " +
      "them). Where the law requires us or our members to check business partners (e.g. under good distribution " +
      "practice or sanctions law), also Art. 6 (1) (c) GDPR.",
      "Providing this data is required for membership; without it, we cannot approve the company.",
    ] },
    { title: "5. Using the marketplace", paras: [
      "Listings, search requests, requests, counter-offers, orders, documents and status messages are stored to provide " +
      "the marketplace. Before a contract between members is concluded, the other side sees neither the company name nor " +
      "the contact details (sellers appear with a seller number, buyers with their country and verification details).",
      "When a member contract is concluded, we pass the company name, address, VAT ID and the contact person’s name, " +
      "e-mail address and telephone number to the other side, and the seller receives the buyer’s licences, so that the " +
      "contract can be performed. Legal basis: Art. 6 (1) (b) and (f) GDPR.",
      "We inform members by e-mail about new requests, answers and status changes. E-mails to the other side of an order " +
      "are sent by the portal without disclosing the e-mail address before the contract is concluded.",
    ] },
    { title: "6. Records of consents and activity", paras: [
      "We store when which user accepted which version of the terms of use, buyer terms or seller terms, to prove the " +
      "conclusion of the contract (Art. 6 (1) (b) and (f) GDPR).",
      "To keep the portal secure and to support members, we log sign-ins and important actions (e.g. saving listings, " +
      "sending requests) with time and user. These entries are deleted automatically after 12 months (Art. 6 (1) (f) GDPR).",
    ] },
    { title: "7. E-mails", paras: [
      "The portal sends e-mails through the mail server of IONOS SE, Montabaur, Germany, which acts as our processor. " +
      "E-mails you send to us are processed to answer them (Art. 6 (1) (b) or (f) GDPR).",
    ] },
    { title: "8. Newsletter", paras: [
      "If you subscribe to our newsletter at registration, we send you an e-mail with a confirmation link (double " +
      "opt-in). Only after confirmation do we send the newsletter. We store the time of subscription and confirmation as " +
      "proof. Legal basis: your consent (Art. 6 (1) (a) GDPR). You can withdraw it at any time with effect for the future, " +
      "via the link in every newsletter or by e-mail to us.",
    ] },
    { title: "9. Subscription payments", paras: [
      "Buyer subscriptions are paid through the payment service provider Mollie B.V., Amsterdam, Netherlands. Card data is " +
      "entered directly with Mollie; we do not receive the full card number, only the information needed for the payment " +
      "status and invoicing. Legal basis: Art. 6 (1) (b) GDPR. Mollie processes data also under its own responsibility " +
      "(e.g. for fraud prevention and anti-money-laundering checks).",
    ] },
    { title: "10. Cookies", paras: [
      "The portal only uses cookies that are technically necessary for signing in and keeping you signed in. They are " +
      "deleted when you sign out or when the session expires. Their use is permitted without consent (§ 25 (2) TDDDG; " +
      "Art. 6 (1) (f) GDPR). We do not use analytics, tracking or advertising cookies, and fonts are loaded from our own " +
      "server.",
    ] },
    { title: "11. Recipients", paras: [
      "Data is received by the processors named above, by the other member of a concluded contract (section 5), by our " +
      "tax adviser for invoices and accounting, and by authorities and courts where we are legally obliged to disclose it.",
    ] },
    { title: "12. Transfers outside the EU", paras: [
      "Netlify is based in the USA and processes data there. The transfer is based on the EU-US Data Privacy Framework " +
      "where the provider is certified under it, and otherwise on the EU standard contractual clauses (Art. 46 (2) (c) " +
      "GDPR), which are part of the provider’s data processing agreement.",
    ] },
    { title: "13. Storage period", paras: [
      "We store data for the duration of the membership and delete it after its end, unless we must keep it under " +
      "commercial or tax law (in particular contracts, business letters, invoices and accounting records, for up to 10 " +
      "years under § 257 HGB and § 147 AO) or need it to establish, exercise or defend legal claims. Data of applicants " +
      "who are not approved is deleted at the latest 6 months after the decision.",
    ] },
    { title: "14. Your rights", paras: [
      "You have the right to access your data (Art. 15 GDPR), to rectification (Art. 16), erasure (Art. 17), restriction " +
      "of processing (Art. 18) and data portability (Art. 20). You can object at any time, on grounds relating to your " +
      "particular situation, to processing based on Art. 6 (1) (f) GDPR (Art. 21). You can withdraw a consent at any time " +
      `with effect for the future. To exercise your rights, write to ${EMAIL}.`,
      "You have the right to lodge a complaint with a supervisory authority. The authority responsible for us is the " +
      "Landesbeauftragte für den Datenschutz und die Informationsfreiheit Baden-Württemberg, Lautenschlagerstraße 20, " +
      "70173 Stuttgart, Germany.",
      "We do not use automated decision-making within the meaning of Art. 22 GDPR; every approval is decided by a person.",
    ] },
    { title: "15. Changes", paras: [
      "We update this privacy policy when the portal or the law changes. The current version is always available here.",
    ] },
  ],
};
