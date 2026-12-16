/** The note or folder being dragged in the sidebar (WebKitGTK hides dataTransfer while dragging). */
class Dragged {
  path = $state<string | null>(null);
}

export const dragged = new Dragged();
