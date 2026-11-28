# ChatClient

A React and TypeScript single-page client for ChatService, a real-time chat backend (the `ChatService` repo). Users register and sign in, create public or password-protected rooms, share rooms with invite links, send direct messages, and see who is online and who is typing, all over one SignalR connection.

## Features

- Register (signs you in straight away) and sign in, with the API's validation errors shown inline.
- Rooms: create public or private (password) rooms, browse and join public rooms, join private rooms with the password or an invite link, leave a room.
- Invite links: `<origin>/invite/<code>` previews the room and joins it without the password.
- Direct messages: start a conversation from the user search or by clicking a room member.
- Live updates: messages, typing indicators, members joining and leaving, online and offline status, and unread badges for rooms and conversations you are not looking at.
- Message history with "Load older messages", grouped by sender and day.
- Responsive down to 375 px: the sidebar becomes a drawer and the members panel an overlay.

## Tech stack

- React 18, TypeScript (strict), Vite 6
- React Router 7
- `openapi-fetch` for REST, with types generated from ChatService's OpenAPI document by `openapi-typescript`
- TanStack Query for server state (rooms, conversations, message history)
- `@microsoft/signalr` for the chat hub
- ESLint
- Plain CSS with design tokens as CSS variables (`src/index.css`)

## Structure

```
src/
  api/          generated schema, openapi-fetch client with auth middleware, auth calls, queries and mutations, error helpers
  auth/         single-flight cookie refresh, session expiry
  contexts/     AuthProvider (session), ChatProvider (hub connection, presence, unread counts, cache updates from hub events)
  components/
    Auth/       sign-in and registration pages
    Layout/     app shell (sidebar + outlet)
    Sidebar/    rooms, direct messages, create/browse/new-message dialogs
    Rooms/      room view, join prompt, members panel
    Direct/     direct-message view
    Chat/       message list, composer, paging and typing hooks
    Invite/     invite-link page
    ui/         avatar, icons, modal
  lib/          formatting and navigation helpers
  App.tsx       routes
```

Routes: `/login`, `/register`, and the protected `/` (home), `/rooms/:roomId`, `/dm/:userId` and `/invite/:code`. A signed-out visitor to a protected route is sent to `/login` and brought back after signing in.

## Prerequisites

- Node.js and npm
- A running ChatService instance (see its README)

## Running locally

```bash
npm install
npm run dev       # Vite dev server, http://localhost:5173
npm run build     # type-check and production build
npm run lint
npm run preview   # serve the production build
npm run gen:api   # regenerate src/api/schema.d.ts (ChatService must be running on localhost:5223)
```

Run `npm run gen:api` after any ChatService API change and commit the result.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5223` | ChatService origin. REST calls go to `<VITE_API_URL>/api/v1`, the hub is `<VITE_API_URL>/chat`. |

Copy `.env.example` to `.env.local` to override it. ChatService's CORS policy allows only `http://localhost:5173`, so keep the dev server on that port.

## How it talks to ChatService

All REST routes are under `/api/v1`; ids are GUID strings and timestamps are `...OnUtc`. Request and response types come from `src/api/schema.d.ts`, generated from the API's OpenAPI document.

- **Auth flow:**
  - The client never handles a token. `POST /api/v1/auth/login` sets two httpOnly cookies (access token for 15 minutes, refresh token), and every request sends them (`credentials: 'include'`), so page scripts never see either. Nothing is stored in `localStorage` or `sessionStorage`.
  - Every request also sends `X-CSRF: 1` (`src/api/csrf.ts`); ChatService rejects writes without it.
  - On app start the client loads `GET /api/v1/users/me`: success signs in, a 401 that a refresh can't fix shows the login page.
  - An `openapi-fetch` middleware (`src/api/client.ts`) handles a 401 on non-auth requests: one shared refresh (concurrent requests share it, because each refresh rotates the cookie), one retry of the original request, sign-out if the refresh fails. Auth endpoints are never retried.
  - The hub connection sends the cookie too. Its handshake can't go through the 401 retry, so before every (re)connect the client renews the cookies if they may be near expiry (`ensureFreshSession`, run from SignalR's `accessTokenFactory`, which returns no token).
  - Log out calls `POST /api/v1/auth/logout` (the server clears both cookies), stops the hub connection and clears the query cache.
- **Server state:** TanStack Query holds the current user, rooms, room details, direct conversations, user search, invite previews and message history (`useInfiniteQuery`; live hub messages are written into the newest page). Mutations (create, join, leave, join by invite) invalidate the room queries.
- **Errors:** ProblemDetails (RFC 9457) with a stable `code`; validation errors carry per-field `errors` shown next to the inputs (`src/api/errors.ts`).
- **Users:** `GET /api/v1/users?search=` (by name) for the new-message search.
- **Rooms:** `GET /api/v1/rooms`, `POST /api/v1/rooms` (returns the new id), `GET /api/v1/rooms/{id}`, `POST /api/v1/rooms/{id}/join`, `DELETE /api/v1/rooms/{id}/membership`, `GET /api/v1/rooms/{id}/messages?page&pageSize`, and the invite pair `GET /api/v1/rooms/invites/{code}` and `POST /api/v1/rooms/invites/{code}/join`.
- **Direct messages:** `GET /api/v1/conversations/direct` and `GET /api/v1/conversations/direct/{userId}/messages?page&pageSize`.
- **Chat hub (`/chat`):** one connection per signed-in user. The server adds the connection to every member room's group, including rooms joined later over REST. The client invokes `SendRoomMessage`, `SendDirectMessage`, `Typing`, `TypingDirect` and `GetOnlineUsers`, and listens for `ReceiveMessage`, `ReceiveDirectMessage`, `UserTyping`, `UserTypingDirect`, `UserJoinedRoom`, `UserLeftRoom`, `UserOnline` and `UserOffline`. Join and leave events and hub reconnects invalidate the cached queries.

Any change to an API call, DTO field or hub method must match the ChatService controllers and `ChatHub`.

## Known limitations

- The auth cookies are `Secure` and `SameSite=Strict`: sign-in over plain http works only on `localhost`, and the client must be served from the same site as the API. Tabs take turns refreshing the rotating cookie through a Web Lock; in a browser without `navigator.locks`, two tabs refreshing at the same moment can race and end the session.
- Unread counts live in memory and reset on reload.
- There are no tests.
