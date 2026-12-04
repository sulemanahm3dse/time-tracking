export type BlockType = 'text' | 'h1' | 'h2' | 'todo' | 'bullet';

export interface NoteBlock {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  children: NoteBlock[];
}

export function createBlock(type: BlockType = 'text', content = ''): NoteBlock {
  return {
    id: crypto.randomUUID(),
    type,
    content,
    checked: type === 'todo' ? false : undefined,
    children: [],
  };
}

export function updateBlockInTree(
  blocks: NoteBlock[],
  id: string,
  patch: Partial<NoteBlock>,
): NoteBlock[] {
  return blocks.map((b) =>
    b.id === id
      ? { ...b, ...patch }
      : { ...b, children: updateBlockInTree(b.children, id, patch) },
  );
}

export function insertAfterInTree(
  blocks: NoteBlock[],
  targetId: string,
  newBlock: NoteBlock,
): NoteBlock[] {
  const result: NoteBlock[] = [];
  for (const b of blocks) {
    result.push({ ...b, children: insertAfterInTree(b.children, targetId, newBlock) });
    if (b.id === targetId) result.push(newBlock);
  }
  return result;
}

export function removeFromTree(blocks: NoteBlock[], id: string): NoteBlock[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => ({ ...b, children: removeFromTree(b.children, id) }));
}

export function indentInTree(blocks: NoteBlock[], id: string): NoteBlock[] {
  const idx = blocks.findIndex((b) => b.id === id);
  if (idx > 0) {
    const target = blocks[idx];
    const prev = blocks[idx - 1];
    return [
      ...blocks.slice(0, idx - 1),
      { ...prev, children: [...prev.children, target] },
      ...blocks.slice(idx + 1),
    ];
  }
  return blocks.map((b) => ({ ...b, children: indentInTree(b.children, id) }));
}

export function outdentInTree(blocks: NoteBlock[], id: string): NoteBlock[] {
  const result: NoteBlock[] = [];
  for (const b of blocks) {
    const childIdx = b.children.findIndex((c) => c.id === id);
    if (childIdx !== -1) {
      const target = b.children[childIdx];
      result.push({
        ...b,
        children: [...b.children.slice(0, childIdx), ...b.children.slice(childIdx + 1)],
      });
      result.push(target);
    } else {
      result.push({ ...b, children: outdentInTree(b.children, id) });
    }
  }
  return result;
}
