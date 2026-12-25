import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { describe, expect, it } from 'vitest';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from './session-cookie.js';

const TOKEN = 'q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA';

function createRequest(cookie?: string): IncomingMessage {
  const request = new IncomingMessage(new Socket());
  if (cookie !== undefined) request.headers.cookie = cookie;
  return request;
}

const createResponse = () => new ServerResponse(createRequest());

describe('session cookie', () => {
  it('AUTH-24 sends the token out of reach of scripts, of http and of other sites', () => {
    const response = createResponse();

    writeSessionCookie(response, TOKEN);

    expect(response.getHeader('Set-Cookie')).toBe(
      `__Host-florize_session=${TOKEN}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`,
    );
  });

  it('AUTH-28 removes the cookie with the attributes it was created with', () => {
    const response = createResponse();

    clearSessionCookie(response);

    expect(response.getHeader('Set-Cookie')).toBe(
      '__Host-florize_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    );
  });

  it.each([
    ['alone', `__Host-florize_session=${TOKEN}`],
    ['among others', `theme=dark; __Host-florize_session=${TOKEN}; lang=pt`],
  ])('AUTH-24 reads the token of the request: %s', (_case, cookie) => {
    expect(readSessionCookie(createRequest(cookie))).toBe(TOKEN);
  });

  it.each([
    ['no cookie', undefined],
    ['only other cookies', 'theme=dark; lang=pt'],
    ['a cookie whose name ends like ours', `x__Host-florize_session=${TOKEN}`],
    ['a cookie without the prefix', `florize_session=${TOKEN}`],
  ])('AUTH-24 reads nothing when there is %s', (_case, cookie) => {
    expect(readSessionCookie(createRequest(cookie))).toBeUndefined();
  });
});
