// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackButtons } from './FeedbackButtons';
import { FeedbackError } from './feedbackApi';

afterEach(cleanup);

// The repo does not use jest-dom, so assertions read plain DOM properties.
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed');
const isDisabled = (el: HTMLElement) => (el as HTMLButtonElement).disabled;
const textOf = (el: HTMLElement) => el.textContent ?? '';
const valueOf = (el: HTMLElement) => (el as HTMLTextAreaElement).value;

type Props = ComponentProps<typeof FeedbackButtons>;

function renderButtons(over: Partial<Props> = {}, children?: React.ReactNode) {
  const props = {
    status: 'ready',
    feedback: null,
    saving: false,
    saveError: null,
    locked: false,
    onRate: vi.fn(),
    onSaveComment: vi.fn(async () => true),
    onRetry: vi.fn(),
    ...over,
  } as Props & {
    onRate: ReturnType<typeof vi.fn>;
    onSaveComment: ReturnType<typeof vi.fn>;
    onRetry: ReturnType<typeof vi.fn>;
  };
  render(<FeedbackButtons {...props}>{children}</FeedbackButtons>);
  return props;
}

const good = () => screen.getByRole('button', { name: 'Good answer' });
const bad = () => screen.getByRole('button', { name: 'Bad answer' });
const addComment = () => screen.getByRole('button', { name: 'Add a comment (optional)' });

describe('the thumbs', () => {
  it('shows two buttons with accessible names, neither selected when unrated', () => {
    renderButtons();
    expect(pressed(good())).toBe('false');
    expect(pressed(bad())).toBe('false');
  });

  it('marks the one I chose as pressed', () => {
    renderButtons({ feedback: { rating: 1, comment: null } });
    expect(pressed(good())).toBe('true');
    expect(pressed(bad())).toBe('false');
  });

  it('reports which thumb was clicked', () => {
    const p = renderButtons();
    fireEvent.click(good());
    fireEvent.click(bad());
    expect(p.onRate.mock.calls).toEqual([[1], [-1]]);
  });

  it('shows extra controls (e.g. Regenerate) in the same row as the thumbs', () => {
    renderButtons({}, <button>Regenerate</button>);
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeTruthy();
    expect(good()).toBeTruthy();
  });

  it('shows no thumbs while there is no answer to rate (but still shows extras)', () => {
    renderButtons({ status: 'idle' }, <button>Regenerate</button>);
    expect(screen.queryByRole('button', { name: 'Good answer' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeTruthy();
  });
});

describe('loading and errors', () => {
  it('disables the thumbs while my rating is loading', () => {
    renderButtons({ status: 'loading' });
    expect(isDisabled(good())).toBe(true);
    expect(isDisabled(bad())).toBe(true);
  });

  it('says so when my rating could not be loaded, and offers to try again', () => {
    const p = renderButtons({ status: 'load-failed' });
    expect(textOf(screen.getByRole('alert'))).toContain('Couldn’t load your rating');
    expect(isDisabled(good())).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });

  it('says so when a save failed, and offers to try again', () => {
    const p = renderButtons({ saveError: new FeedbackError('failed', 'Failed to fetch') });
    expect(textOf(screen.getByRole('alert'))).toContain('Couldn’t save your rating');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });

  it('when access was lost, explains it, locks the thumbs and offers no retry', () => {
    renderButtons({ saveError: new FeedbackError('denied', 'rls'), locked: true });
    expect(textOf(screen.getByRole('status'))).toContain('You can no longer rate this answer');
    expect(isDisabled(good())).toBe(true);
    expect(isDisabled(bad())).toBe(true);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('shows nothing extra when all is well', () => {
    renderButtons();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('comments', () => {
  it('offers no comment on a thumbs-up or an unrated answer', () => {
    renderButtons({ feedback: { rating: 1, comment: null } });
    expect(screen.queryByRole('button', { name: /comment/i })).toBeNull();
    cleanup();
    renderButtons();
    expect(screen.queryByRole('button', { name: /comment/i })).toBeNull();
  });

  it('offers to add an optional comment on a thumbs-down', () => {
    renderButtons({ feedback: { rating: -1, comment: null } });
    expect(addComment()).toBeTruthy();
  });

  it('saves a typed comment and closes the editor when the save worked', async () => {
    const p = renderButtons({ feedback: { rating: -1, comment: null } });
    fireEvent.click(addComment());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'wrong tier names' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(p.onSaveComment).toHaveBeenCalledWith('wrong tier names');
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
  });

  it('keeps the editor open with the typed text when the save failed', async () => {
    const p = renderButtons({
      feedback: { rating: -1, comment: null },
      onSaveComment: vi.fn(async () => false),
    });
    fireEvent.click(addComment());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'my long explanation' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(p.onSaveComment).toHaveBeenCalled());
    expect(valueOf(screen.getByRole('textbox'))).toBe('my long explanation');
  });

  it('cancel closes the editor without saving', () => {
    const p = renderButtons({ feedback: { rating: -1, comment: null } });
    fireEvent.click(addComment());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'never mind' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(p.onSaveComment).not.toHaveBeenCalled();
  });

  it('limits the comment to 2000 characters and shows how many are used', () => {
    renderButtons({ feedback: { rating: -1, comment: null } });
    fireEvent.click(addComment());
    expect(screen.getByRole('textbox').getAttribute('maxlength')).toBe('2000');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'abc' } });
    expect(screen.getByText('3/2000')).toBeTruthy();
  });

  it('shows an existing comment with Edit and Remove', () => {
    renderButtons({ feedback: { rating: -1, comment: 'pricing is outdated' } });
    expect(screen.getByText('pricing is outdated')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit comment' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove comment' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add a comment (optional)' })).toBeNull();
  });

  it('Edit opens the editor with the current comment filled in', () => {
    renderButtons({ feedback: { rating: -1, comment: 'pricing is outdated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit comment' }));
    expect(valueOf(screen.getByRole('textbox'))).toBe('pricing is outdated');
  });

  it('Remove clears the comment by saving an empty one', () => {
    const p = renderButtons({ feedback: { rating: -1, comment: 'pricing is outdated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove comment' }));
    expect(p.onSaveComment).toHaveBeenCalledWith('');
  });

  it('clicking a thumb closes an open editor', () => {
    renderButtons({ feedback: { rating: -1, comment: null } });
    fireEvent.click(addComment());
    expect(screen.getByRole('textbox')).toBeTruthy();
    fireEvent.click(good());
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('while the editor is open, the error has no Try again (Save is the retry)', () => {
    renderButtons({
      feedback: { rating: -1, comment: null },
      saveError: new FeedbackError('failed', 'Failed to fetch'),
    });
    fireEvent.click(addComment());
    expect(textOf(screen.getByRole('alert'))).toContain('Couldn’t save');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('a very long comment wraps instead of widening the column', () => {
    const long = 'x'.repeat(1900);
    renderButtons({ feedback: { rating: -1, comment: long } });
    expect(screen.getByText(long).className).toMatch(/break-words/);
  });
});

describe('FeedbackButtons: revealOnHover (older answers)', () => {
  // jsdom has no real hover or layout, so these check the classes that do the work. The real
  // hover and spacing are checked in a browser.
  /** The element that fades in on hover, if the thumbs are inside one. */
  const fader = (el: HTMLElement) => el.closest<HTMLElement>('[class*="opacity-0"]');
  const group = () => screen.getByRole('group', { name: 'Rate this answer' });

  it('floats the thumbs out of the layout and fades them in on hover or keyboard focus', () => {
    renderButtons({ revealOnHover: true });
    const f = fader(group())!;
    expect(f).not.toBeNull();
    expect(f.className).toContain('group-hover/answer:opacity-100');
    // :focus-visible, not :focus-within, so a mouse click does not pin the row open
    expect(f.className).toContain('has-[:focus-visible]:opacity-100');
    // absolute = takes no height, so older answers get no extra gap
    expect(f.className).toContain('absolute');
    // opacity (not display:none) so keyboard and screen-reader users can still reach them
    expect(isDisabled(good())).toBe(false);
  });

  it('is always visible and in the normal layout when the prop is off (the latest answer)', () => {
    renderButtons({ revealOnHover: false });
    expect(fader(group())).toBeNull();
  });

  it('keeps "Add a comment" in the same floating row, so it also adds no height', () => {
    renderButtons({ revealOnHover: true, feedback: { rating: -1, comment: null } });
    expect(fader(addComment())).toBe(fader(group()));
  });

  it('hides an existing comment too: the floating row offers "Edit comment" instead', () => {
    renderButtons({
      revealOnHover: true,
      feedback: { rating: -1, comment: 'pricing is outdated' },
    });
    // nothing about the comment takes up room or shows without hover
    expect(screen.queryByText('pricing is outdated')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove comment' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a comment (optional)' })).toBeNull();
    const edit = screen.getByRole('button', { name: 'Edit comment' });
    expect(fader(edit)).toBe(fader(group()));
  });

  it('"Edit comment" opens the editor with the existing text, and saving it empty removes it', async () => {
    const props = renderButtons({
      revealOnHover: true,
      feedback: { rating: -1, comment: 'pricing is outdated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit comment' }));
    const box = screen.getByRole('textbox');
    expect(valueOf(box)).toBe('pricing is outdated');
    expect(fader(box)).toBeNull();
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(props.onSaveComment).toHaveBeenCalledWith(''));
  });

  it('stays visible and in the layout while the comment box is open', () => {
    renderButtons({ revealOnHover: true, feedback: { rating: -1, comment: null } });
    fireEvent.click(addComment());
    expect(fader(group())).toBeNull();
    expect(fader(screen.getByRole('textbox'))).toBeNull();
  });

  it('while a save runs, stays visible but does NOT leave the floating layout (no page jump)', () => {
    renderButtons({ revealOnHover: true, saving: true });
    const f = group().closest<HTMLElement>('[class*="absolute"]')!;
    expect(f).not.toBeNull(); // still floating: takes no height, so nothing below it moves
    expect(f.className).not.toContain('opacity-0'); // and visible, even if the mouse moves away
  });

  it('after a failed save, moves into the normal layout so the error message has room', () => {
    renderButtons({
      revealOnHover: true,
      saveError: new FeedbackError('failed', 'Failed to fetch'),
    });
    expect(fader(group())).toBeNull();
    expect(group().closest('[class*="absolute"]')).toBeNull();
    expect(textOf(screen.getByRole('alert'))).toContain('Couldn’t save your rating');
  });
});
