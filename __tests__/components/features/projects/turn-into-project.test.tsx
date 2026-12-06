import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TurnIntoProjectLink } from "#/components/features/chat/turn-into-project-link";
import { TurnIntoProjectHost } from "#/components/features/projects/turn-into-project-modal";
import ProjectsService, {
  type Project,
} from "#/api/projects-service/projects-service.api";
import AgentServerConversationService from "#/api/conversation-service/agent-server-conversation-service.api";
import SettingsService from "#/api/settings-service/settings-service.api";
import { NavigationProvider } from "#/context/navigation-context";
import { DEFAULT_SETTINGS } from "#/services/settings";
import { useTurnIntoProjectStore } from "#/stores/turn-into-project-store";

const { state } = vi.hoisted(() => ({
  state: {
    projectsOn: true,
    conversation: null as null | {
      id: string;
      title: string | null;
      tags: Record<string, string>;
      selected_workspace: string | null;
    },
  },
}));

vi.mock("#/api/conversation-workspace", () => ({
  resolveNewConversationWorkspace: vi.fn(
    async ({ workingDir }: { workingDir?: string }) => ({
      workingDir: workingDir ?? "/work/new",
    }),
  ),
}));
vi.mock("#/contexts/active-backend-context", () => ({
  useActiveBackend: () => ({ backend: { id: "local", kind: "local" } }),
}));
vi.mock("#/hooks/query/use-experimental-features", () => ({
  useIsExperimentalFeatureEnabled: (key: string) =>
    key === "projects" && state.projectsOn,
}));
vi.mock("#/hooks/query/use-active-conversation", () => ({
  useActiveConversation: () => ({ data: state.conversation }),
}));

const CONVERSATION_ID = "5490d31a-b85b-49a3-a447-f027d73b77ea";
const TITLE = "Markdown notes to static site CLI";

function renderConversation() {
  const navigate = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NavigationProvider
        value={{
          currentPath: `/conversations/${CONVERSATION_ID}`,
          conversationId: CONVERSATION_ID,
          isNavigating: false,
          navigate,
        }}
      >
        <TurnIntoProjectLink />
        <TurnIntoProjectHost />
      </NavigationProvider>
    </QueryClientProvider>,
  );
  return navigate;
}

function mockServer() {
  const create = vi.spyOn(ProjectsService, "createProject").mockResolvedValue({
    id: "p1",
    coordinator_conversation_id: "c0ffee",
  } as Project);
  const send = vi
    .spyOn(AgentServerConversationService, "sendMessage")
    .mockResolvedValue({ role: "user", content: [] });
  const tag = vi
    .spyOn(AgentServerConversationService, "updateConversationTags")
    .mockResolvedValue({} as never);
  return { create, send, tag };
}

describe("Turn into project", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useTurnIntoProjectStore.getState().close();
    state.projectsOn = true;
    state.conversation = {
      id: CONVERSATION_ID,
      title: TITLE,
      tags: { pinned: "true" },
      selected_workspace: "/work/notes",
    };
    vi.spyOn(SettingsService, "getSettings").mockResolvedValue({
      ...DEFAULT_SETTINGS,
      conversation_settings: { confirmation_mode: false },
    } as Awaited<ReturnType<typeof SettingsService.getSettings>>);
  });

  it("starts a coordinator that is told which conversation the project came from, then opens it", async () => {
    const { create, send, tag } = mockServer();
    const navigate = renderConversation();

    await userEvent.click(screen.getByTestId("turn-into-project-link"));
    expect(screen.getByTestId("turn-into-project-name")).toHaveValue(TITLE);
    await userEvent.type(
      screen.getByTestId("turn-into-project-note"),
      "Ship tags first.",
    );
    await userEvent.click(screen.getByTestId("turn-into-project-start"));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/conversations/c0ffee"),
    );
    expect(create).toHaveBeenCalledWith({
      name: TITLE,
      coordinator: expect.objectContaining({
        working_dir: "/work/notes",
        title: TITLE,
      }),
    });
    const text = send.mock.calls[0][1].content[0];
    expect(send.mock.calls[0][0]).toBe("c0ffee");
    expect(text).toMatchObject({ type: "text" });
    expect((text as { text: string }).text).toContain(
      `[${TITLE}](conversation:5490d31ab85b49a3a447f027d73b77ea)`,
    );
    expect(send.mock.calls[1][1].content).toEqual([
      { type: "text", text: "Ship tags first." },
    ]);
    // The conversation keeps its tags and remembers its project.
    expect(tag).toHaveBeenCalledWith(CONVERSATION_ID, {
      pinned: "true",
      turnedintoproject: "p1",
    });
    expect(screen.queryByTestId("turn-into-project-modal")).toBeNull();
  });

  it("keeps the dialog open and sends nothing when the project cannot be created", async () => {
    const { create, send } = mockServer();
    create.mockRejectedValue(new Error("boom"));
    const navigate = renderConversation();

    await userEvent.click(screen.getByTestId("turn-into-project-link"));
    await userEvent.click(screen.getByTestId("turn-into-project-start"));

    await waitFor(() =>
      expect(screen.getByTestId("turn-into-project-start")).toBeEnabled(),
    );
    expect(send).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId("turn-into-project-modal")).toBeInTheDocument();
  });

  it("opens the project a conversation was already turned into", async () => {
    const { create } = mockServer();
    state.conversation!.tags = { turnedintoproject: "p1" };
    const navigate = renderConversation();

    await userEvent.click(screen.getByTestId("turn-into-project-link"));

    expect(navigate).toHaveBeenCalledWith("/projects/p1");
    expect(create).not.toHaveBeenCalled();
  });

  it("is not offered in a conversation that already belongs to a project", () => {
    state.conversation!.tags = { project: "p1" };
    renderConversation();
    expect(screen.queryByTestId("turn-into-project-link")).toBeNull();
  });

  it("is not offered while Projects is off", () => {
    state.projectsOn = false;
    renderConversation();
    expect(screen.queryByTestId("turn-into-project-link")).toBeNull();
  });
});
