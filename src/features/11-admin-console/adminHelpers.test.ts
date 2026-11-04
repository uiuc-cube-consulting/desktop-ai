import { describe, expect, it } from 'vitest';
import {
  CONFIG_FIELDS,
  friendlyDbError,
  parseDriveFolderId,
  parseEmailList,
  validateConfigValue,
} from './adminHelpers';

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz_-123';

describe('parseDriveFolderId', () => {
  it.each([
    [`https://drive.google.com/drive/folders/${ID}`],
    [`https://drive.google.com/drive/folders/${ID}?usp=sharing`],
    [`https://drive.google.com/drive/u/0/folders/${ID}`],
    [`https://drive.google.com/drive/u/1/folders/${ID}?resourcekey=abc`],
    [`https://drive.google.com/open?id=${ID}`],
    [`  ${ID}  `],
  ])('reads %s', (input) => {
    expect(parseDriveFolderId(input)).toBe(ID);
  });

  it('reads shared-drive folder IDs', () => {
    expect(parseDriveFolderId('https://drive.google.com/drive/folders/0AbCdEfGhIjKlUk9PVA')).toBe(
      '0AbCdEfGhIjKlUk9PVA',
    );
  });

  it.each([
    [''],
    ['not a link'],
    [`https://docs.google.com/document/d/${ID}/edit`],
    [`https://evil.example.com/drive/folders/${ID}`],
    ['https://drive.google.com/drive/my-drive'],
    ['short'],
  ])('rejects %s', (input) => {
    expect(parseDriveFolderId(input)).toBeNull();
  });
});

describe('parseEmailList', () => {
  it('splits, lower-cases, de-duplicates and separates invalid entries', () => {
    expect(
      parseEmailList('A@Illinois.edu, b@illinois.edu\n<c@illinois.edu>; a@illinois.edu nope'),
    ).toEqual({
      valid: ['a@illinois.edu', 'b@illinois.edu', 'c@illinois.edu'],
      invalid: ['nope'],
    });
  });
});

describe('validateConfigValue', () => {
  const field = (key: string) => CONFIG_FIELDS.find((f) => f.key === key)!;

  it('accepts what the app would read', () => {
    expect(validateConfigValue(field('chat_model'), ' qwen3:14b ')).toEqual({
      ok: true,
      value: 'qwen3:14b',
    });
    expect(validateConfigValue(field('drive_max_files'), '5')).toEqual({ ok: true, value: 5 });
    expect(validateConfigValue(field('min_app_version'), '1.0.0')).toEqual({
      ok: true,
      value: '1.0.0',
    });
  });

  it('rejects what the app would ignore', () => {
    expect(validateConfigValue(field('chat_model'), 'qwen 3; rm -rf').ok).toBe(false);
    expect(validateConfigValue(field('chat_model'), '').ok).toBe(false);
    expect(validateConfigValue(field('drive_max_files'), '0').ok).toBe(false);
    expect(validateConfigValue(field('drive_max_files'), 'three').ok).toBe(false);
    expect(validateConfigValue(field('min_app_version'), 'v1').ok).toBe(false);
  });

  it('reads the extra chat models as a list', () => {
    const f = field('chat_models_allowed');
    expect(validateConfigValue(f, 'qwen3:14b, gemma3:4b qwen3:14b')).toEqual({
      ok: true,
      value: ['qwen3:14b', 'gemma3:4b'],
    });
    expect(validateConfigValue(f, '  ')).toEqual({ ok: true, value: [] });
    expect(validateConfigValue(f, 'qwen3:14b, not a tag!').ok).toBe(false);
  });

  it('covers every key the app reads', () => {
    expect(CONFIG_FIELDS.map((f) => f.key).sort()).toEqual(
      [
        'chat_model',
        'chat_model_small',
        'chat_models_allowed',
        'drive_max_files',
        'embed_model',
        'min_app_version',
        'retrieval_match_count',
        'small_model_max_ram_gb',
      ].sort(),
    );
  });
});

describe('friendlyDbError', () => {
  it('explains the errors execs will actually hit', () => {
    expect(friendlyDbError({ code: '42501', message: 'new row violates row-level security' })).toBe(
      'Only execs can do this.',
    );
    expect(
      friendlyDbError({
        code: '23505',
        message: 'duplicate key value violates unique constraint "project_members_one_pm"',
      }),
    ).toBe('This project already has a PM.');
    expect(friendlyDbError({ code: '23514', message: 'A project can have at most 2 SCs' })).toBe(
      'A project can have at most 2 SCs',
    );
    expect(
      friendlyDbError({
        code: '23514',
        message: 'new row for relation "semesters" violates check constraint "semesters_check"',
      }),
    ).toBe('The end date must be after the start date.');
  });
});
