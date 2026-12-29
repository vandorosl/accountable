import {
  closestCorners,
  getFirstCollision,
  KeyboardCode,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";

const DIRECTIONS: string[] = [KeyboardCode.Down, KeyboardCode.Right, KeyboardCode.Up, KeyboardCode.Left];

/**
 * Arrow keys for a board of several columns, after dnd-kit's multiple-containers example:
 * the arrows land on the nearest card in that direction, or on a column only when it's empty.
 */
export const boardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, droppableRects, droppableContainers, collisionRect, over } = context;
  if (!DIRECTIONS.includes(event.code)) return undefined;
  event.preventDefault();
  if (!active || !collisionRect) return undefined;

  const candidates: DroppableContainer[] = [];
  droppableContainers.getEnabled().forEach((entry) => {
    if (!entry || entry.disabled || entry.id === active.id) return;
    const rect = droppableRects.get(entry.id);
    if (!rect) return;
    const data = entry.data.current as { type?: string; children?: unknown[] } | undefined;
    if (data?.type === "column" && (data.children?.length ?? 0) > 0) return;
    switch (event.code) {
      case KeyboardCode.Down:
        if (collisionRect.top < rect.top) candidates.push(entry);
        break;
      case KeyboardCode.Up:
        if (collisionRect.top > rect.top) candidates.push(entry);
        break;
      case KeyboardCode.Left:
        if (collisionRect.left >= rect.left + rect.width) candidates.push(entry);
        break;
      case KeyboardCode.Right:
        if (collisionRect.left + collisionRect.width <= rect.left) candidates.push(entry);
        break;
    }
  });

  const collisions = closestCorners({
    active,
    collisionRect,
    droppableRects,
    droppableContainers: candidates,
    pointerCoordinates: null,
  });
  let closestId = getFirstCollision(collisions, "id");
  if (closestId === over?.id && collisions.length > 1) closestId = collisions[1].id;
  if (closestId == null) return undefined;

  const target = droppableContainers.get(closestId);
  const rect = target?.rect.current;
  if (!target?.node.current || !rect) return undefined;
  if ((target.data.current as { type?: string } | undefined)?.type === "column") {
    return { x: rect.left + 12, y: rect.top + 12 };
  }
  return { x: rect.left, y: rect.top };
};
