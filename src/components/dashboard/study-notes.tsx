'use client';

import { Icon } from '@iconify/react';
import { useEffect, useState } from 'react';
import {
  createBlock,
  indentInTree,
  insertAfterInTree,
  outdentInTree,
  removeFromTree,
  updateBlockInTree,
  type NoteBlock,
} from '@/components/dashboard/note-block';
import { NoteBlockRow } from '@/components/dashboard/note-block-row';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const STORAGE_KEY = 'time-tracker:study-notes';

function loadBlocks(): NoteBlock[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [createBlock('text')];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Migrate legacy plain-text note into a block
    if (raw.trim()) return [createBlock('text', raw)];
  }
  return [createBlock('text')];
}

/** Notion-style nested block editor for study notes, persisted in localStorage. */
export function StudyNotes() {
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => [createBlock('text')]);
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    setBlocks(loadBlocks());
  }, []);

  function commit(next: NoteBlock[]) {
    const safe = next.length > 0 ? next : [createBlock('text')];
    setBlocks(safe);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  }

  function handleEnter(id: string) {
    const next = createBlock('text');
    commit(insertAfterInTree(blocks, id, next));
    setFocusId(next.id);
  }

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon icon="solar:notes-linear" className="size-4 text-primary" />
          Study Notes
        </CardTitle>
        <Button size="sm" variant="ghost" onClick={() => commit([createBlock('text')])}>
          Clear
        </Button>
      </CardHeader>
      <CardContent className="space-y-1 px-4">
        {blocks.map((block) => (
          <NoteBlockRow
            key={block.id}
            block={block}
            focusId={focusId}
            onUpdate={(id, patch) => commit(updateBlockInTree(blocks, id, patch))}
            onEnter={handleEnter}
            onRemove={(id) => commit(removeFromTree(blocks, id))}
            onIndent={(id) => commit(indentInTree(blocks, id))}
            onOutdent={(id) => commit(outdentInTree(blocks, id))}
          />
        ))}
      </CardContent>
    </Card>
  );
}
