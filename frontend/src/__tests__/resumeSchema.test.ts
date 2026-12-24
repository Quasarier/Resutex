import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { createEmptyResumeDocument, resumeDocumentV1Schema } from '@/schemas/resume';

const FIXTURES_DIR = path.resolve(__dirname, '../../../shared/fixtures');

function loadFixtures(prefix: string): Array<[string, unknown]> {
  return fs
    .readdirSync(FIXTURES_DIR)
    .filter((file) => file.startsWith(prefix) && file.endsWith('.json'))
    .sort()
    .map((file) => {
      const raw = fs.readFileSync(path.join(FIXTURES_DIR, file), 'utf-8');
      return [file, JSON.parse(raw) as unknown];
    });
}

describe('Shared Resume Schema v1 (Zod parity)', () => {
  const validFixtures = loadFixtures('valid_');
  const invalidFixtures = loadFixtures('invalid_');

  it('contains shared valid and invalid fixture files', () => {
    expect(validFixtures.length).toBeGreaterThanOrEqual(2);
    expect(invalidFixtures.length).toBeGreaterThanOrEqual(3);
  });

  it('produces a valid document from createEmptyResumeDocument()', () => {
    const doc = createEmptyResumeDocument();
    const result = resumeDocumentV1Schema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it.each(validFixtures)('accepts valid fixture: %s', (_name, payload) => {
    const result = resumeDocumentV1Schema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it.each(invalidFixtures)('rejects invalid fixture: %s', (_name, payload) => {
    const result = resumeDocumentV1Schema.safeParse(payload);
    expect(result.success).toBe(false);
  });
});
