import Database from 'better-sqlite3';
import { User, UserRole } from '../types';

export class UserRepository {
  constructor(private readonly db: Database.Database) {}

  findByEmail(email: string): User | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim()) as User | undefined;
  }

  findById(id: number): User | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as User | undefined;
  }

  create(name: string, email: string, passwordHash: string, role: UserRole): User {
    const result = this.db
      .prepare(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
      )
      .run(name.trim(), email.trim().toLowerCase(), passwordHash, role);

    return this.findById(Number(result.lastInsertRowid))!;
  }
}
