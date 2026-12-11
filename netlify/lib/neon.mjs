// Neon endpoints of the database branch that belongs to this deploy.
export const AUTH_URL = process.env.NEON_AUTH_URL; // Netlify variable, per branch
export const DATA_URL = process.env.NEXT_PUBLIC_NEON_DATA_API_URL; // Netlify variable, per branch

// The database decides who is an admin; the caller's own token is passed on.
export async function isAdmin(request) {
  const authorization = request.headers.get('authorization');
  if (!authorization) return false;
  const response = await fetch(`${DATA_URL}/rpc/frankiflow_admin_access_check`, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: '{}'
  });
  return response.ok && (await response.json()) === true;
}
