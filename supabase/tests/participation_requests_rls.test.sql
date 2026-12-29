BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(38);

-- Isolated application identities and project, rolled back at the end.
INSERT INTO public.users (id, username, role) VALUES
    ('13200000-0000-0000-0000-000000000001', 'issue132_creator', 'researcher'),
    ('13200000-0000-0000-0000-000000000002', 'issue132_applicant', 'contributor'),
    ('13200000-0000-0000-0000-000000000003', 'issue132_applicant_two', 'contributor'),
    ('13200000-0000-0000-0000-000000000004', 'issue132_invitee', 'contributor'),
    ('13200000-0000-0000-0000-000000000005', 'issue132_invitee_two', 'contributor'),
    ('13200000-0000-0000-0000-000000000006', 'issue132_unrelated', 'contributor');

INSERT INTO public.projects (id, name, creator, short_description)
VALUES (
    '13200000-0000-0000-0000-000000000100',
    'Issue 132 RLS test project',
    '13200000-0000-0000-0000-000000000001',
    'Isolated authorization test fixture'
);

-- Authenticated applicants cannot supply an approved status directly.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000002', true);
SELECT ok(
    has_sequence_privilege('authenticated', 'public.participation_requests_id_seq', 'USAGE'),
    'authenticated retains sequence USAGE for default request IDs'
);
SELECT ok(
    NOT has_sequence_privilege('authenticated', 'public.participation_requests_id_seq', 'UPDATE'),
    'authenticated cannot update the request ID sequence'
);
SELECT ok(
    NOT has_sequence_privilege('anon', 'public.participation_requests_id_seq', 'USAGE')
        AND NOT has_sequence_privilege('anon', 'public.participation_requests_id_seq', 'SELECT')
        AND NOT has_sequence_privilege('anon', 'public.participation_requests_id_seq', 'UPDATE'),
    'anon has no request ID sequence privileges'
);

SELECT throws_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type, status)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000002', 'application', 'approved')$$,
    '42501',
    NULL,
    'applicant cannot insert an approved application'
);

SELECT lives_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000002', 'application')$$,
    'applicant can create their own pending application'
);

SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'applicant cannot approve their own pending application'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET user_id = '13200000-0000-0000-0000-000000000006'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'request owner cannot transfer request ownership'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET project_id = '13200000-0000-0000-0000-000000000101'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'request owner cannot move a request to another project'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET type = 'invitation'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'request owner cannot change request type'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET id = id + 1
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'request owner cannot modify request ID'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET requested_at = now()::timestamp
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'request owner cannot modify requested_at'
);

-- Create another legitimate application and two invitations as their creator.
SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000003', true);
SELECT lives_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000003', 'application')$$,
    'another contributor can create their own pending application'
);

SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000001', true);
SELECT lives_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    'project creator can approve an application'
);
SELECT is(
    (SELECT r.status::text FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000002'
        AND r.type = 'application'),
    'approved',
    'creator approval is persisted'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'rejected'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000002'
         AND type = 'application'$$,
    '42501',
    NULL,
    'project creator cannot reverse an approved application'
);
SELECT lives_ok(
    $$UPDATE public.participation_requests
         SET status = 'rejected'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000003'
         AND type = 'application'$$,
    'project creator can reject an application'
);
SELECT is(
    (SELECT r.status::text FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000003'
        AND r.type = 'application'),
    'rejected',
    'creator rejection is persisted'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000003'
         AND type = 'application'$$,
    '42501',
    NULL,
    'project creator cannot reverse a rejected application'
);
SELECT lives_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000004', 'invitation'),
             ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000005', 'invitation')$$,
    'project creator can create pending invitations'
);
SELECT throws_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000001', 'invitation')$$,
    '42501',
    NULL,
    'project creator cannot invite a non-contributor'
);
SELECT throws_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000099', 'invitation')$$,
    '42501',
    NULL,
    'project creator cannot invite a nonexistent recipient'
);
SELECT throws_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100', NULL, 'invitation')$$,
    '42501',
    NULL,
    'project creator cannot create an invitation without a recipient'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000004'
         AND type = 'invitation'$$,
    '42501',
    NULL,
    'project creator cannot accept an invitation for its recipient'
);

SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000004', true);
UPDATE public.participation_requests
   SET status = 'approved'
 WHERE project_id = '13200000-0000-0000-0000-000000000100'
   AND user_id = '13200000-0000-0000-0000-000000000003'
   AND type = 'application';
SELECT is(
    (SELECT r.status::text FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000003'
        AND r.type = 'application'),
    'rejected',
    'invitation recipient cannot change an application status'
);
SELECT lives_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000004'
         AND type = 'invitation'$$,
    'invitation recipient can accept an invitation'
);
SELECT is(
    (SELECT r.status::text FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000004'
        AND r.type = 'invitation'),
    'approved',
    'invitation acceptance is persisted'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'rejected'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000004'
         AND type = 'invitation'$$,
    '42501',
    NULL,
    'invitation recipient cannot reverse an accepted invitation'
);

SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000005', true);
SELECT lives_ok(
    $$UPDATE public.participation_requests
         SET status = 'rejected'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000005'
         AND type = 'invitation'$$,
    'invitation recipient can reject an invitation'
);
SELECT is(
    (SELECT r.status::text FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000005'
        AND r.type = 'invitation'),
    'rejected',
    'invitation rejection is persisted'
);
SELECT throws_ok(
    $$UPDATE public.participation_requests
         SET status = 'approved'
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000005'
         AND type = 'invitation'$$,
    '42501',
    NULL,
    'invitation recipient cannot reverse a rejected invitation'
);

SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000006', true);
UPDATE public.participation_requests
   SET status = 'approved'
 WHERE project_id = '13200000-0000-0000-0000-000000000100'
   AND user_id = '13200000-0000-0000-0000-000000000003'
   AND type = 'application';
SELECT is(
    (
        SELECT r.status::text
          FROM public.participation_requests AS r
         WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
           AND r.user_id = '13200000-0000-0000-0000-000000000003'
           AND r.type = 'application'
    ),
    'rejected',
    'unrelated authenticated user cannot modify another request'
);

-- The request owner keeps the existing hard-delete path for their own request.
SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000006', true);
SELECT lives_ok(
    $$INSERT INTO public.participation_requests (project_id, user_id, type)
      VALUES ('13200000-0000-0000-0000-000000000100',
              '13200000-0000-0000-0000-000000000006', 'application')$$,
    'unrelated contributor can create their own request fixture'
);
SELECT lives_ok(
    $$DELETE FROM public.participation_requests
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000006'
         AND type = 'application'$$,
    'request owner can still delete their own request'
);
SELECT is(
    (SELECT count(*)::integer FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000006'
        AND r.type = 'application'),
    0,
    'request owner deletion removes the row'
);

-- The project creator keeps the existing delete path for project requests.
SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000001', true);
SELECT lives_ok(
    $$DELETE FROM public.participation_requests
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000004'
         AND type = 'invitation'$$,
    'project creator can still delete a project request'
);
SELECT is(
    (SELECT count(*)::integer FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000004'
        AND r.type = 'invitation'),
    0,
    'project creator deletion removes the row'
);

SELECT set_config('request.jwt.claim.sub', '13200000-0000-0000-0000-000000000005', true);
SELECT lives_ok(
    $$UPDATE public.participation_requests
         SET deleted_at = now()
       WHERE project_id = '13200000-0000-0000-0000-000000000100'
         AND user_id = '13200000-0000-0000-0000-000000000005'
         AND type = 'invitation'$$,
    'invitation recipient can still soft-delete their invitation'
);
SELECT ok(
    (SELECT r.deleted_at IS NOT NULL FROM public.participation_requests AS r
      WHERE r.project_id = '13200000-0000-0000-0000-000000000100'
        AND r.user_id = '13200000-0000-0000-0000-000000000005'
        AND r.type = 'invitation'),
    'invitation soft deletion is persisted'
);

SELECT * FROM finish();
ROLLBACK;
