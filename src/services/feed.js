import { affinityCte } from "./discovery.js";

export async function listPosts(
  pool,
  userId,
  { mode = "latest", topic = null, limit = 50, offset = 0 } = {},
) {
  const { rows } = await pool.query(
    `WITH ${affinityCte}, like_counts AS (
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
      SELECT p.id, p.body, p.media_type AS "mediaType", p.media_url AS "mediaUrl", p.created_at AS "createdAt",
             u.id AS "authorId", u.full_name AS "authorFullName", u.role AS "authorRole",
             u.avatar_url AS "authorAvatarUrl",
             COALESCE(pt.topics, '[]'::json) AS topics,
             COALESCE(pt.affinity, 0) AS affinity, pt.reason AS "topicReason",
             EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = p.author_id) AS following,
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
        FROM posts p
        JOIN users u ON u.id = p.author_id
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
         AND ($2 <> 'following' OR EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = p.author_id))
         AND ($2 <> 'saved' OR EXISTS (SELECT 1 FROM post_saves WHERE user_id = $1 AND post_id = p.id))
         AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM post_topics WHERE post_id = p.id AND topic_slug = $3))
       ORDER BY CASE WHEN $2 = 'for-you' THEN
         (1 + COALESCE(pt.affinity, 0) * 3
          + CASE WHEN EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = p.author_id) THEN 5 ELSE 0 END
          + LN(1 + COALESCE(lc.likes, 0) + 2 * COALESCE(rc.reposts, 0)))
         / POWER(1 + GREATEST(0, EXTRACT(EPOCH FROM (now() - p.created_at))) / 86400, 0.8)
         ELSE 0 END DESC,
         p.created_at DESC, p.id DESC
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
