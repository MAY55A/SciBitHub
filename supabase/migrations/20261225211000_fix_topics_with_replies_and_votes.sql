-- Forum topic comments are stored in comments.forum_topic, not comments.discussion.
-- Fix the reply count in topics_with_replies_and_votes (previously always 0).
CREATE OR REPLACE VIEW "public"."topics_with_replies_and_votes" WITH ("security_invoker"='on') AS
 SELECT "t"."id",
    "t"."title",
    "t"."content",
    "t"."tags",
    "t"."views",
    "t"."is_featured",
    "t"."created_at",
    "t"."updated_at",
    "t"."creator" AS "creator_id",
    "t"."project" AS "project_id",
    "t"."deleted_at",
    "jsonb_build_object"('id', "u"."id", 'username', "u"."username", 'profile_picture', "u"."profile_picture", 'role', "u"."role", 'metadata', "u"."metadata", 'deleted_at', "u"."deleted_at") AS "creator",
    "jsonb_build_object"('id', "p"."id", 'name', "p"."name", 'creator', "p"."creator", 'deleted_at', "p"."deleted_at") AS "project",
    "c"."replies",
    "v"."upvotes",
    "v"."downvotes"
   FROM (((("public"."forum_topics" "t"
     LEFT JOIN "public"."users" "u" ON (("u"."id" = "t"."creator")))
     LEFT JOIN "public"."projects" "p" ON (("p"."id" = "t"."project")))
     LEFT JOIN LATERAL ( SELECT "count"(*) AS "replies"
           FROM "public"."comments" "c_1"
          WHERE ("c_1"."forum_topic" = "t"."id")) "c" ON (true))
     LEFT JOIN LATERAL ( SELECT "count"(*) FILTER (WHERE ("v_1"."vote" = 1)) AS "upvotes",
            "count"(*) FILTER (WHERE ("v_1"."vote" = '-1'::integer)) AS "downvotes"
           FROM "public"."votes" "v_1"
          WHERE (("v_1"."voted" = "t"."id") AND ("v_1"."voted_type" = 'forum topic'::"text"))) "v" ON (true));
