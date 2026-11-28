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
- Axios for REST calls
- `@microsoft/signalr` for the chat hub
- `jwt-decode` to read user claims from the access token
- ESLint
- Plain CSS with design tokens as CSS variables (`src/index.css`)

## Structure

```
src/
  api/          axios client, typed calls (auth, rooms, users, conversations), API types, error helpers
  auth/         token decoding (claims, expiry)
  contexts/     AuthProvider (session), ChatProvider (hub connection, rooms, DMs, presence, unread counts)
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
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5223` | ChatService origin. REST calls go to `<VITE_API_URL>/api`, the hub is `<VITE_API_URL>/chat`. |

Copy `.env.example` to `.env.local` to override it. ChatService's CORS policy allows only `http://localhost:5173`, so keep the dev server on that port.

## How it talks to ChatService

- **Auth:** `POST /api/users/register` and `POST /api/users/login`. The token is stored in `localStorage` and sent as a bearer header. A 401 from any other call signs the user out; the session also ends when the token expires (there is no refresh flow).
- **Users:** `GET /api/users?search=` for the new-message search.
- **Rooms:** `GET /api/rooms`, `POST /api/rooms`, `GET /api/rooms/{id}`, `POST /api/rooms/{id}/join`, `DELETE /api/rooms/{id}/membership`, `GET /api/rooms/{id}/messages?page&pageSize`, and the invite pair `GET /api/rooms/invites/{code}` and `POST /api/rooms/invites/{code}/join`.
- **Direct messages:** `GET /api/conversations/direct` and `GET /api/conversations/direct/{userId}/messages?page&pageSize`.
- **Chat hub (`/chat`):** one connection per signed-in user, token passed through `accessTokenFactory`. The server adds the connection to every member room's group, including rooms joined later over REST. The client invokes `SendRoomMessage`, `SendDirectMessage`, `Typing`, `TypingDirect` and `GetOnlineUsers`, and listens for `ReceiveMessage`, `ReceiveDirectMessage`, `UserTyping`, `UserTypingDirect`, `UserJoinedRoom`, `UserLeftRoom`, `UserOnline` and `UserOffline`.

Any change to an API call, DTO field or hub method must match the ChatService controllers and `ChatHub`.

## Known limitations

- The access token is kept in `localStorage`, and there is no refresh token.
- Unread counts live in memory and reset on reload.
- There are no tests.
