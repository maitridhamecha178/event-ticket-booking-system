import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { getDatabase } from '../db/database';
import { JwtPayload, PublicUser, UserRole, UserRow } from '../types';
import { AppError } from '../utils/AppError';
import { requireNonEmptyString, validateEmail } from '../utils/validators';

interface AuthResult {
  user: PublicUser;
  token: string;
}

const SALT_ROUNDS = 10;

/**
 * Maps a raw SQLite user row to a public-safe user object without password_hash.
 */
function toPublicUser(row: UserRow): PublicUser {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role === 'admin' ? 'ADMIN' : 'USER',
    createdAt: row.created_at,
  };
}

/**
 * Signs a JWT containing the user's identity and role.
 */
function signToken(user: PublicUser): string {
  const payload: JwtPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

/**
 * Registers a new user account, hashes the password with bcrypt,
 * persists the user in Turso, and returns the user profile + JWT.
 */
export async function registerUser(input: {
  name: unknown;
  email: unknown;
  password: unknown;
  role?: unknown;
}): Promise<AuthResult> {
  const name = requireNonEmptyString(input.name, 'name');
  const email = validateEmail(input.email);
  const password = requireNonEmptyString(input.password, 'password');

  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  let role: UserRole = 'user';
  if (input.role !== undefined) {
    const normalizedRole =
      typeof input.role === 'string' ? input.role.toLowerCase() : input.role;
    if (normalizedRole !== 'user' && normalizedRole !== 'admin') {
      throw new AppError("Role must be either 'user' or 'admin'.", 400);
    }
    role = normalizedRole as UserRole;
  }

  const db = getDatabase();

  // Prevent duplicate registrations with the same email
  const existingResult = await db.execute({
    sql: 'SELECT id FROM users WHERE email = ?',
    args: [email],
  });
  if (existingResult.rows.length > 0) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const insertResult = await db.execute({
    sql: `INSERT INTO users (name, email, password_hash, role)
          VALUES (?, ?, ?, ?)`,
    args: [name, email, passwordHash, role],
  });

  const createdResult = await db.execute({
    sql: 'SELECT * FROM users WHERE id = ?',
    args: [Number(insertResult.lastInsertRowid)],
  });
  const createdRow = createdResult.rows[0] as unknown as UserRow;

  const user = toPublicUser(createdRow);
  const token = signToken(user);

  return { user, token };
}

/**
 * Authenticates a user by email and password and issues a signed JWT.
 */
export async function loginUser(input: {
  email: unknown;
  password: unknown;
}): Promise<AuthResult> {
  const email = validateEmail(input.email);
  const password = requireNonEmptyString(input.password, 'password');

  const db = getDatabase();
  const userResult = await db.execute({
    sql: 'SELECT * FROM users WHERE email = ?',
    args: [email],
  });
  const userRow = userResult.rows[0] as unknown as UserRow | undefined;

  if (!userRow) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = toPublicUser(userRow);
  const token = signToken(user);

  return { user, token };
}