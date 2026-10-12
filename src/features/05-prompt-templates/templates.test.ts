import { describe, expect, it } from 'vitest';
import {
  extractPlaceholders,
  fillTemplate,
  isLongField,
  matchTemplates,
  placeholderLabel,
} from './templates';

describe('templates', () => {
  const body = 'Email {{ recipient }} at {{client}} about {{purpose}}. Again: {{client}}.';

  it('extracts unique placeholders in order', () => {
    expect(extractPlaceholders(body)).toEqual(['recipient', 'client', 'purpose']);
  });

  it('fills values and leaves missing ones visible', () => {
    expect(fillTemplate(body, { recipient: 'Jordan', client: 'Acme', purpose: '' })).toBe(
      'Email Jordan at Acme about {{purpose}}. Again: Acme.',
    );
  });

  it('labels and field types', () => {
    expect(placeholderLabel('key_points')).toBe('Key points');
    expect(isLongField('notes')).toBe(true);
    expect(isLongField('client')).toBe(false);
  });

  it('matches by title or description', () => {
    const ts = [
      { title: 'Client email draft', description: null },
      { title: 'SWOT', description: 'competitive analysis' },
    ];
    expect(matchTemplates(ts, 'email')).toHaveLength(1);
    expect(matchTemplates(ts, 'compet')[0]!.title).toBe('SWOT');
    expect(matchTemplates(ts, '')).toHaveLength(2);
  });
});
