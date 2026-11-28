ALTER TABLE conversation_members
  ADD COLUMN IF NOT EXISTS inbox_state text NOT NULL DEFAULT 'accepted',
  ADD COLUMN IF NOT EXISTS last_read_at timestamptz;
ALTER TABLE conversation_members DROP CONSTRAINT IF EXISTS conversation_members_inbox_state_check;
ALTER TABLE conversation_members ADD CONSTRAINT conversation_members_inbox_state_check
  CHECK (inbox_state IN ('pending', 'accepted', 'dismissed'));
