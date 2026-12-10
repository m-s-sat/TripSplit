import type { AppConfig } from './config';
import { AuthController } from './controllers/auth.controller';
import { DemoController } from './controllers/demo.controller';
import { ExpenseController } from './controllers/expense.controller';
import { InviteController } from './controllers/invite.controller';
import { MemberController } from './controllers/member.controller';
import { PeopleController } from './controllers/people.controller';
import { RouteController } from './controllers/route.controller';
import { SystemController } from './controllers/system.controller';
import { TransferController } from './controllers/transfer.controller';
import { TripController } from './controllers/trip.controller';
import { RefreshCookie } from './core/cookies';
import { PasswordHasher } from './core/passwords';
import { TokenService } from './core/tokens';
import type { Db } from './db/client';
import { systemClock, type Clock } from './infra/clock';
import type { Infrastructure } from './infra';
import { RealtimeHub } from './realtime/hub';
import { AccessGate } from './services/access-gate';
import { AccessService } from './services/access.service';
import { AccountService } from './services/account.service';
import { ActivityService } from './services/activity.service';
import { AuthService } from './services/auth.service';
import { DemoService } from './services/demo.service';
import { ExpenseService } from './services/expense.service';
import { GoogleAuthService } from './services/google-auth.service';
import { GuestMergeService } from './services/guest-merge.service';
import { InviteService } from './services/invite.service';
import { MemberService } from './services/member.service';
import { OtpService } from './services/otp.service';
import { PeopleService } from './services/people.service';
import { TripChangePublisher } from './services/publisher';
import { RetentionService } from './services/retention.service';
import { RouteService } from './services/route.service';
import { SessionVersions } from './services/session-versions';
import { SessionService } from './services/session.service';
import { SnapshotService } from './services/snapshot.service';
import { TransferService } from './services/transfer.service';
import { TripService } from './services/trip.service';
import { UsernameIndex } from './services/username-index.service';

export interface Controllers {
  system: SystemController;
  auth: AuthController;
  people: PeopleController;
  trips: TripController;
  invites: InviteController;
  members: MemberController;
  route: RouteController;
  expenses: ExpenseController;
  transfers: TransferController;
  demo: DemoController;
}

export class Container {
  readonly clock: Clock;
  readonly tokens: TokenService;
  readonly versions: SessionVersions;
  readonly gate: AccessGate;
  readonly hub: RealtimeHub;
  readonly access: AccessService;
  readonly activity: ActivityService;
  readonly snapshots: SnapshotService;
  readonly publisher: TripChangePublisher;
  readonly usernames: UsernameIndex;
  readonly sessions: SessionService;
  readonly otp: OtpService;
  readonly merger: GuestMergeService;
  readonly accounts: AccountService;
  readonly auth: AuthService;
  readonly google: GoogleAuthService;
  readonly people: PeopleService;
  readonly members: MemberService;
  readonly trips: TripService;
  readonly invites: InviteService;
  readonly route: RouteService;
  readonly expenses: ExpenseService;
  readonly transfers: TransferService;
  readonly demo: DemoService;
  readonly retention: RetentionService;
  readonly controllers: Controllers;

  constructor(
    readonly db: Db,
    readonly config: AppConfig,
    readonly infra: Infrastructure,
  ) {
    const { store, mailer } = infra;
    this.clock = infra.clock ?? systemClock;
    this.tokens = new TokenService(config.jwtSecret, config.demoTtlHours, this.clock);
    this.versions = new SessionVersions(db, store, this.clock);
    this.gate = new AccessGate(this.tokens, this.versions);
    this.hub = new RealtimeHub(db, this.gate);
    this.access = new AccessService(db);
    this.activity = new ActivityService(db);
    this.snapshots = new SnapshotService(db);
    this.publisher = new TripChangePublisher(this.hub, this.snapshots);
    this.usernames = new UsernameIndex(db, store);
    this.sessions = new SessionService(db, this.tokens, this.versions, this.hub, this.clock);
    this.otp = new OtpService(store, mailer, config.jwtSecret);
    this.merger = new GuestMergeService(db, this.tokens);
    this.accounts = new AccountService(db, this.access, this.usernames, this.merger);
    this.auth = new AuthService(db, store, this.accounts, this.sessions, this.otp, new PasswordHasher(), this.merger, this.usernames);
    this.google = new GoogleAuthService(db, store, infra.google, this.accounts, this.auth, this.usernames);
    this.people = new PeopleService(db, this.access, this.usernames);
    this.members = new MemberService(db, this.access, this.activity);
    this.trips = new TripService(db, this.access, this.activity, this.members, this.snapshots);
    this.invites = new InviteService(db, this.access, this.activity, this.members, store, mailer, config.appUrl);
    this.route = new RouteService(db, this.access, this.activity);
    this.expenses = new ExpenseService(db, this.access, this.activity, this.route);
    this.transfers = new TransferService(db, this.access, this.activity);
    this.demo = new DemoService(db, this.tokens, this.trips, this.members);
    this.retention = new RetentionService(db);

    this.controllers = {
      system: new SystemController(),
      auth: new AuthController(this.auth, this.google, this.accounts, new RefreshCookie(config.cookie)),
      people: new PeopleController(this.people),
      trips: new TripController(this.trips, this.publisher),
      invites: new InviteController(this.invites, this.publisher),
      members: new MemberController(this.members, this.publisher),
      route: new RouteController(this.route, this.publisher),
      expenses: new ExpenseController(this.expenses, this.publisher),
      transfers: new TransferController(this.transfers, this.publisher),
      demo: new DemoController(this.demo),
    };
  }
}
