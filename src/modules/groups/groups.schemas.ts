import { Static, Type } from "@sinclair/typebox";
import { RoleSchema, UuidSchema } from "../../shared/api/schemas";

export const GroupParams = Type.Object({
  groupId: UuidSchema,
});

export const JoinGroupBody = Type.Object({
  groupCode: Type.String({ minLength: 1, maxLength: 20 }),
});

export const CreateGroupBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 100 }),
  description: Type.Optional(Type.String()),
});

export const UpdateGroupBody = Type.Object({
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 100 })),
  description: Type.Optional(Type.Union([Type.String(), Type.Null()])),
});

export const MemberParams = Type.Object({
  groupId: UuidSchema,
  memberId: UuidSchema,
});

const groupListProperties = {
  id: UuidSchema,
  name: Type.String(),
  code: Type.String(),
  // Автора могли видалити — тоді замість порожнього об'єкта йде null.
  author: Type.Union([
    Type.Object({
      name: Type.String(),
      surname: Type.String(),
    }),
    Type.Null(),
  ]),
  membersCount: Type.Integer({ minimum: 0 }),
};

export const GroupListResponse = Type.Array(Type.Object(groupListProperties));

export const GroupDetailsResponse = Type.Object({
  ...groupListProperties,
  description: Type.Union([Type.String(), Type.Null()]),
});

export const GroupMembersResponse = Type.Array(
  Type.Object({
    id: UuidSchema,
    name: Type.String(),
    surname: Type.String(),
    role: RoleSchema,
  }),
);

export type GroupListResponse = Static<typeof GroupListResponse>;
export type GroupDetailsResponse = Static<typeof GroupDetailsResponse>;
export type GroupMembersResponse = Static<typeof GroupMembersResponse>;
export type GroupParams = Static<typeof GroupParams>;
export type JoinGroupBody = Static<typeof JoinGroupBody>;
export type CreateGroupBody = Static<typeof CreateGroupBody>;
export type UpdateGroupBody = Static<typeof UpdateGroupBody>;
export type MemberParams = Static<typeof MemberParams>;
