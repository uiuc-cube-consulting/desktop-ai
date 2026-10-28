-- Pasted text attached to a user message (#90), e.g. meeting notes too long for the message
-- box. Shown as a collapsed chip in the chat and sent to the model with the question.
-- Same row-level policies as the rest of the message: visible if the chat is visible,
-- writable only by the chat's owner.
alter table public.messages
  add column attachments jsonb not null default '[]'::jsonb;

alter table public.messages
  add constraint messages_attachments_is_array check (jsonb_typeof(attachments) = 'array'),
  -- The app caps each paste at ~1 MB; this keeps one message from growing without bound.
  add constraint messages_attachments_size check (octet_length(attachments::text) <= 4000000);
