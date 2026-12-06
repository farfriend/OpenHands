import React from "react";
import { FolderKanban, MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ModalBackdrop } from "#/components/shared/modals/modal-backdrop";
import { ModalBody } from "#/components/shared/modals/modal-body";
import { BrandButton } from "#/components/features/settings/brand-button";
import { useTurnIntoProject } from "#/hooks/mutation/use-turn-into-project";
import { useProjectsEnabled } from "#/hooks/query/use-projects";
import { I18nKey } from "#/i18n/declaration";
import {
  useTurnIntoProjectStore,
  type TurnIntoProjectSource,
} from "#/stores/turn-into-project-store";
import {
  formControlFieldClassName,
  formControlMultilineFieldClassName,
} from "#/utils/form-control-classes";
import { cn } from "#/utils/utils";

function TurnIntoProjectModal({
  conversation,
  onClose,
}: {
  conversation: TurnIntoProjectSource;
  onClose: () => void;
}) {
  const { t } = useTranslation("openhands");
  const title = conversation.title?.trim() ?? "";
  const [name, setName] = React.useState(title);
  const [note, setNote] = React.useState("");
  const { mutate: turn, isPending } = useTurnIntoProject({
    onSuccess: onClose,
  });
  const canStart = name.trim().length > 0 && !isPending;
  const start = () => {
    if (canStart) turn({ conversation, name: name.trim(), note });
  };

  return (
    <ModalBackdrop
      onClose={isPending ? () => undefined : onClose}
      aria-label={t(I18nKey.PROJECTS$TURN_INTO)}
    >
      <ModalBody
        width="md"
        testID="turn-into-project-modal"
        className="items-stretch"
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            start();
          }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg font-medium text-foreground">
              <FolderKanban className="h-5 w-5" aria-hidden />
              {t(I18nKey.PROJECTS$TURN_INTO)}
            </h2>
            <p className="text-sm text-muted">
              {t(I18nKey.PROJECTS$TURN_INTO_HINT)}
            </p>
          </div>
          <div
            data-testid="turn-into-project-source"
            className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground"
          >
            <MessageSquare
              className="h-4 w-4 shrink-0 text-muted"
              aria-hidden
            />
            <span className="truncate">
              {title || t(I18nKey.PROJECTS$UNTITLED_PROJECT)}
            </span>
          </div>
          <label className="flex flex-col gap-1.5 text-sm text-foreground">
            {t(I18nKey.PROJECTS$NAME)}
            <input
              data-testid="turn-into-project-name"
              className={formControlFieldClassName}
              value={name}
              maxLength={256}
              required
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-foreground">
            {t(I18nKey.PROJECTS$TURN_INTO_NOTE)}
            <textarea
              data-testid="turn-into-project-note"
              className={cn(
                formControlMultilineFieldClassName,
                "min-h-20 px-3 py-2 text-sm text-contrast",
              )}
              value={note}
              maxLength={4096}
              placeholder={t(I18nKey.PROJECTS$TURN_INTO_NOTE_PLACEHOLDER)}
              onChange={(event) => setNote(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  start();
                }
              }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <BrandButton
              type="button"
              variant="secondary"
              onClick={onClose}
              isDisabled={isPending}
            >
              {t(I18nKey.BUTTON$CANCEL)}
            </BrandButton>
            <BrandButton
              testId="turn-into-project-start"
              type="submit"
              variant="primary"
              isDisabled={!canStart}
              aria-busy={isPending}
            >
              {t(
                isPending
                  ? I18nKey.PROJECTS$TURNING_INTO
                  : I18nKey.PROJECTS$TURN_INTO_START,
              )}
            </BrandButton>
          </div>
        </form>
      </ModalBody>
    </ModalBackdrop>
  );
}

/** The app's one Turn into project dialog, open while the store says so. */
export function TurnIntoProjectHost() {
  const enabled = useProjectsEnabled();
  const source = useTurnIntoProjectStore((state) => state.source);
  const close = useTurnIntoProjectStore((state) => state.close);
  if (!enabled || !source) return null;
  return (
    <TurnIntoProjectModal
      key={source.id}
      conversation={source}
      onClose={close}
    />
  );
}
