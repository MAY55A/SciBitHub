-- Participation request authorization model:
-- * Contributors may create only their own pending applications.
-- * Project creators may create pending invitations for their projects.
-- * Project creators manage application status; invitation recipients manage
--   invitation status. Status changes cannot be combined with identity edits.
-- * Request owners and project creators retain the existing soft/hard delete
--   behavior. The public read policy is preserved.
-- RLS controls which rows can be written, column grants limit writable fields,
-- and this invoker trigger validates the old/new row transition so direct
-- PostgREST writes cannot bypass the workflow rules.

CREATE OR REPLACE FUNCTION public.enforce_participation_request_authorization()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    actor_id uuid := auth.uid();
    project_creator uuid;
BEGIN
    SELECT p.creator
      INTO project_creator
      FROM public.projects AS p
     WHERE p.id = NEW.project_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'A participation request must reference an existing project.';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF actor_id IS NULL
           OR NEW.status IS DISTINCT FROM 'pending'::public.validation_status
           OR NEW.deleted_at IS NOT NULL THEN
            RAISE EXCEPTION USING
                ERRCODE = '42501',
                MESSAGE = 'Participation requests must be created pending by an authorized user.';
        END IF;

        IF NEW.type = 'application'::public.request_type THEN
            IF NEW.user_id IS DISTINCT FROM actor_id
               OR project_creator IS NOT DISTINCT FROM actor_id
               OR NOT EXISTS (
                    SELECT 1
                      FROM public.users AS u
                     WHERE u.id = actor_id
                       AND u.role = 'contributor'::public.role
               ) THEN
                RAISE EXCEPTION USING
                    ERRCODE = '42501',
                    MESSAGE = 'Only a contributor may create their own application.';
            END IF;
        ELSIF NEW.type = 'invitation'::public.request_type THEN
            IF NEW.user_id IS NULL
               OR project_creator IS DISTINCT FROM actor_id
               OR NOT EXISTS (
                    SELECT 1
                      FROM public.users AS u
                     WHERE u.id = NEW.user_id
                       AND u.role = 'contributor'::public.role
               ) THEN
                RAISE EXCEPTION USING
                    ERRCODE = '42501',
                    MESSAGE = 'Only the project creator may invite an existing contributor.';
            END IF;
        ELSE
            RAISE EXCEPTION USING
                ERRCODE = '42501',
                MESSAGE = 'Unsupported participation request type.';
        END IF;

        RETURN NEW;
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW.requested_at IS DISTINCT FROM OLD.requested_at THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Participation request identity fields cannot be changed.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status IS DISTINCT FROM 'pending'::public.validation_status
           OR NEW.status IS NULL
           OR NEW.status NOT IN (
            'approved'::public.validation_status,
            'rejected'::public.validation_status
        ) OR (
            (OLD.type = 'application'::public.request_type AND project_creator IS DISTINCT FROM actor_id)
            OR (OLD.type = 'invitation'::public.request_type AND OLD.user_id IS DISTINCT FROM actor_id)
        ) THEN
            RAISE EXCEPTION USING
                ERRCODE = '42501',
                MESSAGE = 'Only pending requests can be approved or rejected by the authorized user.';
        END IF;
    END IF;

    IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
       AND actor_id IS DISTINCT FROM project_creator
       AND actor_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Only the project creator or request owner may change deletion state.';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_participation_request_authorization() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_participation_request_authorization() FROM anon;
REVOKE ALL ON FUNCTION public.enforce_participation_request_authorization() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_participation_request_authorization() TO authenticated;

CREATE TRIGGER participation_requests_authorization_guard
BEFORE INSERT OR UPDATE ON public.participation_requests
FOR EACH ROW
EXECUTE FUNCTION public.enforce_participation_request_authorization();

DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.participation_requests;
CREATE POLICY "Create authorized pending participation requests"
ON public.participation_requests
FOR INSERT TO authenticated
WITH CHECK (
    status = 'pending'::public.validation_status
    AND deleted_at IS NULL
    AND (
        (
            type = 'application'::public.request_type
            AND user_id = (SELECT auth.uid())
            AND EXISTS (
                SELECT 1
                  FROM public.users AS u
                 WHERE u.id = (SELECT auth.uid())
                   AND u.role = 'contributor'::public.role
            )
            AND EXISTS (
                SELECT 1
                  FROM public.projects AS p
                 WHERE p.id = project_id
                   AND p.creator IS DISTINCT FROM (SELECT auth.uid())
            )
        )
        OR
        (
            type = 'invitation'::public.request_type
            AND user_id IS NOT NULL
            AND EXISTS (
                SELECT 1
                  FROM public.users AS u
                 WHERE u.id = participation_requests.user_id
                   AND u.role = 'contributor'::public.role
            )
            AND EXISTS (
                SELECT 1
                  FROM public.projects AS p
                 WHERE p.id = project_id
                   AND p.creator = (SELECT auth.uid())
            )
        )
    )
);

DROP POLICY IF EXISTS "allow project creator and request user to update their requests"
    ON public.participation_requests;
CREATE POLICY "Project creator or request owner may update requests"
ON public.participation_requests
FOR UPDATE TO authenticated
USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
        SELECT 1
          FROM public.projects AS p
         WHERE p.id = participation_requests.project_id
           AND p.creator = (SELECT auth.uid())
    )
)
WITH CHECK (
    user_id = (SELECT auth.uid())
    OR EXISTS (
        SELECT 1
          FROM public.projects AS p
         WHERE p.id = participation_requests.project_id
           AND p.creator = (SELECT auth.uid())
    )
);

-- Preserve public reads while removing all direct anonymous writes. Authenticated
-- clients can insert only workflow fields and update only status/deletion state.
REVOKE ALL ON TABLE public.participation_requests FROM anon;
GRANT SELECT ON TABLE public.participation_requests TO anon;

REVOKE ALL ON TABLE public.participation_requests FROM authenticated;
GRANT SELECT, DELETE ON TABLE public.participation_requests TO authenticated;
GRANT INSERT (project_id, user_id, type, status, requested_at)
    ON TABLE public.participation_requests TO authenticated;
GRANT UPDATE (status, deleted_at)
    ON TABLE public.participation_requests TO authenticated;

REVOKE ALL ON SEQUENCE public.participation_requests_id_seq FROM anon;
REVOKE ALL ON SEQUENCE public.participation_requests_id_seq FROM authenticated;
GRANT USAGE ON SEQUENCE public.participation_requests_id_seq TO authenticated;
