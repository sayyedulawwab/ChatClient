// App types derived from the generated OpenAPI schema (`npm run gen:api`); don't hand-write DTOs here.
import type { components } from './schema';

type Schemas = components['schemas'];

export type UserSummary = Schemas['UserResponse'];
export type Member = Schemas['MemberResponse'];
export type RoomDetails = Schemas['RoomDetailsResponse'];
export type Message = Schemas['MessageResponse'];
export type MessagePage = Schemas['MessagePageResponse'];
export type DirectConversation = Schemas['DirectConversationResponse'];

/** The generated schema types `memberCount` as `number | string`; the API always sends a number. */
export type RoomSummary = Omit<Schemas['RoomSummaryResponse'], 'memberCount'> & { memberCount: number };

/** The schema leaves `role` as a plain string; these are the values the API sends. */
export type MemberRole = 'Admin' | 'Member';
