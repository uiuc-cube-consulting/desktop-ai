import { describe, expect, it } from 'vitest';
import { groupByCategory, type Note } from './notesApi';

const n = (id: string, category: Note['category']) => ({ id, category }) as Note;

describe('groupByCategory', () => {
  it('orders groups by category and drops empty ones', () => {
    const groups = groupByCategory([n('1', 'contacts'), n('2', 'overview'), n('3', 'contacts')]);
    expect(groups.map((g) => g.value)).toEqual(['overview', 'contacts']);
    expect(groups[1]!.notes.map((x) => x.id)).toEqual(['1', '3']);
  });
});
