import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ProjectsDropTarget } from "#/components/features/sidebar/projects-drop-target";
import {
  TURN_INTO_PROJECT_DRAG_TYPE,
  useTurnIntoProjectStore,
} from "#/stores/turn-into-project-store";

const CONVERSATION = {
  id: "c1",
  title: "Notes CLI",
  tags: {},
  selected_workspace: null,
};
const dataTransfer = {
  types: [TURN_INTO_PROJECT_DRAG_TYPE],
  dropEffect: "none",
};

function renderTarget() {
  render(
    <ProjectsDropTarget collapsed={false}>
      <span>Projects</span>
    </ProjectsDropTarget>,
  );
  return screen.getByTestId("projects-drop-target");
}

describe("ProjectsDropTarget", () => {
  beforeEach(() => {
    useTurnIntoProjectStore.setState({ source: null, dragged: null });
  });

  it("opens Turn into project for a conversation dropped on Projects", () => {
    useTurnIntoProjectStore.getState().setDragged(CONVERSATION);
    const target = renderTarget();
    expect(screen.getByTestId("projects-drop-hint")).toBeInTheDocument();

    fireEvent.dragEnter(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });

    expect(useTurnIntoProjectStore.getState().source).toEqual(CONVERSATION);
    expect(useTurnIntoProjectStore.getState().dragged).toBeNull();
  });

  it("ignores drops while no conversation that can become a project is dragged", () => {
    const target = renderTarget();

    fireEvent.drop(target, { dataTransfer });

    expect(screen.queryByTestId("projects-drop-hint")).toBeNull();
    expect(useTurnIntoProjectStore.getState().source).toBeNull();
  });
});
