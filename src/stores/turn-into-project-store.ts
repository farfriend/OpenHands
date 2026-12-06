import { create } from "zustand";
import type { AppConversation } from "#/api/conversation-service/agent-server-conversation-service.types";

/** What the Turn into project dialog needs to know about a conversation. */
export type TurnIntoProjectSource = Pick<
  AppConversation,
  "id" | "title" | "tags" | "selected_workspace"
>;

interface TurnIntoProjectStore {
  /** The conversation the dialog is open for, or null while it is closed. */
  source: TurnIntoProjectSource | null;
  open: (source: TurnIntoProjectSource) => void;
  close: () => void;
}

/**
 * One Turn into project dialog for the whole app: the conversation menus,
 * the link under the composer and the command menu all open it.
 */
export const useTurnIntoProjectStore = create<TurnIntoProjectStore>()(
  (set) => ({
    source: null,
    open: (source) => set({ source }),
    close: () => set({ source: null }),
  }),
);
