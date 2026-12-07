import type { AppConfig } from './config';
import { AuthController } from './controllers/auth.controller';
import { DemoController } from './controllers/demo.controller';
import { ExpenseController } from './controllers/expense.controller';
import { InviteController } from './controllers/invite.controller';
import { MemberController } from './controllers/member.controller';
import { RouteController } from './controllers/route.controller';
import { SystemController } from './controllers/system.controller';
import { TransferController } from './controllers/transfer.controller';
import { TripController } from './controllers/trip.controller';
import { TokenService } from './core/auth';
import type { Db } from './db/client';
import { RealtimeHub } from './realtime/hub';
import { AccessService } from './services/access.service';
import { ActivityService } from './services/activity.service';
import { AuthService } from './services/auth.service';
import { DemoService } from './services/demo.service';
import { ExpenseService } from './services/expense.service';
import { InviteService } from './services/invite.service';
import { MemberService } from './services/member.service';
import { TripChangePublisher } from './services/publisher';
import { RouteService } from './services/route.service';
import { SnapshotService } from './services/snapshot.service';
import { TransferService } from './services/transfer.service';
import { TripService } from './services/trip.service';

export interface Controllers {
  system: SystemController;
  auth: AuthController;
  trips: TripController;
  invites: InviteController;
  members: MemberController;
  route: RouteController;
  expenses: ExpenseController;
  transfers: TransferController;
  demo: DemoController;
}

export class Container {
  readonly tokens: TokenService;
  readonly hub: RealtimeHub;
  readonly access: AccessService;
  readonly activity: ActivityService;
  readonly snapshots: SnapshotService;
  readonly publisher: TripChangePublisher;
  readonly auth: AuthService;
  readonly members: MemberService;
  readonly trips: TripService;
  readonly invites: InviteService;
  readonly route: RouteService;
  readonly expenses: ExpenseService;
  readonly transfers: TransferService;
  readonly demo: DemoService;
  readonly controllers: Controllers;

  constructor(
    readonly db: Db,
    readonly config: AppConfig,
  ) {
    this.tokens = new TokenService(config.jwtSecret);
    this.hub = new RealtimeHub(db, this.tokens);
    this.access = new AccessService(db);
    this.activity = new ActivityService(db);
    this.snapshots = new SnapshotService(db);
    this.publisher = new TripChangePublisher(this.hub, this.snapshots);
    this.auth = new AuthService(db, this.tokens, this.access);
    this.members = new MemberService(db, this.access, this.activity);
    this.trips = new TripService(db, this.access, this.activity, this.members, this.snapshots);
    this.invites = new InviteService(db, this.access, this.activity, this.members);
    this.route = new RouteService(db, this.access, this.activity);
    this.expenses = new ExpenseService(db, this.access, this.activity, this.route);
    this.transfers = new TransferService(db, this.access, this.activity);
    this.demo = new DemoService(db, this.tokens, this.trips, this.members);

    this.controllers = {
      system: new SystemController(),
      auth: new AuthController(this.auth),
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
