import { FolderKanban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useActiveConversation } from "#/hooks/query/use-active-conversation";
import {
  turnIntoProjectLabel,
  useTurnIntoProjectCommand,
} from "#/hooks/mutation/use-turn-into-project";

/**
 * "Turn into project" under the composer of a conversation that is in no
 * project, while Projects is on; "Open project" once it was turned into one.
 */
export function TurnIntoProjectLink() {
  const { t } = useTranslation("openhands");
  const { data: conversation } = useActiveConversation();
  const command = useTurnIntoProjectCommand(conversation);
  if (!command) return null;
  return (
    <div className="flex justify-end px-2 pt-1.5">
      <button
        type="button"
        data-testid="turn-into-project-link"
        data-action={command.action}
        onClick={command.run}
        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-muted transition-colors hover:text-foreground"
      >
        <FolderKanban className="h-3.5 w-3.5" aria-hidden />
        {t(turnIntoProjectLabel(command.action))}
      </button>
    </div>
  );
}
