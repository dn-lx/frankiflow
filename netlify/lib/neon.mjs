// Public Neon endpoints of the db-migration database branch.
export const AUTH_URL = 'https://ep-super-sunset-bgdj28zd.neonauth.c-9.eu-central-1.aws.neon.tech/frankiflow/auth';
export const DATA_URL = 'https://ep-super-sunset-bgdj28zd.apirest.c-9.eu-central-1.aws.neon.tech/frankiflow/rest/v1';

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
