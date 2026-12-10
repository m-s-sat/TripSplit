import type { Request, Response } from 'express';
import {
  CLIENT_HEADER,
  CLIENT_HEADER_VALUE,
  googleAuthSchema,
  googleSignupSchema,
  loginSchema,
  otpLoginSchema,
  otpRequestSchema,
  resetPasswordSchema,
  resetVerifySchema,
  signupStartSchema,
  signupVerifySchema,
  updateMeSchema,
  usernameCheckSchema,
} from '@tripsplit/shared';
import type { RefreshCookie } from '../core/cookies';
import { ForbiddenError, UnauthorizedError } from '../core/errors';
import { validate } from '../core/validation';
import type { AccountService } from '../services/account.service';
import type { AuthService } from '../services/auth.service';
import type { GoogleAuthService } from '../services/google-auth.service';
import type { StartedSession } from '../services/session.service';
import { Controller } from './base.controller';

export class AuthController extends Controller {
  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleAuthService,
    private readonly accounts: AccountService,
    private readonly cookie: RefreshCookie,
  ) {
    super();
  }

  checkUsername = (req: Request, res: Response): void => {
    const input = validate(usernameCheckSchema, req.query);
    this.send(res, this.auth.checkUsername(input.username));
  };

  signup = async (req: Request, res: Response): Promise<void> => {
    const input = validate(signupStartSchema, req.body);
    this.send(res, await this.auth.startSignup(input), 201);
  };

  verifySignup = async (req: Request, res: Response): Promise<void> => {
    const input = validate(signupVerifySchema, req.body);
    this.sendSession(res, await this.auth.verifySignup(input), 201);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const input = validate(loginSchema, req.body);
    this.sendSession(res, await this.auth.login(input));
  };

  requestOtp = async (req: Request, res: Response): Promise<void> => {
    const input = validate(otpRequestSchema, req.body);
    this.send(res, await this.auth.requestOtp(input.email, input.purpose));
  };

  verifyOtp = async (req: Request, res: Response): Promise<void> => {
    const input = validate(otpLoginSchema, req.body);
    this.sendSession(res, await this.auth.loginWithOtp(input));
  };

  googleSignIn = async (req: Request, res: Response): Promise<void> => {
    const input = validate(googleAuthSchema, req.body);
    const outcome = await this.google.authenticate(input.credential, input.guestToken);
    if (outcome.refreshToken) this.cookie.write(res, outcome.refreshToken);
    this.send(res, outcome.result);
  };

  googleSignup = async (req: Request, res: Response): Promise<void> => {
    const input = validate(googleSignupSchema, req.body);
    this.sendSession(res, await this.google.signup(input), 201);
  };

  verifyReset = async (req: Request, res: Response): Promise<void> => {
    const input = validate(resetVerifySchema, req.body);
    this.send(res, await this.auth.verifyReset(input.email, input.code));
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const input = validate(resetPasswordSchema, req.body);
    this.sendSession(res, await this.auth.resetPassword(input.resetToken, input.password));
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    this.requireAppClient(req);
    const token = this.cookie.read(req);
    if (!token) {
      this.cookie.clear(res);
      throw new UnauthorizedError();
    }
    try {
      const refreshed = await this.auth.refresh(token);
      if (refreshed.refreshToken) this.cookie.write(res, refreshed.refreshToken);
      this.send(res, refreshed.session);
    } catch (error) {
      this.cookie.clear(res);
      throw error;
    }
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    this.requireAppClient(req);
    const bearerUser = typeof req.sessionVersion === 'number' ? (req.userId ?? null) : null;
    await this.auth.logout(bearerUser, this.cookie.read(req));
    this.cookie.clear(res);
    res.status(204).end();
  };

  me = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.accounts.me(this.userId(req)));
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateMeSchema, req.body);
    this.send(res, await this.accounts.updateProfile(userId, input));
  };

  private sendSession(res: Response, started: StartedSession, status = 200): void {
    this.cookie.write(res, started.refreshToken);
    this.send(res, started.session, status);
  }

  private requireAppClient(req: Request): void {
    if (req.get(CLIENT_HEADER) !== CLIENT_HEADER_VALUE) throw new ForbiddenError('This request has to come from the TripSplit app');
  }
}
