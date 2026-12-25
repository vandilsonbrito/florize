// What a token is made of. Anything else could change the path of the question to the api.
const TOKEN = /^[\w-]+$/;

export function isLinkToken(token: string): boolean {
  return TOKEN.test(token);
}
