import { Router } from "express";
import Joi from "joi";
import { validate } from "../lib/validation.js";
import { transaction } from "../db/transaction.js";
import { listPosts } from "../services/feed.js";
import {
  topicListSchema,
  validateTopics,
  suggestedTopics,
  suggestedPeople,
  trendingTopics,
} from "../services/discovery.js";

export function discoveryRoutes({ pool, io }) {
  const router = Router();
  router.get("/preferences", async (req, res) => {
    const { rows: topics } = await pool.query(
      "SELECT slug, title FROM topics ORDER BY title",
    );
    const { rows } = await pool.query(
      "SELECT topic_slug FROM user_interests WHERE user_id = $1 ORDER BY topic_slug",
      [req.user.id],
    );
    res.json({ topics, interests: rows.map((row) => row.topic_slug) });
  });
  router.patch("/preferences", async (req, res) => {
    const { interests } = validate(
      Joi.object({ interests: topicListSchema.required() }),
      req.body,
    );
    await validateTopics(pool, interests);
    await transaction(pool, async (client) => {
      // Serialize simultaneous preference replacements for the same account.
      await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
        req.user.id,
      ]);
      await client.query("DELETE FROM user_interests WHERE user_id = $1", [
        req.user.id,
      ]);
      if (interests.length)
        await client.query(
          "INSERT INTO user_interests (user_id, topic_slug) SELECT $1, unnest($2::text[])",
          [req.user.id, interests],
        );
    });
    io.to(`user:${req.user.id}`).emit("discovery:updated");
    res.json({ interests });
  });
  router.get("/suggested", async (req, res) => {
    const [topics, people, feed] = await Promise.all([
      suggestedTopics(pool, req.user.id),
      suggestedPeople(pool, req.user.id),
      listPosts(pool, req.user.id, { mode: "for-you", limit: 6 }),
    ]);
    res.json({ topics, people, posts: feed.posts });
  });
  router.get("/trending", async (req, res) => {
    const [topics, feed] = await Promise.all([
      trendingTopics(pool),
      listPosts(pool, req.user.id, { limit: 4 }),
    ]);
    res.json({ topics, posts: feed.posts, windowHours: 24 });
  });
  return router;
}
