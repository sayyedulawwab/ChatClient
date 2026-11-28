// Shapes returned by ChatService. Keep in step with its controllers and ChatHub.

export interface ApiError {
  name: string;
  description: string;
  code: number;
  errors?: ApiError[];
}

export interface AccessTokenResponse {
  accessToken: string;
  username: string;
}

export interface UserSummary {
  id: number;
  name: string;
}

export type MemberRole = 'Admin' | 'Member';

export interface Member {
  userId: number;
  name: string;
  role: MemberRole;
  joinedOn: string;
}

export interface RoomSummary {
  id: number;
  name: string;
  isPrivate: boolean;
  memberCount: number;
  isMember: boolean;
}

export interface RoomDetails {
  id: number;
  name: string;
  isPrivate: boolean;
  isMember: boolean;
  inviteCode: string | null;
  createdOn: string;
  members: Member[];
}

export interface Message {
  id: string;
  conversationId: string;
  roomId: number | null;
  senderId: number;
  senderName: string;
  content: string;
  createdOn: string;
}

export interface MessagePage {
  messages: Message[];
  hasMore: boolean;
}

export interface DirectConversation {
  conversationId: string;
  userId: number;
  userName: string;
  lastMessage: Message | null;
  updatedOn: string;
}
