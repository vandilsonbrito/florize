import { createServer, type IncomingHttpHeaders, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import type { DayOrder } from '../src/app/painel/pedidos/day-orders';
import type { Order } from '../src/app/painel/pedidos/order';
import { createAreas, createPickup, followAreas, followPickup, lookupCep } from './fake-areas';
import { answerStorage, authorizePhoto, STORAGE_CORS, STORAGE_PATH } from './fake-photos';
import { catalog, followProduct, listProducts, type Product } from './fake-products';
import {
  answerPayment,
  answerTracking,
  TRACKING,
  advanceOrder,
  listDayOrders,
  readOrder,
  ORDER_TOKEN,
  PAYMENT,
  placeOrder,
  simulatePayment,
} from './fake-orders';
import { createSchedule, followSchedule } from './fake-schedule';
import { answerStorefront, publishedStores } from './fake-storefront';

const SESSION_COOKIE = '__Host-florize_session';
const TOKEN = 'token-of-the-session';
const OTHER_TOKEN = 'token-of-the-other-session';
const COOKIE_RULES = 'Path=/; HttpOnly; Secure; SameSite=Lax';

/** What `GET /me` answers. */
export interface Person {
  user: { name: string };
  store: {
    name: string;
    slug: string;
    role: 'owner' | 'staff';
    ownerName: string;
    timezone?: string;
  } | null;
}

const TIMEZONE = 'America/Sao_Paulo';
const STORE = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  ownerName: 'Marina Lopes',
  timezone: TIMEZONE,
};
export const OWNER: Person = {
  user: { name: 'Marina Lopes' },
  store: { ...STORE, role: 'owner' },
};
export const STAFF: Person = { user: { name: 'Tiago Reis' }, store: { ...STORE, role: 'staff' } };
export const OTHER_OWNER: Person = {
  user: { name: 'Bia Souza' },
  store: {
    name: 'Flores da Bia',
    slug: 'flores-da-bia',
    role: 'owner',
    ownerName: 'Bia Souza',
    timezone: TIMEZONE,
  },
};
export const WITHOUT_STORE: Person = { user: { name: 'Tiago Reis' }, store: null };

/** The header that a browser with a session sends. */
export const SESSION_HEADER = `${SESSION_COOKIE}=${TOKEN}`;

/** The header of a second browser, where `OTHER_OWNER` is signed in. */
export const OTHER_SESSION_HEADER = `${SESSION_COOKIE}=${OTHER_TOKEN}`;

/** Options of `openPage` for a browser that already has a session. */
export const SIGNED_IN = {
  storageState: {
    cookies: [
      {
        name: SESSION_COOKIE,
        value: TOKEN,
        domain: 'localhost',
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: true,
        sameSite: 'Lax' as const,
      },
    ],
    origins: [],
  },
};

/** What the store settings routes answer, as in `configuracao-da-loja/design.md`. */
export const SETTINGS = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  phone: '41900000210' as string | null,
  pickupAddress: 'Rua das Camélias, 210' as string | null,
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
  isPublished: false,
  logoPhotoId: null as string | null,
  logoUrl: null as string | null,
  brandColor: 'rose',
};

/** The items of the team lists, as in `equipe-e-senha/design.md`. */
export interface Member {
  userId: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
  isCurrentUser: boolean;
}

export interface Invitation {
  id: string;
  email: string;
}

export const MARINA: Member = {
  userId: 'marina',
  name: 'Marina Lopes',
  email: 'marina@exemplo.com',
  role: 'owner',
  isCurrentUser: true,
};

export const staffMember = (userId: string, name: string): Member => ({
  userId,
  name,
  email: `${userId}@exemplo.com`,
  role: 'staff',
  isCurrentUser: false,
});

/** What `GET /invitation-links/{token}` answers. */
export interface InvitationLink {
  status: 'new_account' | 'existing_account' | 'other_store';
  inviterName: string;
  storeName: string;
  email: string;
}

export const INVITATION_TOKEN = 'token-of-the-invitation_43';
export const ANDRE_LINK: InvitationLink = {
  status: 'new_account',
  inviterName: 'Marina',
  storeName: 'Casa Jacinta',
  email: 'andre@exemplo.com',
};
export const RESET_TOKEN = 'token-of-the-password_43';

/** The password of who already has an account. */
export const PASSWORD = 'senha-que-ja-usa';

interface ReceivedRequest {
  /** As in `POST /api/v1/session`. */
  route: string;
  headers: IncomingHttpHeaders;
  body: string;
  /** The body as it arrived, as of a file. */
  bytes: Buffer;
}

export interface Answer {
  status: number;
  headers?: Record<string, string>;
  /** Sent as JSON, unless it is already a text. */
  body?: unknown;
  /** The answer waits for this. */
  after?: Promise<void>;
  /** The connection drops instead. */
  drop?: boolean;
}

/** Follows the contracts of the `design.md` of the specs, without a database. */
export class FakeApi {
  url = '';
  requests: ReceivedRequest[] = [];
  /** Who the session belongs to. With `null`, the session is over. */
  person: Person | null = OWNER;
  /** Drops every connection without an answer. */
  isOff = false;

  /** Every answer waits for this, and still follows the contract. */
  hold?: Promise<void>;

  /** The settings of the store of the signed in person. */
  settings = { ...SETTINGS };

  members: Member[] = [];
  invitations: Invitation[] = [];

  /** The products that are not archived, from the newest to the oldest. */
  products: Product[] = [];

  /** The agenda of the store of the signed in person. */
  schedule = createSchedule();

  /** The delivery areas of the store of the signed in person. */
  areas = createAreas();

  pickup = createPickup();

  /** What the public pages show. */
  stores = publishedStores();

  /** The orders, by the token of their link. */
  payments = new Map([[ORDER_TOKEN, { ...PAYMENT }]]);

  /** What the page of an order reads, by the token of its link. */
  trackings = new Map([[ORDER_TOKEN, { ...TRACKING }]]);

  /** The orders of the store of the signed in person, by the date of their time. */
  dayOrders = new Map<string, DayOrder[]>();

  /** The orders that can be opened, by their id. */
  orders = new Map<string, Order>();

  /** The invitation links that still work. */
  invitationLinks = new Map<string, InvitationLink>();

  /** The password links that still work. */
  resetTokens = new Set<string>();

  /** How many uploads were authorized, which gives each photo its id. */
  private photoCount = 0;

  private answers = new Map<string, Answer>();
  private server = createServer((request, response) => {
    void this.receive(request).then(async (answer) => {
      await (answer?.after ?? this.hold);
      if (!answer || answer.drop) return request.socket.destroy();
      const { status, headers, body = '' } = answer;
      const isText = typeof body === 'string';
      response.writeHead(status, {
        'Content-Type': isText ? 'text/plain' : 'application/json',
        // The storage is at another address than the page.
        ...(request.url?.startsWith(STORAGE_PATH) && STORAGE_CORS),
        ...headers,
      });
      response.end(isText ? body : JSON.stringify(body));
    });
  });

  async start(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, resolve));
    this.url = `http://localhost:${(this.server.address() as AddressInfo).port}`;
  }

  stop(): void {
    this.server.closeAllConnections();
    this.server.close();
  }

  /** Nothing listens at the address until `accept`, so every connection is refused. */
  async refuse(): Promise<void> {
    const closed = new Promise((resolve) => this.server.close(resolve));
    this.server.closeAllConnections();
    await closed;
  }

  /** Listens again at the same address. */
  async accept(): Promise<void> {
    if (this.server.listening) return;
    const port = Number(new URL(this.url).port);
    await new Promise<void>((resolve) => this.server.listen(port, resolve));
  }

  /** Back to the start, for the next test. */
  reset(): void {
    this.requests = [];
    this.person = OWNER;
    this.isOff = false;
    this.hold = undefined;
    this.settings = { ...SETTINGS };
    this.resetTeam();
    this.products = catalog();
    this.stores = publishedStores();
    this.payments = new Map([[ORDER_TOKEN, { ...PAYMENT }]]);
    this.trackings = new Map([[ORDER_TOKEN, { ...TRACKING }]]);
    this.schedule = createSchedule();
    this.dayOrders.clear();
    this.orders.clear();
    this.areas = createAreas();
    this.pickup = createPickup();
    this.photoCount = 0;
    this.resetTokens = new Set([RESET_TOKEN]);
    this.invitationLinks = new Map([[INVITATION_TOKEN, ANDRE_LINK]]);
    this.answers.clear();
  }

  /** The team of the design. */
  private resetTeam(): void {
    this.members = [
      MARINA,
      staffMember('julio', 'Júlio Peres'),
      staffMember('taina', 'Tainá Rocha'),
    ];
    this.invitations = [{ id: 'convite-andre', email: 'andre@exemplo.com' }];
  }

  /** Changes the answer of one route, as in `POST /api/v1/session`. */
  answer(route: string, answer: Answer): void {
    this.answers.set(route, answer);
  }

  /** Takes back the answer of a route, which follows the contract again. */
  followContractOn(route: string): void {
    this.answers.delete(route);
  }

  received(route: string): ReceivedRequest[] {
    return this.requests.filter((request) => request.route === route);
  }

  private async receive(request: IncomingMessage): Promise<Answer | null> {
    const route = `${request.method} ${request.url}`;
    const bytes = await buffer(request);
    const body = bytes.toString();
    this.requests.push({ route, headers: request.headers, body, bytes });
    if (this.isOff) return null;
    if (request.url?.startsWith(STORAGE_PATH)) {
      return this.answers.get(route) ?? answerStorage(request.method!, request.headers, bytes);
    }
    return this.answers.get(route) ?? this.followContract(route, request.headers, body);
  }

  private followContract(route: string, headers: IncomingHttpHeaders, body: string): Answer {
    const isSignedIn = this.person !== null && headers.cookie?.includes(SESSION_HEADER);
    const newSession = { 'Set-Cookie': `${SESSION_HEADER}; Max-Age=2592000; ${COOKIE_RULES}` };
    switch (route) {
      case 'GET /api/v1/me':
        if (headers.cookie?.includes(OTHER_SESSION_HEADER)) {
          return { status: 200, body: OTHER_OWNER };
        }
        return isSignedIn
          ? { status: 200, body: this.readMe() }
          : { status: 401, body: { code: 'UNAUTHENTICATED', message: 'No session' } };
      case 'POST /api/v1/session':
        return { status: 204, headers: newSession };
      case 'DELETE /api/v1/session':
        return {
          status: 204,
          headers: { 'Set-Cookie': `${SESSION_COOKIE}=; Max-Age=0; ${COOKIE_RULES}` },
        };
      case 'POST /api/v1/signup':
        this.createStore(body, (JSON.parse(body) as { name: string }).name);
        return { status: 201, headers: newSession, body: {} };
      case 'POST /api/v1/stores':
        this.createStore(body, this.person?.user.name ?? '');
        return { status: 201, body: {} };
      case 'GET /api/v1/store/settings':
        return { status: 200, body: this.settings };
      case 'PUT /api/v1/store/settings':
        return { status: 200, body: this.saveSettings(body) };
      case 'PUT /api/v1/store/publication':
        this.settings = { ...this.settings, ...(JSON.parse(body) as { isPublished: boolean }) };
        return { status: 204 };
      case 'POST /api/v1/password-resets':
        return this.askForLink(body);
      default: {
        if (route.startsWith('GET /api/v1/stores/')) return answerStorefront(this.stores, route);
        if (route.startsWith('GET /api/v1/order-links/')) {
          return route.endsWith('/payment')
            ? answerPayment(this.payments, route)
            : answerTracking(this.trackings, route);
        }
        if (route.startsWith('POST /api/v1/order-links/')) {
          return simulatePayment(this.payments, route);
        }
        const order = /^POST \/api\/v1\/stores\/([^/]+)\/orders$/.exec(route);
        if (order) return placeOrder(order[1]!, headers, body);
        if (route.includes('/password-reset-links/')) return this.followResetContract(route, body);
        if (route.includes('/invitation-links/')) return this.followLinkContract(route, body);
        if (route === 'POST /api/v1/product-photos') {
          return authorizePhoto(body, `${this.url}${STORAGE_PATH}photo-${++this.photoCount}`);
        }
        if (route.includes('/products')) return this.followProductContract(route, body);
        if (route.includes('/store/schedule')) return followSchedule(this.schedule, route, body);
        if (route.startsWith('GET /api/v1/store/orders/days/')) {
          return listDayOrders(this.dayOrders, route);
        }
        if (route.startsWith('GET /api/v1/store/orders/')) return readOrder(this.orders, route);
        if (route.startsWith('POST /api/v1/store/orders/')) {
          return advanceOrder(this.orders, this.dayOrders, route, body);
        }
        if (route.startsWith('GET /api/v1/store/areas/lookup?')) {
          return lookupCep(this.areas, this.pickup, route);
        }
        if (route.includes('/store/areas')) return followAreas(this.areas, route, body);
        if (route.includes('/store/pickup')) {
          const { pickup, areas, settings } = this;
          return followPickup({ pickup, areas, isPublished: settings.isPublished }, route, body);
        }
        return this.followTeamContract(route, body);
      }
    }
  }

  private followProductContract(route: string, body: string): Answer {
    const url = new URL(route.replace('GET ', ''), 'http://localhost');
    if (route.startsWith('GET ') && url.pathname === '/api/v1/products') {
      return listProducts(this.products, url.searchParams);
    }
    const changed = followProduct(this.products, route, body);
    return changed ?? { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
  }

  /** The same answer with and without an account. */
  private askForLink(body: string): Answer {
    const email = (JSON.parse(body) as { email: string }).email.trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { status: 204 };
    const fields = [{ path: 'email', code: email ? 'INVALID_EMAIL' : 'REQUIRED' }];
    return { status: 422, body: { code: 'VALIDATION_FAILED', fields } };
  }

  private followResetContract(route: string, body: string): Answer {
    const [method, path = ''] = route.split(' ');
    const token = path.split('/').at(-1)!;
    if (!this.resetTokens.has(token)) return { status: 404, body: { code: 'NOT_FOUND' } };
    if (method === 'GET') return { status: 204 };
    const { password } = JSON.parse(body) as { password: string };
    if (password.length < 10) {
      const fields = [{ path: 'password', code: 'TOO_SHORT' }];
      return { status: 422, body: { code: 'VALIDATION_FAILED', fields } };
    }
    // The link is used, and every session of the account ends.
    this.resetTokens.delete(token);
    this.person = null;
    return {
      status: 204,
      headers: { 'Set-Cookie': `${SESSION_COOKIE}=; Max-Age=0; ${COOKIE_RULES}` },
    };
  }

  private followLinkContract(route: string, body: string): Answer {
    const [, method, token, action] =
      /^(\w+) \/api\/v1\/invitation-links\/([^/]+)(?:\/(\w+))?$/.exec(route) ?? [];
    const link = this.invitationLinks.get(token ?? '');
    if (!link) return { status: 404, body: { code: 'NOT_FOUND' } };
    if (method === 'GET') return { status: 200, body: link };
    return action === 'account'
      ? this.acceptWithNewAccount(token!, link, body)
      : this.acceptWithAccount(token!, link, body);
  }

  private acceptWithNewAccount(token: string, link: InvitationLink, body: string): Answer {
    const { name, password } = JSON.parse(body) as { name: string; password: string };
    const fields = [
      ...(name.trim() ? [] : [{ path: 'name', code: 'REQUIRED' }]),
      ...(password.length >= 10 ? [] : [{ path: 'password', code: 'TOO_SHORT' }]),
    ];
    if (fields.length) return { status: 422, body: { code: 'VALIDATION_FAILED', fields } };
    return this.join(token, link, name);
  }

  private acceptWithAccount(token: string, link: InvitationLink, body: string): Answer {
    if (link.status === 'other_store') return { status: 409, body: { code: 'ALREADY_HAS_STORE' } };
    const { password } = JSON.parse(body) as { password: string };
    if (password !== PASSWORD) return { status: 401, body: { code: 'INVALID_CREDENTIALS' } };
    return this.join(token, link, 'André Luz');
  }

  /** The invitation is used, and its person is signed in at the store. */
  private join(token: string, link: InvitationLink, name: string): Answer {
    this.invitationLinks.delete(token);
    this.person = { user: { name }, store: { ...STAFF.store!, name: link.storeName } };
    return {
      status: 204,
      headers: { 'Set-Cookie': `${SESSION_HEADER}; Max-Age=2592000; ${COOKIE_RULES}` },
    };
  }

  private followTeamContract(route: string, body: string): Answer {
    if (route === 'POST /api/v1/team/invitations') return this.invite(body);
    const member = /^DELETE \/api\/v1\/team\/members\/(.+)$/.exec(route);
    if (member) return this.removeMember(member[1]!);
    const invitation = /^(POST|DELETE) \/api\/v1\/team\/invitations\/([^/]+)(\/resend)?$/.exec(
      route,
    );
    if (invitation) return this.changeInvitation(invitation[2]!, invitation[1] === 'POST');

    const url = new URL(route.replace('GET ', ''), 'http://localhost');
    switch (url.pathname) {
      case '/api/v1/team/members':
        return this.pageOf(this.members, url.searchParams);
      case '/api/v1/team/invitations':
        return this.pageOf(this.invitations, url.searchParams);
      default:
        return { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
    }
  }

  private removeMember(userId: string): Answer {
    const member = this.members.find((item) => item.userId === userId);
    if (!member) return { status: 404, body: { code: 'NOT_FOUND' } };
    if (member.role === 'owner') return { status: 409, body: { code: 'CANNOT_REMOVE_OWNER' } };
    this.members = this.members.filter((item) => item !== member);
    return { status: 204 };
  }

  /** Sending again gives the invitation another id. What is not open any more is refused. */
  private changeInvitation(id: string, isResend: boolean): Answer {
    const invitation = this.invitations.find((item) => item.id === id);
    if (!invitation) return { status: 409, body: { code: 'INVITATION_CHANGED' } };
    const others = this.invitations.filter((item) => item !== invitation);
    if (!isResend) {
      this.invitations = others;
      return { status: 204 };
    }
    const next = { ...invitation, id: `${id}-novo` };
    this.invitations = [...others, next];
    return { status: 201, body: next };
  }

  private invite(body: string): Answer {
    const email = (JSON.parse(body) as { email: string }).email.trim().toLowerCase();
    const refuse = (status: number, code: string, field: string) => ({
      status,
      body: { code, fields: [{ path: 'email', code: field }] },
    });
    if (!email) return refuse(422, 'VALIDATION_FAILED', 'REQUIRED');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return refuse(422, 'VALIDATION_FAILED', 'INVALID_EMAIL');
    }
    if (this.members.some((member) => member.email === email)) {
      return refuse(409, 'ALREADY_IN_TEAM', 'ALREADY_IN_TEAM');
    }
    if (this.invitations.some((invitation) => invitation.email === email)) {
      return refuse(409, 'INVITATION_OPEN', 'INVITATION_OPEN');
    }
    const invitation = { id: `convite-${email}`, email };
    this.invitations = [...this.invitations, invitation];
    return { status: 201, body: invitation };
  }

  /** A page of a list, never with more than 100 items. */
  private pageOf(items: unknown[], query: URLSearchParams): Answer {
    const page = Number(query.get('page') ?? 1);
    const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
    const slice = items.slice((page - 1) * pageSize, page * pageSize);
    return { status: 200, body: { items: slice, page, pageSize, totalItems: items.length } };
  }

  /** As the api, it tells if the store is published now. */
  private readMe(): unknown {
    const { user, store } = this.person!;
    return { user, store: store && { ...store, isPublished: this.settings.isPublished } };
  }

  /** Stores the values as the api does: the phone only with digits, and nothing as `null`. */
  private saveSettings(body: string): typeof SETTINGS {
    const values = JSON.parse(body) as typeof SETTINGS;
    // As in `marca-da-loja/design.md`: without the field, what is saved stays.
    const { logoPhotoId = this.settings.logoPhotoId, brandColor = this.settings.brandColor } =
      values;
    const logoUrl = logoPhotoId && `${this.url}${STORAGE_PATH}${logoPhotoId}-small`;
    this.settings = {
      ...values,
      logoPhotoId,
      logoUrl,
      brandColor,
      phone: values.phone?.replace(/[()\s-]/g, '') || null,
      pickupAddress: values.pickupAddress?.trim() || null,
      isPublished: this.settings.isPublished,
    };
    if (this.person?.store) this.person.store = { ...this.person.store, name: values.name };
    return this.settings;
  }

  private createStore(body: string, ownerName: string): void {
    const { storeName, slug } = JSON.parse(body) as { storeName: string; slug: string };
    this.person = {
      user: { name: ownerName },
      store: { name: storeName, slug, role: 'owner', ownerName, timezone: TIMEZONE },
    };
  }
}
