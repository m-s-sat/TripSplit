CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"trip_id" text,
	"trip_name" text NOT NULL,
	"actor_name" text,
	"subject" text,
	"amount_minor" bigint,
	"currency" text,
	"invitation_id" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "trip_invitations" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"inviter_user_id" text,
	"inviter_name" text NOT NULL,
	"invitee_user_id" text NOT NULL,
	"active_from" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"responded_at" timestamp with time zone
);

ALTER TABLE "members" ADD COLUMN "exited_at" timestamp with time zone;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_invitation_id_trip_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."trip_invitations"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "trip_invitations" ADD CONSTRAINT "trip_invitations_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "trip_invitations" ADD CONSTRAINT "trip_invitations_inviter_user_id_users_id_fk" FOREIGN KEY ("inviter_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "trip_invitations" ADD CONSTRAINT "trip_invitations_invitee_user_id_users_id_fk" FOREIGN KEY ("invitee_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","created_at");
CREATE INDEX "notifications_created_idx" ON "notifications" USING btree ("created_at");
CREATE UNIQUE INDEX "trip_invitations_pending_idx" ON "trip_invitations" USING btree ("trip_id","invitee_user_id") WHERE "trip_invitations"."status" = 'PENDING';
CREATE INDEX "trip_invitations_invitee_idx" ON "trip_invitations" USING btree ("invitee_user_id","status");
CREATE INDEX "trip_invitations_trip_idx" ON "trip_invitations" USING btree ("trip_id","status");
UPDATE "members" SET "exited_at" = "hidden_at" WHERE "hidden_at" IS NOT NULL;
ALTER TABLE "members" DROP COLUMN "hidden_at";