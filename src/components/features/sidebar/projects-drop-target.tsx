import React from "react";
import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import {
  TURN_INTO_PROJECT_DRAG_TYPE,
  useTurnIntoProjectStore,
} from "#/stores/turn-into-project-store";
import { cn } from "#/utils/utils";

/**
 * Wraps the sidebar's Projects row: while a conversation that can become a
 * project is dragged, the row says it takes it, and dropping it there opens
 * the Turn into project dialog.
 */
export function ProjectsDropTarget({
  collapsed,
  children,
}: {
  collapsed: boolean;
  children: React.ReactNode;
}) {
  const { t } = useTranslation("openhands");
  const dragged = useTurnIntoProjectStore((state) => state.dragged);
  const setDragged = useTurnIntoProjectStore((state) => state.setDragged);
  const open = useTurnIntoProjectStore((state) => state.open);
  const [over, setOver] = React.useState(false);

  React.useEffect(() => {
    if (!dragged) setOver(false);
  }, [dragged]);

  const accepts = (event: React.DragEvent) =>
    !!dragged && event.dataTransfer.types.includes(TURN_INTO_PROJECT_DRAG_TYPE);

  return (
    <div
      data-testid="projects-drop-target"
      data-drop-state={(over && "over") || (dragged && "ready") || undefined}
      onDragEnter={(event) => {
        if (accepts(event)) setOver(true);
      }}
      onDragOver={(event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        const { dataTransfer } = event;
        dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOver(false);
        }
      }}
      onDrop={(event) => {
        if (!accepts(event) || !dragged) return;
        event.preventDefault();
        open(dragged);
        setDragged(null);
      }}
      className={cn(
        "rounded-md outline-offset-1 transition-colors",
        dragged && "outline-dashed outline-1 outline-border",
        over && "bg-contrast/10 outline-solid outline-contrast",
      )}
    >
      {children}
      {dragged && !collapsed && (
        <p
          data-testid="projects-drop-hint"
          className="px-3 pb-1.5 text-xs text-muted"
        >
          {t(
            over
              ? I18nKey.PROJECTS$DROP_TO_TURN_INTO_NOW
              : I18nKey.PROJECTS$DROP_TO_TURN_INTO,
          )}
        </p>
      )}
    </div>
  );
}
