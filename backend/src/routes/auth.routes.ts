import { Router } from 'express';
import { loginHandler, registerHandler } from '../controllers/auth.controller';

const router = Router();

// Public authentication routes
router.post('/register', registerHandler);
router.post('/login', loginHandler);

export default router;
