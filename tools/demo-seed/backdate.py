"""Moves the history set back in time, straight in Postgres and MongoDB.

The records are made through the API first, so they're valid; only their dates are rewritten. Every request
is a step with the time it was sent (on the containers' clock) and the time it should have happened. A record
takes the time of the latest step of its application sent before it was written. Audit logs keep their real
times, as they record what really happened.

Both databases are reached with docker exec, so DOCKER_HOST=ssh://<user>@<server> points this at a server.
"""
import json
import math
import os
import subprocess
import time
from datetime import timedelta

POSTGRES_CONTAINER = os.environ.get("DEMO_POSTGRES_CONTAINER", "ats-postgres")
MONGO_CONTAINER = os.environ.get("DEMO_MONGO_CONTAINER", "ats-mongo")
MONGO_DATABASE = os.environ.get("DEMO_MONGO_DATABASE", "ats")

PSQL = 'psql -X -q -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
CLOCK_READS = 5

# Notifications are written by consumers a moment after the request, maybe after the next step has
# started, so they only match steps of the kind that causes them.
NOTIFICATION_STEPS = {
    "NewApplication": ["apply"],
    "ApplicationViewed": ["view"],
    "ApplicationProfileViewed": ["profile"],
    "ApplicationCvDownloaded": ["cv"],
    "ApplicationStageChanged": ["move", "reject", "hire", "schedule"],
    "InterviewScheduled": ["schedule"],
}
# The stage change after an interview is booked comes from a consumer too.
ACTIVITY_STEPS = {
    "Submitted": ["apply"],
    "Viewed": ["view"],
    "ProfileViewed": ["profile"],
    "StageChanged": ["move", "schedule", "reject", "hire"],
    "Rejected": ["reject"],
    "Hired": ["hire"],
    "Withdrawn": ["withdraw"],
}

APPLICATION_COLUMNS = ["AppliedAtUtc", "CreatedAtUtc", "ModifiedAtUtc", "ClosedAtUtc", "FirstViewedAtUtc",
                       "FirstCvDownloadedAtUtc", "FirstProfileViewedAtUtc", "LastCompanyActivityAtUtc"]
APPLICATION_LIST_COLUMNS = ["CvDownloadsAtUtc", "ProfileViewsAtUtc"]


def run(container, command, script):
    result = subprocess.run(["docker", "exec", "-i", container, "sh", "-c", command], input=script,
                            capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        raise SystemExit(f"{container}: {result.stderr.strip()[:500]}")
    return result.stdout.strip()


# How far the containers' clock is ahead of this machine's, at least. The read happens some time before
# docker exec returns, and not in the middle, so the lower bound is used: a step is then never noted later
# than its request, and is early by at most one read.
def server_clock_offset():
    lowest_bound = -math.inf
    for _ in range(CLOCK_READS):
        server = float(run(POSTGRES_CONTAINER, PSQL, "select extract(epoch from clock_timestamp());"))
        lowest_bound = max(lowest_bound, server - time.time())
    return timedelta(seconds=lowest_bound)


def literal(value):
    if value is None:
        return "null"
    if isinstance(value, list):
        return "array[" + ",".join(literal(v) for v in value) + "]::text[]"
    return "'" + str(value).replace("'", "''") + "'"


def values(rows):
    return ",\n".join("(" + ", ".join(literal(v) for v in row) + ")" for row in rows)


def timestamp(moment):
    return moment.isoformat() if moment else None


def rewrite(steps, jobs, accounts, tenants):
    """steps: (application id, kind, sent at, should be at); jobs: (id, created, published, expires, closed,
    close reason); accounts: (email, created); tenants: (slug, admin email, created)."""
    run(POSTGRES_CONTAINER, PSQL, postgres_script(steps, jobs, accounts, tenants))
    run(MONGO_CONTAINER, f"mongosh --quiet {MONGO_DATABASE} --file /dev/stdin", mongo_script(steps))


def postgres_script(steps, jobs, accounts, tenants):
    step_rows = values([(a, kind, timestamp(sent), timestamp(target)) for a, kind, sent, target in steps])
    job_rows = values([(j, *(timestamp(t) for t in times), reason) for j, *times, reason in jobs])
    account_rows = values([(email, timestamp(created)) for email, created in accounts])
    tenant_rows = values([(slug, email, timestamp(created)) for slug, email, created in tenants])
    kind_rows = values(list(NOTIFICATION_STEPS.items()))
    moved = ",\n".join(f'"{c}" = pg_temp.moved(a."Id", null, a."{c}")' for c in APPLICATION_COLUMNS)
    moved += "".join(f',\n"{c}" = array(select pg_temp.moved(a."Id", null, viewed.at)'
                     f' from unnest(a."{c}") with ordinality as viewed(at, position) order by viewed.position)'
                     for c in APPLICATION_LIST_COLUMNS)
    return f"""
begin;
create temp table seed_steps (application_id uuid, kind text, sent timestamptz, target timestamptz);
insert into seed_steps values {step_rows};
create temp table seed_jobs (id uuid, created timestamptz, published timestamptz, expires timestamptz,
    closed timestamptz, close_reason text);
insert into seed_jobs values {job_rows};
create temp table seed_accounts (email text, created timestamptz);
insert into seed_accounts values {account_rows};
create temp table seed_tenants (slug text, admin_email text, created timestamptz);
insert into seed_tenants values {tenant_rows};
create temp table seed_notification_kinds (type text, kinds text[]);
insert into seed_notification_kinds values {kind_rows};

-- The latest matching step sent before the record was written, plus however long after it the write came.
-- A record older than all of its steps takes the first one.
create function pg_temp.moved(application uuid, kinds text[], written timestamptz) returns timestamptz
language sql stable as $$
    select case when written is null then null else coalesce(
        (select s.target + (written - s.sent) from seed_steps s
         where s.application_id = application and (kinds is null or s.kind = any(kinds)) and s.sent <= written
         order by s.sent desc limit 1),
        (select s.target from seed_steps s
         where s.application_id = application and (kinds is null or s.kind = any(kinds))
         order by s.sent limit 1),
        written) end
$$;

update applications."Applications" a set
{moved}
where a."Id" in (select application_id from seed_steps);

update applications."Candidates" c set "CreatedAtUtc" = first.applied
from (select "CandidateId", min("AppliedAtUtc") as applied from applications."Applications"
      where "Id" in (select application_id from seed_steps) group by "CandidateId") first
where c."Id" = first."CandidateId";

update notifications."Notifications" n
set "CreatedAtUtc" = pg_temp.moved((n."Payload"->>'applicationId')::uuid, k.kinds, n."CreatedAtUtc")
from seed_notification_kinds k
where n."Type" = k.type
  and (n."Payload"->>'applicationId')::uuid in (select application_id from seed_steps);

update interviews."Interviews" i
set "CreatedAtUtc" = pg_temp.moved(i."ApplicationId", array['schedule'], i."CreatedAtUtc"),
    "ModifiedAtUtc" = pg_temp.moved(i."ApplicationId", array['schedule'], i."ModifiedAtUtc")
where i."ApplicationId" in (select application_id from seed_steps);

update jobs."Jobs" j
set "CreatedAtUtc" = s.created, "PublishedAtUtc" = s.published, "ExpiresAtUtc" = s.expires,
    "ClosedAtUtc" = s.closed, "CloseReason" = coalesce(s.close_reason, j."CloseReason"),
    "ModifiedAtUtc" = coalesce(s.closed, s.published)
from seed_jobs s where j."Id" = s.id;

update candidate_accounts."CandidateAccounts" a
set "CreatedAtUtc" = s.created, "ConsentAcceptedAtUtc" = s.created,
    "EmailVerifiedAtUtc" = s.created + interval '4 minutes',
    "CvUploadedAtUtc" = case when a."CvUploadedAtUtc" is null then null else s.created + interval '9 minutes' end
from seed_accounts s where a."Email" = s.email;

update tenants."Tenants" t set "CreatedAtUtc" = s.created from seed_tenants s where t."Slug" = s.slug;
update tenants."AspNetUsers" u set "CreatedAtUtc" = s.created from seed_tenants s where u."Email" = s.admin_email;
commit;
"""


def mongo_script(steps):
    by_application = {}
    for application, kind, sent, target in sorted(steps, key=lambda s: s[2]):
        by_application.setdefault(application, []).append(
            [kind, int(sent.timestamp() * 1000), int(target.timestamp() * 1000)])
    return f"""
const steps = {json.dumps(by_application)};
const kindsOf = {json.dumps(ACTIVITY_STEPS)};
const updates = [];
db.application_activities.find({{ applicationId: {{ $in: Object.keys(steps) }} }}).forEach(activity => {{
    const kinds = kindsOf[activity.activityType];
    const own = steps[activity.applicationId].filter(s => !kinds || kinds.includes(s[0]));
    if (own.length === 0) return;
    const written = activity.occurredAtUtc.getTime();
    let step = own[0];
    for (const s of own) if (s[1] <= written) step = s;
    const occurred = new Date(step[2] + Math.max(0, written - step[1]));
    updates.push({{ updateOne: {{ filter: {{ _id: activity._id }}, update: {{ $set: {{ occurredAtUtc: occurred }} }} }} }});
}});
if (updates.length) db.application_activities.bulkWrite(updates);
print(updates.length);
"""
