import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller';

export function authRoutes(controller: AuthController): Router {
  const router = Router();
  router.get('/auth/username', controller.checkUsername);
  router.post('/auth/signup', controller.signup);
  router.post('/auth/signup/verify', controller.verifySignup);
  router.post('/auth/login', controller.login);
  router.post('/auth/otp', controller.requestOtp);
  router.post('/auth/otp/verify', controller.verifyOtp);
  router.post('/auth/google', controller.googleSignIn);
  router.post('/auth/google/signup', controller.googleSignup);
  router.post('/auth/password/verify', controller.verifyReset);
  router.post('/auth/password/reset', controller.resetPassword);
  router.post('/auth/refresh', controller.refresh);
  router.post('/auth/logout', controller.logout);
  router.get('/me', controller.me);
  router.patch('/me', controller.updateMe);
  return router;
}
