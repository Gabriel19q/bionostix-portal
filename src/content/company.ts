// Business details shown in the legal notice (Impressum). Change here, not in the page.
// Fields left null are not shown.
// Gabriel Barakat is a sole proprietor, not in the commercial register: he is the legal entity,
// "Bionostix Germany" is only his trading name and must not be presented as a company of its own.
// The legal notice lives on the website (one place to maintain); the portal links there.
// Public company website; the portal logo leads back to it
export const WEBSITE_URL = "https://www.bionostix-germany.de";
export const IMPRINT_URL = `${WEBSITE_URL}/impressum`;
// The portal has its own privacy policy (since 03.12.2026); the website keeps its own for the website.
export const PRIVACY_URL = "/privacy";

export const COMPANY = {
  name: "Bionostix Germany", // trading name (Geschäftsbezeichnung)
  owner: "Gabriel Barakat", // legal entity
  legalForm: "Sole proprietorship (Einzelunternehmen)",
  street: "Hölderlinstraße 33",
  city: "71336 Waiblingen",
  country: "Germany",
  email: "info@bionostix-germany.de",
  phone: "+49 176 23653213" as string | null,
  vatId: "DE366214266" as string | null, // Umsatzsteuer-Identifikationsnummer
};
