import { FolderKanban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useActiveConversation } from "#/hooks/query/use-active-conversation";
import { useTurnIntoProject } from "#/hooks/mutation/use-turn-into-project";
import { I18nKey } from "#/i18n/declaration";

/**
 * "Turn into project" under the composer of a conversation that is in no
 * project, while Projects is on.
 */
export function TurnIntoProjectLink() {
  const { t } = useTranslation("openhands");
  const { data: conversation } = useActiveConversation();
  const { turnIntoProject, isPending } = useTurnIntoProject();
  if (!turnIntoProject || !conversation || conversation.tags?.project) {
    return null;
  }
  return (
    <div className="flex justify-end px-2 pt-1.5">
      <button
        type="button"
        data-testid="turn-into-project-link"
        disabled={isPending}
        aria-busy={isPending}
        onClick={() => turnIntoProject(conversation)}
        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-muted transition-colors hover:text-foreground disabled:cursor-wait disabled:opacity-70"
      >
        <FolderKanban className="h-3.5 w-3.5" aria-hidden />
        {t(
          isPending
            ? I18nKey.PROJECTS$TURNING_INTO
            : I18nKey.PROJECTS$TURN_INTO,
        )}
      </button>
    </div>
  );
}
