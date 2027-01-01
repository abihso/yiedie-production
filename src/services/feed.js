import { affinityCte } from "./discovery.js";

export async function listPosts(
  pool,
  userId,
  { mode = "latest", topic = null, limit = 50, offset = 0 } = {},
) {
  const { rows } = await pool.query(
    `WITH ${affinityCte}, activities AS (
          SELECT 'post:' || p.id::text AS "feedItemId", p.id AS "postId",
                 p.author_id AS "activityUserId", p.created_at AS "activityAt",
                 false AS "isRepost", NULL::text AS "shareComment"
          FROM posts p
          UNION ALL
          SELECT 'repost:' || pr.user_id::text || ':' || pr.post_id::text,
                 pr.post_id, pr.user_id, pr.created_at, true, pr.comment
          FROM post_reposts pr
        ), like_counts AS (
          SELECT post_id, COUNT(*)::int AS likes
          FROM post_likes
          GROUP BY post_id
        ),
        repost_counts AS (
          SELECT post_id, COUNT(*)::int AS reposts
          FROM post_reposts
          GROUP BY post_id
        ),
        save_counts AS (
          SELECT post_id, COUNT(*)::int AS saves
          FROM post_saves
          GROUP BY post_id
        )
      SELECT a."feedItemId", a."isRepost", a."shareComment",
             CASE WHEN a."isRepost" THEN activity_user.id END AS "reposterId",
             CASE WHEN a."isRepost" THEN activity_user.full_name END AS "reposterName",
             CASE WHEN a."isRepost" THEN activity_user.avatar_url END AS "reposterAvatarUrl",
             p.id, p.body, p.media_type AS "mediaType", p.media_url AS "mediaUrl",
             p.created_at AS "originalCreatedAt", a."activityAt" AS "createdAt",
             u.id AS "authorId", u.full_name AS "authorFullName", u.role AS "authorRole",
             u.avatar_url AS "authorAvatarUrl",
             COALESCE(pt.topics, '[]'::json) AS topics,
             COALESCE(pt.affinity, 0) AS affinity, pt.reason AS "topicReason",
             EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = a."activityUserId") AS following,
             COALESCE(lc.likes, 0) AS likes,
             COALESCE(rc.reposts, 0) AS reposts,
             COALESCE(sc.saves, 0) AS saves,
             EXISTS (
               SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = $1
             ) AS liked,
             EXISTS (
               SELECT 1 FROM post_reposts pr WHERE pr.post_id = p.id AND pr.user_id = $1
             ) AS reposted,
             EXISTS (
               SELECT 1 FROM post_saves ps WHERE ps.post_id = p.id AND ps.user_id = $1
             ) AS saved
        FROM activities a
        JOIN posts p ON p.id = a."postId"
        JOIN users u ON u.id = p.author_id
        JOIN users activity_user ON activity_user.id = a."activityUserId"
        LEFT JOIN like_counts lc ON lc.post_id = p.id
        LEFT JOIN repost_counts rc ON rc.post_id = p.id
        LEFT JOIN save_counts sc ON sc.post_id = p.id
        LEFT JOIN LATERAL (
          SELECT json_agg(json_build_object('slug', t.slug, 'title', t.title) ORDER BY t.title) AS topics,
                 MAX(a.weight) AS affinity,
                 (array_agg(CASE WHEN a.weight > 0 THEN t.title END ORDER BY a.weight DESC NULLS LAST))[1] AS reason
          FROM post_topics tags JOIN topics t ON t.slug = tags.topic_slug
          LEFT JOIN affinity a ON a.topic_slug = tags.topic_slug
          WHERE tags.post_id = p.id
        ) pt ON true
       WHERE u.deleted_at IS NULL
         AND activity_user.deleted_at IS NULL
         AND p.moderation_status = 'visible'
         AND ($1::uuid IS NULL OR NOT EXISTS (
           SELECT 1 FROM user_blocks b
            WHERE b.blocker_id = $1 AND b.blocked_id = p.author_id
         ))
         AND ($1::uuid IS NULL OR NOT EXISTS (
           SELECT 1 FROM user_mutes m
            WHERE m.muter_id = $1 AND m.muted_id = p.author_id
         ))
         AND ($2 <> 'following' OR EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = a."activityUserId"))
         AND ($2 <> 'saved' OR (NOT a."isRepost" AND EXISTS (SELECT 1 FROM post_saves WHERE user_id = $1 AND post_id = p.id)))
         AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM post_topics WHERE post_id = p.id AND topic_slug = $3))
       ORDER BY CASE WHEN $2 = 'for-you' THEN
         (1 + COALESCE(pt.affinity, 0) * 3
         + CASE WHEN EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = a."activityUserId") THEN 5 ELSE 0 END
          + LN(1 + COALESCE(lc.likes, 0) + 2 * COALESCE(rc.reposts, 0)))
         / POWER(1 + GREATEST(0, EXTRACT(EPOCH FROM (now() - a."activityAt"))) / 86400, 0.8)
         ELSE 0 END DESC,
         a."activityAt" DESC, a."feedItemId" DESC
       LIMIT $4 OFFSET $5`,
    [userId, mode, topic, limit, offset],
  );

  const postIds = rows.map((row) => row.id);
  const commentsByPost = new Map();
  if (postIds.length) {
    const { rows: commentRows } = await pool.query(
      `SELECT c.id, c.post_id AS "postId", c.body, c.created_at AS "createdAt",
                u.id AS "authorId", u.full_name AS "authorFullName", u.role AS "authorRole",
                u.avatar_url AS "authorAvatarUrl"
           FROM post_comments c
           JOIN users u ON u.id = c.author_id
          WHERE c.post_id = ANY($1) AND u.deleted_at IS NULL
          ORDER BY c.created_at ASC, c.id`,
      [postIds],
    );
    for (const comment of commentRows) {
      const list = commentsByPost.get(comment.postId) ?? [];
      list.push({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        author: {
          id: comment.authorId,
          fullName: comment.authorFullName,
          role: comment.authorRole,
          avatarUrl: comment.authorAvatarUrl,
        },
      });
      commentsByPost.set(comment.postId, list);
    }
  }

  return {
    posts: rows.map((row) => ({
      feedItemId: row.feedItemId,
      repostedBy: row.isRepost
        ? {
            id: row.reposterId,
            fullName: row.reposterName,
            avatarUrl: row.reposterAvatarUrl,
          }
        : null,
      shareComment: row.shareComment || "",
      id: row.id,
      body: row.body,
      topics: row.topics,
      reason:
        mode === "for-you"
          ? row.topicReason
            ? `Based on your interest in ${row.topicReason}`
            : row.following
              ? "From someone you follow"
              : "Recent community activity"
          : undefined,
      mediaType: row.mediaType,
      mediaUrl: row.mediaUrl,
      createdAt: row.createdAt,
      originalCreatedAt: row.originalCreatedAt,
      likes: Number(row.likes ?? 0),
      liked: Boolean(row.liked),
      comments: commentsByPost.get(row.id) ?? [],
      reposts: Number(row.reposts ?? 0),
      reposted: Boolean(row.reposted),
      saves: Number(row.saves ?? 0),
      saved: Boolean(row.saved),
      author: {
        id: row.authorId,
        fullName: row.authorFullName,
        role: row.authorRole,
        avatarUrl: row.authorAvatarUrl,
      },
    })),
  };
}
