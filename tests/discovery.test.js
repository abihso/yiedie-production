import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createFixture, testPool } from "./helpers.js";
import { trendingTopics } from "../src/services/discovery.js";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const post = async (user, topics = [], body = "A community update") =>
  (await user.request("post", "/api/posts", { body, topics }).expect(201)).body
    .post;

const interest = (user, interests) =>
  user.request("patch", "/api/discovery/preferences", { interests });

test("discovery authenticates, validates preferences and tags, and handles an empty community", async (t) => {
  const f = await createFixture(t);
  for (const path of ["suggested", "trending", "preferences"]) {
    await request(f.app).get(`/api/discovery/${path}`).expect(401);
  }
  const viewer = await f.account();
  const other = await f.account();
  const empty = (await viewer.agent.get("/api/discovery/trending").expect(200))
    .body;
  assert.deepEqual(empty.topics, []);
  assert.deepEqual(empty.posts, []);
  const preferences = (
    await viewer.agent.get("/api/discovery/preferences").expect(200)
  ).body;
  assert.equal(preferences.topics.length, 8);
  assert.deepEqual(preferences.interests, []);
  await viewer.agent
    .patch("/api/discovery/preferences")
    .send({ interests: ["law"] })
    .expect(403);
  await interest(viewer, ["law", "business"]).expect(200);
  for (const invalid of [["unknown"], ["law", "law"], "law", null]) {
    await interest(viewer, invalid).expect(400);
  }
  assert.deepEqual(
    (await viewer.agent.get("/api/discovery/preferences")).body.interests,
    ["business", "law"],
  );
  assert.deepEqual(
    (await other.agent.get("/api/discovery/preferences")).body.interests,
    [],
  );
  await interest(viewer, []).expect(200);
  assert.deepEqual(
    (await viewer.agent.get("/api/discovery/preferences")).body.interests,
    [],
  );
  for (const topics of [
    ["unknown"],
    ["law", "law"],
    ["law", "career", "business", "marriage", "parenting", "education"],
  ]) {
    await viewer
      .request("post", "/api/posts", { body: "Invalid tags", topics })
      .expect(400);
  }
  const created = await post(viewer, ["law"]);
  assert.deepEqual(created.topics, [{ slug: "law", title: "Law" }]);
  // Multipart posts use the same validation and persistence as JSON posts.
  const multipart = await viewer.agent
    .post("/api/posts")
    .set("X-CSRF-Token", viewer.csrfToken)
    .field("body", "Tagged multipart post")
    .field("topics", JSON.stringify(["business"]))
    .expect(201);
  assert.equal(multipart.body.post.topics[0].slug, "business");
  await viewer.agent
    .post("/api/posts")
    .set("X-CSRF-Token", viewer.csrfToken)
    .field("body", "Bad tags")
    .field("topics", "{broken")
    .expect(400);
  for (const query of [
    "mode=invalid",
    "limit=51",
    "offset=-1",
    "topic=%27;DROP",
  ]) {
    await viewer.agent.get(`/api/posts?${query}`).expect(400);
  }
});

test("personalised feed, suggestions, following, topic filters and pagination use real account signals", async (t) => {
  const f = await createFixture(t);
  const viewer = await f.account("client", "Viewer");
  const lawyer = await f.account("counsellor", "Legal Counsellor");
  const business = await f.account("client", "Business Author");
  const mutual = await f.account("client", "Connection");
  await lawyer
    .request("patch", "/api/users/me", { specialties: ["Law"] })
    .expect(200);
  const legal = await post(lawyer, ["law"], "Legal conversation");
  const commercial = await post(
    business,
    ["business"],
    "Business conversation",
  );
  await f.pool.query(
    "UPDATE posts SET created_at = now() - interval '1 hour' WHERE id = $1",
    [legal.id],
  );
  await interest(viewer, ["law"]).expect(200);
  let suggested = (
    await viewer.agent.get("/api/discovery/suggested").expect(200)
  ).body;
  assert.equal(suggested.posts[0].id, legal.id);
  assert.match(suggested.posts[0].reason, /Law/);
  assert.equal(suggested.topics[0].slug, "law");
  assert.equal(suggested.people[0].id, lawyer.id);
  assert.equal(
    suggested.people.some((person) => person.id === viewer.id),
    false,
  );
  assert.equal("email" in suggested.people[0], false);
  let feed = (await viewer.agent.get("/api/posts?mode=latest").expect(200)).body
    .posts;
  assert.deepEqual(
    feed.map((p) => p.id),
    [commercial.id, legal.id],
  );
  feed = (await viewer.agent.get("/api/posts?mode=for-you").expect(200)).body
    .posts;
  assert.equal(feed[0].id, legal.id);
  assert.deepEqual(
    (await viewer.agent.get("/api/posts?mode=following")).body.posts,
    [],
  );
  await viewer.request("post", `/api/users/${business.id}/follow`).expect(200);
  await business.request("post", `/api/users/${mutual.id}/follow`).expect(200);
  feed = (await viewer.agent.get("/api/posts?mode=following")).body.posts;
  assert.deepEqual(
    feed.map((p) => p.id),
    [commercial.id],
  );
  suggested = (await viewer.agent.get("/api/discovery/suggested")).body;
  assert.equal(
    suggested.people.some((person) => person.id === business.id),
    false,
  );
  assert.match(
    suggested.people.find((person) => person.id === mutual.id).reason,
    /people you follow/,
  );
  feed = (await viewer.agent.get("/api/posts?topic=law")).body.posts;
  assert.deepEqual(
    feed.map((p) => p.id),
    [legal.id],
  );
  assert.deepEqual(
    (await viewer.agent.get("/api/posts?mode=following&topic=law")).body.posts,
    [],
  );
  feed = (await viewer.agent.get("/api/posts?limit=1&offset=1")).body.posts;
  assert.equal(feed[0].id, legal.id);
  await interest(viewer, []).expect(200);
  await viewer
    .request("delete", `/api/users/${business.id}/follow`)
    .expect(200);
  await viewer.request("post", `/api/posts/${legal.id}/save`).expect(200);
  assert.equal(
    (await viewer.agent.get("/api/posts?mode=for-you")).body.posts[0].id,
    legal.id,
  );
  await viewer.request("post", `/api/posts/${legal.id}/save`).expect(200);
  await viewer.request("post", `/api/posts/${legal.id}/like`).expect(200);
  assert.equal(
    (await viewer.agent.get("/api/posts?mode=for-you")).body.posts[0].id,
    legal.id,
  );
  // Soft-deleted authors must disappear from every discovery surface.
  await f.pool.query("UPDATE users SET deleted_at = now() WHERE id = $1", [
    lawyer.id,
  ]);
  suggested = (await viewer.agent.get("/api/discovery/suggested")).body;
  assert.equal(
    suggested.posts.some((p) => p.id === legal.id),
    false,
  );
  assert.equal(
    suggested.people.some((p) => p.id === lawyer.id),
    false,
  );
  assert.equal(
    suggested.topics.some((p) => p.slug === "law"),
    false,
  );
});

test("trends count recent unique participants, decay, ignore private saves and expire", async (t) => {
  const f = await createFixture(t);
  const author = await f.account();
  const reader = await f.account();
  const law = await post(author, ["law"]);
  const business = await post(author, ["business"]);
  await reader.request("post", `/api/posts/${law.id}/save`).expect(200);
  assert.deepEqual(await trendingTopics(f.pool), []);
  await reader
    .request("post", `/api/posts/${law.id}/comments`, { body: "Joining in" })
    .expect(201);
  let topics = await trendingTopics(f.pool);
  assert.equal(topics[0].slug, "law");
  assert.equal(topics[0].participants, 2);
  assert.equal(topics[0].postCount, 1);
  await reader
    .request("post", `/api/posts/${business.id}/comments`, {
      body: "Business discussion",
    })
    .expect(201);
  await f.pool.query(
    "UPDATE posts SET created_at = now() - interval '23 hours' WHERE id = $1",
    [law.id],
  );
  await f.pool.query(
    "UPDATE post_comments SET created_at = now() - interval '23 hours' WHERE post_id = $1",
    [law.id],
  );
  topics = await trendingTopics(f.pool);
  assert.equal(topics[0].slug, "business");
  // Repeated comments from one actor cannot manufacture extra participants.
  for (let n = 0; n < 3; n++)
    await reader
      .request("post", `/api/posts/${law.id}/comments`, { body: `Again ${n}` })
      .expect(201);
  assert.equal(
    (await trendingTopics(f.pool)).find((p) => p.slug === "law").participants,
    2,
  );
  await f.pool.query(
    "UPDATE posts SET created_at = now() - interval '25 hours'",
  );
  await f.pool.query(
    "UPDATE post_comments SET created_at = now() - interval '25 hours'",
  );
  let response = (await reader.agent.get("/api/discovery/trending").expect(200))
    .body;
  assert.deepEqual(response.topics, []);
  assert.equal(response.posts.length, 2); // Honest latest-post fallback.
  // A recent discussion can revive an older post.
  await author.request("post", `/api/posts/${law.id}/repost`).expect(200);
  await reader.request("post", `/api/posts/${law.id}/like`).expect(200);
  assert.equal((await trendingTopics(f.pool))[0].slug, "law");
  await f.pool.query("UPDATE users SET deleted_at = now() WHERE id = $1", [
    reader.id,
  ]);
  assert.deepEqual(await trendingTopics(f.pool), []);
});

test("saved-post feed is available to every signed-in role and stays private per user", async (t) => {
  const f = await createFixture(t);
  const author = await f.account("client", "Post author");
  const clients = [
    await f.account("client", "Saved client"),
    await f.account("counsellor", "Saved counsellor"),
    await f.account("client", "Saved admin"),
  ];
  await f.pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [
    clients[2].id,
  ]);
  const posts = await Promise.all(
    clients.map((_, index) =>
      post(author, [], `Saved only by account ${index}`),
    ),
  );

  for (let index = 0; index < clients.length; index++) {
    await clients[index]
      .request("post", `/api/posts/${posts[index].id}/save`)
      .expect(200);
  }

  for (let index = 0; index < clients.length; index++) {
    const saved = (
      await clients[index].agent.get("/api/posts?mode=saved").expect(200)
    ).body.posts;
    assert.deepEqual(
      saved.map((item) => item.id),
      [posts[index].id],
    );
    assert.equal(saved[0].saved, true);
  }

  await clients[0].agent.get("/api/posts?mode=saved&limit=1").expect(200);
});

test("recommendations rank before pagination and fresh posts can outrank stale interest matches", async (t) => {
  const f = await createFixture(t);
  const viewer = await f.account();
  const author = await f.account();
  await interest(viewer, ["law"]).expect(200);
  const relevant = await post(author, ["law"]);
  await f.pool.query(
    "UPDATE posts SET created_at = now() - interval '2 hours' WHERE id = $1",
    [relevant.id],
  );
  // More than the default page size of newer, unrelated posts.
  for (let i = 0; i < 51; i++)
    await f.pool.query(
      "INSERT INTO posts (id, author_id, body) VALUES ($1, $2, 'Other post')",
      [randomUUID(), author.id],
    );
  assert.equal(
    (await viewer.agent.get("/api/posts?mode=for-you&limit=1")).body.posts[0]
      .id,
    relevant.id,
  );
  await f.pool.query(
    "UPDATE posts SET created_at = now() - interval '180 days' WHERE id = $1",
    [relevant.id],
  );
  assert.notEqual(
    (await viewer.agent.get("/api/posts?mode=for-you&limit=1")).body.posts[0]
      .id,
    relevant.id,
  );
});

test("Drizzle discovery migration matches the startup schema", async () => {
  const database = await testPool();
  try {
    await database.pool.query("DROP TABLE post_topics, user_interests, topics");
    // Use the test schema under TEST_DATABASE_URL, just as the legacy path does.
    const sql = (
      await readFile(
        new URL("../src/db/drizzle/0007_discovery.sql", import.meta.url),
        "utf8",
      )
    ).replaceAll('"public".', "");
    await database.pool.query(sql);
    assert.equal(
      (await database.pool.query("SELECT slug FROM topics")).rows.length,
      8,
    );
  } finally {
    await database.close();
  }
});
