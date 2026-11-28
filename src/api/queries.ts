import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from './client';
import { getErrorMessage } from './errors';
import type { DirectConversation, Message, MessagePage, RoomDetails, RoomSummary, UserSummary } from './types';
import { unwrap } from './unwrap';

export const PAGE_SIZE = 50;

export const queryKeys = {
  me: ['users', 'me'] as const,
  userSearch: (search: string) => ['users', 'search', search] as const,
  /** Prefix of the room list and every room's details. */
  rooms: ['rooms'] as const,
  roomList: ['rooms', 'list'] as const,
  room: (roomId: string) => ['rooms', 'detail', roomId] as const,
  invite: (code: string) => ['invites', code] as const,
  directs: ['directs'] as const,
  messages: (kind: ThreadKind, id: string) => ['messages', kind, id] as const,
};

// Queries ------------------------------------------------------------------------------------------

export const meQueryOptions = {
  queryKey: queryKeys.me,
  queryFn: async () => unwrap(await api.GET('/api/v1/users/me')),
  staleTime: Infinity,
};

const toRoomSummary = (room: Omit<RoomSummary, 'memberCount'> & { memberCount: number | string }): RoomSummary => ({
  ...room,
  memberCount: Number(room.memberCount),
});

export const useRooms = () => {
  const query = useQuery({
    queryKey: queryKeys.roomList,
    queryFn: async (): Promise<RoomSummary[]> => unwrap(await api.GET('/api/v1/rooms')).map(toRoomSummary),
  });
  return { rooms: query.data ?? [], roomsLoaded: !query.isPending, refetchRooms: query.refetch };
};

export const useDirects = () => {
  const query = useQuery({
    queryKey: queryKeys.directs,
    queryFn: async (): Promise<DirectConversation[]> => unwrap(await api.GET('/api/v1/conversations/direct')),
  });
  return query.data ?? [];
};

/** Room details; pass `undefined` for an invalid id to skip the request. */
export const useRoom = (roomId: string | undefined) =>
  useQuery({
    queryKey: queryKeys.room(roomId ?? ''),
    queryFn: async (): Promise<RoomDetails> =>
      unwrap(await api.GET('/api/v1/rooms/{id}', { params: { path: { id: roomId as string } } })),
    enabled: roomId !== undefined,
  });

export const useInvite = (code: string) =>
  useQuery({
    queryKey: queryKeys.invite(code),
    queryFn: async (): Promise<RoomSummary> =>
      toRoomSummary(
        unwrap(await api.GET('/api/v1/rooms/invites/{inviteCode}', { params: { path: { inviteCode: code } } })),
      ),
    // An invite preview must not be served from an old cache entry (membership may have changed).
    gcTime: 0,
  });

export const useUserSearch = (search: string) => {
  const term = search.trim();
  return useQuery({
    queryKey: queryKeys.userSearch(term),
    queryFn: async (): Promise<UserSummary[]> =>
      unwrap(await api.GET('/api/v1/users', { params: { query: term ? { search: term } : {} } })),
    placeholderData: keepPreviousData,
  });
};

// Mutations ----------------------------------------------------------------------------------------

const passwordOrNull = (password?: string | null) => (password && password.trim().length > 0 ? password : null);

/**
 * Membership changes. The server adds or removes all of the user's hub connections to the room's group
 * itself, so no hub call is needed; these only refresh the cached room list and details.
 */
export const useRoomActions = () => {
  const queryClient = useQueryClient();
  const refreshRooms = () => queryClient.invalidateQueries({ queryKey: queryKeys.rooms });

  const create = useMutation({
    mutationFn: async ({ name, password }: { name: string; password: string | null }) =>
      unwrap(await api.POST('/api/v1/rooms', { body: { name, password: passwordOrNull(password) } })),
    onSuccess: refreshRooms,
  });

  const join = useMutation({
    mutationFn: async ({ roomId, password }: { roomId: string; password?: string | null }) =>
      toRoomSummary(
        unwrap(
          await api.POST('/api/v1/rooms/{id}/join', {
            params: { path: { id: roomId } },
            body: { password: passwordOrNull(password) },
          }),
        ),
      ),
    onSuccess: refreshRooms,
  });

  const joinInvite = useMutation({
    mutationFn: async (code: string) =>
      toRoomSummary(
        unwrap(await api.POST('/api/v1/rooms/invites/{inviteCode}/join', { params: { path: { inviteCode: code } } })),
      ),
    onSuccess: refreshRooms,
  });

  const leave = useMutation({
    mutationFn: async (roomId: string) => {
      unwrap(await api.DELETE('/api/v1/rooms/{id}/membership', { params: { path: { id: roomId } } }));
    },
    // Not awaited and not touching the room details: the caller leaves the room page first (see `forgetRoom`).
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.roomList }),
  });

  /** Drops a left room's cached details, which still say the user is a member. Call after navigating away. */
  const forgetRoom = (roomId: string) => queryClient.removeQueries({ queryKey: queryKeys.room(roomId) });

  return {
    create: create.mutateAsync,
    join: join.mutateAsync,
    joinInvite: joinInvite.mutateAsync,
    leave: leave.mutateAsync,
    forgetRoom,
  };
};

// Message history ----------------------------------------------------------------------------------

export type ThreadKind = 'room' | 'dm';

const byTime = (a: Message, b: Message) => new Date(a.createdOnUtc).getTime() - new Date(b.createdOnUtc).getTime();

const fetchMessages = async (kind: ThreadKind, id: string, page: number): Promise<MessagePage> => {
  const query = { page, pageSize: PAGE_SIZE };
  return kind === 'room'
    ? unwrap(await api.GET('/api/v1/rooms/{id}/messages', { params: { path: { id }, query } }))
    : unwrap(await api.GET('/api/v1/conversations/direct/{userId}/messages', { params: { path: { userId: id }, query } }));
};

type MessageCache = { pages: MessagePage[]; pageParams: number[] };

/**
 * Paged history for one thread. Page 1 is the newest messages and each page comes oldest-first, so
 * `data.pages[0]` is the newest page. Live hub messages are written into that page with `append`.
 */
export const useMessageThread = (kind: ThreadKind, id: string) => {
  const queryClient = useQueryClient();
  const key = queryKeys.messages(kind, id);

  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchMessages(kind, id, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, lastPageParam) => (last.hasMore ? lastPageParam + 1 : undefined),
  });

  // Offset paging can repeat a message across pages when new ones arrive between loads, so de-duplicate.
  const messages = useMemo(() => {
    const byId = new Map<string, Message>();
    for (const page of [...(query.data?.pages ?? [])].reverse()) {
      for (const message of page.messages) byId.set(message.id, message);
    }
    return [...byId.values()].sort(byTime);
  }, [query.data]);

  const append = (message: Message) => {
    // The first page is still loading (or was never loaded): refetch so the message isn't lost.
    if (!queryClient.getQueryData<MessageCache>(key)?.pages.length) {
      void queryClient.invalidateQueries({ queryKey: key });
      return;
    }
    queryClient.setQueryData<MessageCache>(key, (cache) => {
      if (!cache?.pages.length || cache.pages.some((page) => page.messages.some((m) => m.id === message.id)))
        return cache;
      const [newest, ...older] = cache.pages;
      return { ...cache, pages: [{ ...newest, messages: [...newest.messages, message] }, ...older] };
    });
  };

  return {
    messages,
    hasMore: query.hasNextPage,
    loading: query.isPending,
    loadingOlder: query.isFetchingNextPage,
    /** The initial load failed: the thread is unusable. */
    error: query.isError && !query.data ? getErrorMessage(query.error, 'Could not load messages.') : null,
    /** Loading older messages failed: the thread still works. */
    olderError: query.isFetchNextPageError ? getErrorMessage(query.error, 'Could not load older messages.') : null,
    loadOlder: () => void query.fetchNextPage(),
    append,
  };
};
