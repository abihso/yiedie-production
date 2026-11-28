import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createFixture, emit, event } from './helpers.js';

async function direct(owner, other) {
  return (await owner.request('post', '/api/conversations', { kind: 'direct', memberIds: [other.id] }).expect(201)).body.conversation;
}

const inbox = async (user) => (await user.request('get', '/api/conversations').expect(200)).body.conversations;

test('message requests, acceptance, dismissal and unread markers persist independently for each member', async (t) => {
  const fixture = await createFixture(t);
  const alice = await fixture.account();
  const bob = await fixture.account();
  const outsider = await fixture.account();
  const conversation = await direct(alice, bob);
  assert.equal((await inbox(alice))[0].inboxState, 'accepted');
  assert.equal((await inbox(bob))[0].inboxState, 'pending');
  const path = `/api/conversations/${conversation.id}`;
  const first = (await alice.request('post', `${path}/messages`, { body: 'Hello' }).expect(201)).body.message;
  const second = (await alice.request('post', `${path}/messages`, { body: 'How are you?' }).expect(201)).body.message;
  assert.equal((await inbox(bob))[0].unreadCount, 2);
  await outsider.request('patch', `${path}/inbox`, { state: 'accepted' }).expect(404);
  await outsider.request('post', `${path}/read`, { messageId: second.id }).expect(404);
  await bob.request('patch', `${path}/inbox`, { state: 'invalid' }).expect(400);
  const live = await bob.socket();
  const updated = event(live, 'conversation:updated');
  await bob.request('patch', `${path}/inbox`, { state: 'dismissed' }).expect(200);
  assert.equal((await updated).id, conversation.id);
  assert.equal((await inbox(bob))[0].inboxState, 'dismissed');
  assert.equal((await inbox(alice))[0].inboxState, 'accepted');
  await bob.request('patch', `${path}/inbox`, { state: 'accepted' }).expect(200);
  assert.equal((await inbox(bob))[0].inboxState, 'accepted');
  await bob.request('post', `${path}/read`, { messageId: first.id }).expect(204);
  assert.equal((await inbox(bob))[0].unreadCount, 1, 'marking visible messages must not mark newer messages read');
  await bob.request('post', `${path}/read`, { messageId: second.id }).expect(204);
  await bob.request('post', `${path}/read`, { messageId: first.id }).expect(204);
  assert.equal((await inbox(bob))[0].unreadCount, 0, 'read marker cannot move backwards');
  await bob.request('post', `${path}/read`, { messageId: randomUUID() }).expect(204);
  assert.equal((await inbox(bob))[0].unreadCount, 0);
  await bob.request('patch', `${path}/inbox`, { state: 'dismissed' }).expect(200);
  await bob.request('post', `${path}/messages`, { body: 'Hello back' }).expect(201);
  assert.equal((await inbox(bob))[0].inboxState, 'accepted', 'replying from another client accepts the conversation');

  await outsider.request('post', `/api/users/${alice.id}/follow`).expect(200);
  await direct(alice, outsider);
  assert.equal((await inbox(outsider))[0].inboxState, 'accepted', 'people the recipient follows go straight into the inbox');
});

test('message cursor pagination stays stable as new messages arrive and never exposes another conversation', async (t) => {
  const fixture = await createFixture(t);
  const alice = await fixture.account();
  const bob = await fixture.account();
  const outsider = await fixture.account();
  const conversation = await direct(alice, bob);
  const path = `/api/conversations/${conversation.id}/messages`;
  const ids = Array.from({ length: 55 }, () => randomUUID());
  // Equal timestamps exercise the deterministic ID tie-breaker.
  for (const id of ids) await fixture.pool.query('INSERT INTO messages (id, conversation_id, sender_id, body, created_at) VALUES ($1,$2,$3,$4,$5)', [id, conversation.id, alice.id, 'Message', '2026-11-01T00:00:00Z']);
  const latest = (await bob.request('get', `${path}?limit=50`).expect(200)).body.messages;
  await alice.request('post', path, { body: 'Arrived while scrolling' }).expect(201);
  const older = (await bob.request('get', `${path}?limit=50&before=${latest.at(-1).id}`).expect(200)).body.messages;
  assert.equal(older.length, 5);
  assert.equal(new Set([...latest, ...older].map((message) => message.id)).size, 55);
  await outsider.request('get', `${path}?before=${latest[0].id}`).expect(404);
  await bob.request('get', `${path}?before=invalid`).expect(400);
  const other = await direct(alice, outsider);
  const foreign = (await alice.request('post', `/api/conversations/${other.id}/messages`, { body: 'Private' }).expect(201)).body.message;
  assert.deepEqual((await bob.request('get', `${path}?before=${foreign.id}`).expect(200)).body.messages, []);
});

test('call history includes accepted audio and video calls, supports paging and respects membership', async (t) => {
  const fixture = await createFixture(t);
  const alice = await fixture.account();
  const bob = await fixture.account();
  const outsider = await fixture.account();
  const conversation = await direct(alice, bob);
  const caller = await alice.socket();
  const recipient = await bob.socket();
  const ids = [];
  for (const type of ['audio', 'video']) {
    const requested = await emit(caller, 'call:request', { conversationId: conversation.id, targetUserId: bob.id, type });
    assert.equal(requested.ok, true);
    const accepted = await emit(recipient, 'call:accepted', { requestId: requested.data.requestId });
    assert.equal(accepted.ok, true);
    ids.push(accepted.data.callId);
    await alice.request('post', `/api/calls/${accepted.data.callId}/end`).expect(200);
  }
  const history = (await bob.request('get', '/api/calls').expect(200)).body.calls;
  assert.deepEqual(history.map((call) => call.id), ids.reverse());
  assert.ok(history.every((call) => call.endedAt && call.conversationId === conversation.id));
  assert.equal((await alice.request('get', '/api/calls?limit=1&offset=1').expect(200)).body.calls[0].id, ids[1]);
  assert.deepEqual((await outsider.request('get', '/api/calls').expect(200)).body.calls, []);
  await bob.request('get', '/api/calls?limit=101').expect(400);
  await bob.request('get', '/api/calls?offset=-1').expect(400);
});
