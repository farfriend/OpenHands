import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import ProjectsService, {
  projectIdKey,
} from "#/api/projects-service/projects-service.api";
import AgentServerConversationService from "#/api/conversation-service/agent-server-conversation-service.api";
import { resolveNewConversationWorkspace } from "#/api/conversation-workspace";
import { buildConversationLaunchPolicies } from "#/api/agent-server-adapter";
import SettingsService from "#/api/settings-service/settings-service.api";
import { conversationMention } from "#/components/features/markdown/conversation-mention";
import { useActiveBackend } from "#/contexts/active-backend-context";
import { useNavigation } from "#/context/navigation-context";
import {
  projectsQueryRoot,
  useProjects,
  useProjectsEnabled,
} from "#/hooks/query/use-projects";
import { I18nKey } from "#/i18n/declaration";
import {
  useTurnIntoProjectStore,
  type TurnIntoProjectSource,
} from "#/stores/turn-into-project-store";
import { displayApiErrorToast } from "#/utils/custom-toast-handlers";
import { projectPath } from "#/utils/project-paths";
import { randomUUID } from "#/utils/random-uuid";

/**
 * Tag a conversation gets once it was turned into a project: the project's
 * id. It does not make the conversation a member; only the coordinator
 * starts the project's conversations. Canvas reads it to offer "Open
 * project" instead of turning the conversation into a second project.
 */
export const TURNED_INTO_PROJECT_TAG = "turnedintoproject";

/**
 * The coordinator's first message: system information naming the
 * conversation the user started the project from. Same wording as Agent
 * Server's own, for servers that do not compose it yet.
 */
export function turnIntoProjectMessage(
  conversation: Pick<TurnIntoProjectSource, "id" | "title">,
) {
  const hex = conversation.id.toLowerCase().replace(/-/g, "");
  return (
    `[System: the user started this project from the conversation ` +
    `${conversationMention(conversation.title, conversation.id)}.] Read ` +
    `that conversation with read_conversation. If you need more of its ` +
    `history than that returns, look the conversation up on this server by ` +
    `its id, ${hex}, for example with the OpenHands SDK skill. A ` +
    `suggestion for your first step: save what is useful there to project ` +
    `memory, such as the user's goal, preferences and decisions, so later ` +
    `conversations in the project start with it.`
  );
}

export type TurnIntoProjectAction = "turn" | "open";

export interface TurnIntoProjectCommand {
  action: TurnIntoProjectAction;
  run: () => void;
}

/**
 * The Turn into project command of any conversation: undefined while
 * Projects is off and for a conversation that is already in a project. A
 * conversation turned into a project earlier opens that project instead,
 * while the project exists.
 */
export function useTurnIntoProjectCommands() {
  const enabled = useProjectsEnabled();
  const open = useTurnIntoProjectStore((state) => state.open);
  const { navigate } = useNavigation();
  const { data: projects } = useProjects();
  return React.useCallback(
    (
      conversation: TurnIntoProjectSource | null | undefined,
    ): TurnIntoProjectCommand | undefined => {
      if (!enabled || !conversation || conversation.tags?.project) {
        return undefined;
      }
      const projectId = conversation.tags?.[TURNED_INTO_PROJECT_TAG];
      // A deleted project frees the conversation to be turned again; while
      // the list loads, the project is taken to exist.
      const projectExists =
        !!projectId &&
        (!projects ||
          projects.some((p) => projectIdKey(p.id) === projectIdKey(projectId)));
      return projectExists
        ? { action: "open", run: () => navigate(projectPath(projectId)) }
        : { action: "turn", run: () => open(conversation) };
    },
    [enabled, open, navigate, projects],
  );
}

/** {@link useTurnIntoProjectCommands} for one conversation. */
export function useTurnIntoProjectCommand(
  conversation: TurnIntoProjectSource | null | undefined,
) {
  return useTurnIntoProjectCommands()(conversation);
}

export const turnIntoProjectLabel = (action: TurnIntoProjectAction) =>
  action === "open"
    ? I18nKey.PROJECTS$OPEN_ITS_PROJECT
    : I18nKey.PROJECTS$TURN_INTO;

interface TurnIntoProjectInput {
  conversation: TurnIntoProjectSource;
  name: string;
  /** More for the coordinator, after the user's first sentence. */
  note: string;
}

/**
 * Turns a conversation into a project: creates the project, starts its
 * coordinator, sends the coordinator a first message naming the
 * conversation, marks the conversation with the project, and
 * opens the coordinator. The conversation itself stays outside the project;
 * the coordinator reads it through the mention.
 */
export function useTurnIntoProject({ onSuccess }: { onSuccess?: () => void }) {
  const { t } = useTranslation("openhands");
  const queryClient = useQueryClient();
  const { backend } = useActiveBackend();
  const { navigate } = useNavigation();

  return useMutation({
    mutationFn: async ({ conversation, name, note }: TurnIntoProjectInput) => {
      // The coordinator works in the conversation's own folder when it has
      // one, else in a new folder like any new conversation.
      const [{ workingDir }, settings] = await Promise.all([
        resolveNewConversationWorkspace({
          conversationId: randomUUID(),
          workingDir: conversation.selected_workspace || undefined,
        }),
        SettingsService.getSettings(),
      ]);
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
      const send = (text: string) =>
        AgentServerConversationService.sendMessage(coordinatorId, {
          role: "user",
          content: [{ type: "text", text }],
        });
      await send(turnIntoProjectMessage(conversation));
      // The user's own words follow as their own message.
      if (note.trim()) await send(note.trim());
      // Best effort: the project stands without the mark.
      await AgentServerConversationService.updateConversationTags(
        conversation.id,
        { ...conversation.tags, [TURNED_INTO_PROJECT_TAG]: project.id },
      ).catch(() => undefined);
      return coordinatorId;
    },
    meta: { disableToast: true },
    onSuccess: (coordinatorId, { conversation }) => {
      queryClient.invalidateQueries({ queryKey: projectsQueryRoot(backend) });
      queryClient.invalidateQueries({ queryKey: ["user", "conversations"] });
      queryClient.invalidateQueries({
        queryKey: ["user", "conversation", conversation.id],
      });
      onSuccess?.();
      navigate(`/conversations/${coordinatorId}`);
    },
    onError: (error) =>
      displayApiErrorToast(error, t(I18nKey.PROJECTS$TURN_INTO_FAILED)),
  });
}
