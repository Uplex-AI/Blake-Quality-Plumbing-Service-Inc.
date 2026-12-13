import { useRef, useState, type DragEvent } from 'react';

export function reorderById<T>(
  items: T[],
  fromId: string,
  toId: string,
  getId: (item: T) => string,
): T[] | null {
  const from = items.findIndex((item) => getId(item) === fromId);
  const to = items.findIndex((item) => getId(item) === toId);
  if (from < 0 || to < 0 || from === to) return null;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function useDragReorder() {
  const dragId = useRef<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  function start(event: DragEvent, id: string) {
    dragId.current = id;
    setDraggingId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  }

  function over(event: DragEvent, id: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (overId !== id) setOverId(id);
  }

  function drop(event: DragEvent, id: string, onMove: (fromId: string, toId: string) => void) {
    event.preventDefault();
    const from = event.dataTransfer.getData('text/plain') || dragId.current;
    dragId.current = null;
    setDraggingId(null);
    setOverId(null);
    if (from && from !== id) onMove(from, id);
  }

  function end() {
    dragId.current = null;
    setDraggingId(null);
    setOverId(null);
  }

  return { draggingId, overId, start, over, drop, end };
}
