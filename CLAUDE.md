# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

React 18 + TypeScript + Vite frontend for ChatService, using `@microsoft/signalr` for the chat hub.

- The ChatService origin comes from `VITE_API_URL` (default `http://localhost:5223`), read once in `src/config.ts`; REST is under `/api` and the hub is `/chat`. One hub connection lives in `src/contexts/ChatProvider.tsx`; components subscribe to hub events with `useHubEvent` from `src/contexts/chat.ts`.
- Any change to an API call, DTO field, or hub method or event must match the ChatService controllers and `ChatHub`.
