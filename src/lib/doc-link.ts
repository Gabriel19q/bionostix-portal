// Link that opens a stored document with a fresh short-lived URL at the moment of the click
export function docLink(path: string) {
  return `/documents/open?path=${encodeURIComponent(path)}`;
}
