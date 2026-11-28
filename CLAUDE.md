# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

React 18 + TypeScript + Vite frontend for ChatService, using `@microsoft/signalr` for the chat hub, `openapi-fetch` for REST and TanStack Query for server state.

- The ChatService origin comes from `VITE_API_URL` (default `http://localhost:5223`), read once in `src/config.ts`; REST is under `/api/v1` and the hub is `/chat`. One hub connection lives in `src/contexts/ChatProvider.tsx`; components subscribe to hub events with `useHubEvent` from `src/contexts/chat.ts`.
- API types are generated from ChatService's OpenAPI document into `src/api/schema.d.ts` (`npm run gen:api`, with the API running); never edit that file. App types in `src/api/types.ts` derive from it. After an API change, regenerate and fix the compile errors. All ids are GUID strings.
- REST goes through `src/api/client.ts` (typed `openapi-fetch` client with the auth middleware) and `unwrap` (turns `{ data, error }` into data or a thrown `ApiError`). Queries and mutations live in `src/api/queries.ts`; components don't call the client directly. Errors are ProblemDetails; read them with the helpers in `src/api/errors.ts`.
- Auth: the access token is held in memory only (`src/auth/accessToken.ts`), never in `localStorage` or `sessionStorage`. The refresh token is an httpOnly cookie that JavaScript never sees; only the calls in `src/api/auth.ts` send it (`credentials: 'include'`). `src/auth/session.ts` has the single-flight refresh used by the 401 retry, app start and the hub's `accessTokenFactory`.
- Hub events and reconnects keep the query cache fresh (`invalidateQueries`, `setQueryData`) instead of component-local refetch code.
- Any change to an API call, DTO field, or hub method or event must match the ChatService controllers and `ChatHub`.
