import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import ProjectsService from "#/api/projects-service/projects-service.api";
import AgentServerConversationService from "#/api/conversation-service/agent-server-conversation-service.api";
import type { AppConversation } from "#/api/conversation-service/agent-server-conversation-service.types";
import { resolveNewConversationWorkspace } from "#/api/conversation-workspace";
import { buildConversationLaunchPolicies } from "#/api/agent-server-adapter";
import SettingsService from "#/api/settings-service/settings-service.api";
import { conversationMention } from "#/components/features/markdown/conversation-mention";
import { useActiveBackend } from "#/contexts/active-backend-context";
import { useNavigation } from "#/context/navigation-context";
import { useBackendScopedPath } from "#/hooks/use-backend-scoped-path";
import {
  projectsQueryRoot,
  useProjectsEnabled,
} from "#/hooks/query/use-projects";
import { I18nKey } from "#/i18n/declaration";
import { displayApiErrorToast } from "#/utils/custom-toast-handlers";
import { randomUUID } from "#/utils/random-uuid";

type TurnIntoProjectSource = Pick<
  AppConversation,
  "id" | "title" | "tags" | "selected_workspace"
>;

/** The user's first message to the new coordinator. */
export const turnIntoProjectMessage = (conversation: TurnIntoProjectSource) =>
  `Turn ${conversationMention(conversation.title, conversation.id)} into a project.`;

/**
 * Turns a conversation into a project: creates a project named after it,
 * starts its coordinator, sends the coordinator the user's first message,
 * which mentions the conversation, and opens the coordinator. The
 * conversation itself stays where it is; the coordinator reads it through
 * the mention.
 */
export function useTurnIntoProject() {
  const { t } = useTranslation("openhands");
  const queryClient = useQueryClient();
  const { backend } = useActiveBackend();
  const { navigate } = useNavigation();
  const scopedPath = useBackendScopedPath();
  const enabled = useProjectsEnabled();

  const mutation = useMutation({
    mutationFn: async (conversation: TurnIntoProjectSource) => {
      // The coordinator works in the conversation's own folder when it has
      // one, else in a new folder like any new conversation.
      const [{ workingDir }, settings] = await Promise.all([
        resolveNewConversationWorkspace({
          conversationId: randomUUID(),
          workingDir: conversation.selected_workspace || undefined,
        }),
        SettingsService.getSettings(),
      ]);
      const name =
        conversation.title?.trim() || t(I18nKey.PROJECTS$UNTITLED_PROJECT);
      const project = await ProjectsService.createProject({
        name,
        coordinator: {
          working_dir: workingDir,
          title: name,
          ...buildConversationLaunchPolicies(settings),
        },
      });
      const coordinatorId = project.coordinator_conversation_id;
      if (!coordinatorId) throw new Error("The project has no coordinator.");
      await AgentServerConversationService.sendMessage(coordinatorId, {
        role: "user",
        content: [{ type: "text", text: turnIntoProjectMessage(conversation) }],
      });
      return coordinatorId;
    },
    meta: { disableToast: true },
    onSuccess: (coordinatorId) => {
      queryClient.invalidateQueries({ queryKey: projectsQueryRoot(backend) });
      navigate(scopedPath(`/conversations/${coordinatorId}`));
    },
    onError: (error) =>
      displayApiErrorToast(error, t(I18nKey.PROJECTS$TURN_INTO_FAILED)),
  });

  return {
    /** Undefined while Projects is off. */
    turnIntoProject: enabled ? mutation.mutate : undefined,
    isPending: mutation.isPending,
    pendingId: mutation.isPending ? mutation.variables?.id : undefined,
  };
}
