import { NextFunction, Request, Response } from 'express';
import { loginUser, registerUser } from '../services/auth.service';

/**
 * POST /api/auth/register
 * Registers a new user and returns their public profile along with a JWT.
 */
export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await registerUser(req.body ?? {});
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing user and returns their public profile along with a JWT.
 */
export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body ?? {});
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
