import Database from 'better-sqlite3';
import { Express } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDatabase } from '../../src/db/database';

export interface TestContext {
  app: Express;
  db: Database.Database;
  dbFile: string;
  cleanup: () => void;
}

export function createTestContext(): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-test-'));
  const dbFile = path.join(tmpDir, 'test.sqlite');
  const db = createDatabase(dbFile);
  const app = createApp(db);

  return {
    app,
    db,
    dbFile,
    cleanup: () => {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

export async function registerAndGetToken(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string; role: 'USER' | 'ADMIN' }> = {}
): Promise<{ token: string; user: { id: number; email: string; role: string } }> {
  const payload = {
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user-${Date.now()}-${Math.random()}@test.com`,
    password: overrides.password ?? 'Password123',
    role: overrides.role ?? 'USER',
  };

  const res = await request(app).post('/api/auth/register').send(payload);
  return res.body;
}

export function futureIso(daysFromNow = 7): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function pastIso(daysAgo = 2): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}
