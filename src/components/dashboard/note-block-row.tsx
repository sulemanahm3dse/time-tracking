'use client';

import { Icon } from '@iconify/react';
import { useEffect, useRef } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { BlockType, NoteBlock } from '@/components/dashboard/note-block';

const BLOCK_TYPES: { type: BlockType; label: string; icon: string }[] = [
  { type: 'text', label: 'Text', icon: 'solar:text-linear' },
  { type: 'h1', label: 'Heading 1', icon: 'solar:text-bold-linear' },
  { type: 'h2', label: 'Heading 2', icon: 'solar:text-italic-linear' },
  { type: 'todo', label: 'To-do', icon: 'solar:check-square-linear' },
  { type: 'bullet', label: 'Bullet list', icon: 'solar:list-linear' },
];

interface NoteBlockRowProps {
  block: NoteBlock;
  focusId: string | null;
  onUpdate: (id: string, patch: Partial<NoteBlock>) => void;
  onEnter: (id: string) => void;
  onRemove: (id: string) => void;
  onIndent: (id: string) => void;
  onOutdent: (id: string) => void;
}

/** Recursive Notion-style block row supporting parent-child nesting and keyboard shortcuts. */
export function NoteBlockRow({
  block,
  focusId,
  onUpdate,
  onEnter,
  onRemove,
  onIndent,
  onOutdent,
}: NoteBlockRowProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusId === block.id) inputRef.current?.focus();
  }, [focusId, block.id]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter(block.id);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) onOutdent(block.id);
      else onIndent(block.id);
    } else if (e.key === 'Backspace' && block.content === '') {
      e.preventDefault();
      onRemove(block.id);
    }
  }

  return (
    <div className="space-y-1">
      <div className="group flex items-center gap-1.5 rounded-md px-1 py-0.5 hover:bg-muted/50">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Change block type"
              className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground opacity-40 transition-opacity group-hover:opacity-100 hover:bg-accent"
            >
              <Icon icon="solar:hamburger-menu-linear" className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {BLOCK_TYPES.map((t) => (
              <DropdownMenuItem
                key={t.type}
                onClick={() => onUpdate(block.id, { type: t.type, checked: t.type === 'todo' ? false : undefined })}
              >
                <Icon icon={t.icon} className="size-4" />
                {t.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {block.type === 'todo' && (
          <Checkbox
            checked={Boolean(block.checked)}
            onCheckedChange={(checked) => onUpdate(block.id, { checked: Boolean(checked) })}
          />
        )}
        {block.type === 'bullet' && <span className="px-1 text-muted-foreground">•</span>}

        <input
          ref={inputRef}
          value={block.content}
          onChange={(e) => onUpdate(block.id, { content: e.target.value })}
          onKeyDown={handleKeyDown}
          placeholder={block.type === 'h1' ? 'Heading 1' : block.type === 'h2' ? 'Heading 2' : 'Type a note... (Tab to nest)'}
          className={cn(
            'w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60',
            block.type === 'h1' && 'text-base font-semibold',
            block.type === 'h2' && 'text-sm font-semibold',
            block.type === 'todo' && block.checked && 'text-muted-foreground line-through',
          )}
        />
      </div>

      {block.children.length > 0 && (
        <div className="ml-5 space-y-1 border-l border-border/60 pl-2">
          {block.children.map((child) => (
            <NoteBlockRow
              key={child.id}
              block={child}
              focusId={focusId}
              onUpdate={onUpdate}
              onEnter={onEnter}
              onRemove={onRemove}
              onIndent={onIndent}
              onOutdent={onOutdent}
            />
          ))}
        </div>
      )}
    </div>
  );
}
