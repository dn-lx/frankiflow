// The browser saves an enquiry through the Data API; the email function reads it back through DATABASE_URL.
// If the two belong to different Neon branches, enquiries are saved but never emailed, and nobody notices.
const endpoint = address => {
  try { return new URL(address).hostname.split('.')[0].replace(/-pooler$/, ''); } catch { return ''; }
};

// Never puts an address in the message: DATABASE_URL holds a password and build logs are kept.
export function assertSameDatabase(dataUrl, databaseUrl) {
  if (!databaseUrl) throw new Error('DATABASE_URL is not set for this deploy. Enquiry emails cannot be sent without it.');
  const expected = endpoint(dataUrl);
  if (!expected || endpoint(databaseUrl) !== expected) {
    throw new Error('DATABASE_URL and NEXT_PUBLIC_NEON_DATA_API_URL belong to different Neon branches. Enquiries would be saved but never emailed.');
  }
}
