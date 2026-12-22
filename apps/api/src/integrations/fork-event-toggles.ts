import { z } from "../openapi";
import {
  type ForkChatEventKey,
  forkChatEventKeys,
} from "../plugins/chat/fork-chat-events";

// API schema entries for the fork's extra notification toggles.
export const forkIntegrationEvents = Object.fromEntries(
  forkChatEventKeys.map((key) => [key, z.boolean()]),
) as Record<ForkChatEventKey, z.ZodBoolean>;
