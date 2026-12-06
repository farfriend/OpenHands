import { FolderKanban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ContextMenuListItem } from "#/components/features/context-menu/context-menu-list-item";
import { useActiveConversation } from "#/hooks/query/use-active-conversation";
import {
  turnIntoProjectLabel,
  useTurnIntoProjectCommand,
} from "#/hooks/mutation/use-turn-into-project";
import { Divider } from "#/ui/divider";

/**
 * Turn into project (or Open project) at the foot of the composer's profile
 * menus, for the open conversation; nothing while Projects is off.
 */
export function TurnIntoProjectMenuItem({
  onClose,
  dividerInset,
}: {
  onClose: () => void;
  dividerInset?: React.ComponentProps<typeof Divider>["inset"];
}) {
  const { t } = useTranslation("openhands");
  const { data: conversation } = useActiveConversation();
  const command = useTurnIntoProjectCommand(conversation);
  if (!command) return null;
  return (
    <>
      <Divider inset={dividerInset} />
      <li className="text-sm">
        <ContextMenuListItem
          testId="chat-input-turn-into-project"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onClose();
            command.run();
          }}
        >
          <span className="flex items-center gap-2">
            <FolderKanban className="size-4 shrink-0" aria-hidden />
            <span>{t(turnIntoProjectLabel(command.action))}</span>
          </span>
        </ContextMenuListItem>
      </li>
    </>
  );
}
