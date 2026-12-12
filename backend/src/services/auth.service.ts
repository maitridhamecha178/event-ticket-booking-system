import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { UserRepository } from '../repositories/user.repository';
import { AuthTokenPayload, SafeUser, User, UserRole } from '../types';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: SafeUser;
}

export class AuthService {
  constructor(private readonly userRepo: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    if (!input.name || !input.name.trim()) {
      throw new AppError('Name is required.', 400);
    }
    if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
      throw new AppError('A valid email address is required.', 400);
    }
    if (!input.password || input.password.length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400);
    }

    const role: UserRole = input.role === 'ADMIN' ? 'ADMIN' : 'USER';
    const existing = this.userRepo.findByEmail(input.email.trim().toLowerCase());
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = this.userRepo.create(input.name, input.email, passwordHash, role);

    return this.buildAuthResponse(user);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    if (!input.email || !input.password) {
      throw new AppError('Email and password are required.', 400);
    }

    const user = this.userRepo.findByEmail(input.email.trim().toLowerCase());
    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(input.password, user.password_hash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: User): AuthResponse {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    });

    const safeUser: SafeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    };

    return { token, user: safeUser };
  }
}
