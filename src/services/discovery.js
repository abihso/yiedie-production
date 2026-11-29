import Joi from "joi";
import { AppError } from "../lib/errors.js";

export const topicListSchema = Joi.array()
  .items(
    Joi.string()
      .pattern(/^[a-z-]+$/)
      .max(80),
  )
  .unique()
  .max(8);

export async function validateTopics(pool, slugs) {
  if (!slugs.length) return;
  const { rows } = await pool.query(
    "SELECT slug FROM topics WHERE slug = ANY($1::text[])",
    [slugs],
  );
  if (rows.length !== slugs.length)
    throw new AppError(
      400,
      "INVALID_TOPIC",
      "Choose a topic from the available topics.",
    );
}

// Only explicit preferences and the viewer's own community interactions contribute.
// Private messages, bookings and counselling notes never enter these queries.
export const affinityCte = `affinity AS (
  SELECT topic_slug, SUM(weight) AS weight FROM (
    SELECT topic_slug, 6 AS weight FROM user_interests WHERE user_id = $1
    UNION ALL
    SELECT pt.topic_slug, LEAST(COUNT(*), 3)::int AS weight
    FROM post_likes l JOIN post_topics pt ON pt.post_id = l.post_id
    JOIN posts p ON p.id = l.post_id JOIN users u ON u.id = p.author_id
    WHERE l.user_id = $1 AND l.created_at >= now() - interval '30 days' AND u.deleted_at IS NULL
    GROUP BY pt.topic_slug
    UNION ALL
    SELECT pt.topic_slug, LEAST(COUNT(*) * 2, 6)::int AS weight
    FROM post_saves s JOIN post_topics pt ON pt.post_id = s.post_id
    JOIN posts p ON p.id = s.post_id JOIN users u ON u.id = p.author_id
    WHERE s.user_id = $1 AND s.created_at >= now() - interval '30 days' AND u.deleted_at IS NULL
    GROUP BY pt.topic_slug
  ) signals GROUP BY topic_slug
)`;

export async function suggestedTopics(pool, userId) {
  const { rows } = await pool.query(
    `WITH ${affinityCte}
    SELECT t.slug, t.title, COUNT(DISTINCT p.id)::int AS "postCount",
      CASE WHEN COALESCE(a.weight, 0) > 0 THEN 'Based on your interests and activity'
        ELSE 'Explore community conversations' END AS reason
    FROM topics t
    LEFT JOIN affinity a ON a.topic_slug = t.slug
    JOIN post_topics pt ON pt.topic_slug = t.slug
    JOIN posts p ON p.id = pt.post_id
    JOIN users u ON u.id = p.author_id AND u.deleted_at IS NULL
    WHERE p.created_at >= now() - interval '30 days'
    GROUP BY t.slug, t.title, a.weight
    ORDER BY COALESCE(a.weight, 0) DESC, COUNT(DISTINCT p.id) DESC, t.slug
    LIMIT 6`,
    [userId],
  );
  return rows;
}

export async function suggestedPeople(pool, userId) {
  const { rows } = await pool.query(
    `WITH ${affinityCte}, candidates AS (
    SELECT u.id, u.full_name AS "fullName", u.role, u.bio, u.specialties,
      u.avatar_url AS "avatarUrl", false AS "isFollowing",
      (SELECT COUNT(*)::int FROM follows mine JOIN follows theirs ON theirs.follower_id = mine.following_id
       JOIN users connection ON connection.id = mine.following_id AND connection.deleted_at IS NULL
       WHERE mine.follower_id = $1 AND theirs.following_id = u.id) AS mutuals,
      COALESCE((SELECT MAX(a.weight) FROM affinity a JOIN topics t ON t.slug = a.topic_slug
        WHERE EXISTS (SELECT 1 FROM unnest(u.specialties) specialty
          WHERE lower(specialty) LIKE '%' || lower(t.title) || '%' OR lower(specialty) = t.slug)
        OR EXISTS (SELECT 1 FROM posts p JOIN post_topics pt ON pt.post_id = p.id
          WHERE p.author_id = u.id AND pt.topic_slug = a.topic_slug AND p.created_at >= now() - interval '30 days')
      ), 0) AS affinity,
      (SELECT MAX(created_at) FROM posts WHERE author_id = u.id) AS active_at
    FROM users u WHERE u.deleted_at IS NULL AND u.id <> $1 AND u.role <> 'admin'
      AND NOT EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = u.id)
  ), ranked AS (
    SELECT *, row_number() OVER (PARTITION BY role ORDER BY affinity * 3 + LEAST(mutuals, 5) * 2 DESC,
      active_at DESC NULLS LAST, id) AS role_rank FROM candidates
  ) SELECT id, "fullName", role, bio, specialties, "avatarUrl", "isFollowing",
      CASE WHEN affinity > 0 THEN 'Matches your interests and activity'
           WHEN mutuals > 0 THEN 'Followed by people you follow'
           WHEN role = 'counsellor' THEN 'Discover a counsellor'
           ELSE 'Discover a community member' END AS reason
    FROM ranked ORDER BY affinity * 3 + LEAST(mutuals, 5) * 2 DESC, role_rank, role, id LIMIT 8`,
    [userId],
  );
  return rows;
}

export async function trendingTopics(pool) {
  // A repeated comment by the same person counts once per post. Saves are private
  // and do not contribute to public trending counts.
  const { rows } = await pool.query(`WITH events AS (
    SELECT id AS post_id, author_id AS actor_id, created_at, 1 AS weight FROM posts
      WHERE created_at >= now() - interval '24 hours'
    UNION ALL
    SELECT post_id, user_id, created_at, 1 FROM post_likes WHERE created_at >= now() - interval '24 hours'
    UNION ALL
    SELECT post_id, user_id, created_at, 3 FROM post_reposts WHERE created_at >= now() - interval '24 hours'
    UNION ALL
    SELECT post_id, author_id, MAX(created_at), 2 FROM post_comments
      WHERE created_at >= now() - interval '24 hours' GROUP BY post_id, author_id
  ), activity AS (
    SELECT e.* FROM events e
    JOIN posts p ON p.id = e.post_id JOIN users author ON author.id = p.author_id
    JOIN users actor ON actor.id = e.actor_id
    WHERE author.deleted_at IS NULL AND actor.deleted_at IS NULL
  ) SELECT t.slug, t.title, COUNT(DISTINCT a.post_id)::int AS "postCount",
      COUNT(DISTINCT a.actor_id)::int AS participants,
      SUM(a.weight / (1 + GREATEST(0, EXTRACT(EPOCH FROM (now() - a.created_at))) / 3600)) AS score
    FROM activity a JOIN post_topics pt ON pt.post_id = a.post_id JOIN topics t ON t.slug = pt.topic_slug
    GROUP BY t.slug, t.title HAVING COUNT(DISTINCT a.actor_id) >= 2
    ORDER BY score DESC, t.slug LIMIT 6`);
  return rows.map(({ score, ...topic }) => topic);
}
