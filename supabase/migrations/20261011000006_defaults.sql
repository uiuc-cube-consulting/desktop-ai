-- Production defaults. Safe to run in every environment (unlike seed.sql, which is fake dev data).

-- Remote config. Change a row in the dashboard and every app picks it up on next launch.
-- Model names are Ollama tags (https://ollama.com/library).
insert into public.app_config (key, value) values
  ('chat_model',         '"qwen3:8b"'),
  ('chat_model_small',   '"qwen3:4b"'),   -- used on machines with < 16 GB RAM
  ('embed_model',        '"nomic-embed-text"'),
  ('embed_dimensions',   '768'),          -- must match chunks.embedding; changing it needs a migration
  ('small_model_max_ram_gb', '16'),
  ('min_app_version',    '"0.1.0"'),       -- older apps are told to update before they can chat
  ('retrieval_match_count', '8'),
  ('drive_max_files',    '3')
on conflict (key) do nothing;

-- Starter consulting templates (global). More can be added from the dashboard
-- until the template editor (src/features/17-prompt-library-editor) exists.
insert into public.prompt_templates (title, description, body, scope, created_by) values
(
  'Meeting notes → action items',
  'Turn raw meeting notes into owners, deadlines and open questions.',
  'Here are my raw notes from a {{meeting_type}} meeting with {{client}}:

{{notes}}

Turn them into:
1. A 3-sentence summary
2. Action items as a table: owner | task | due date (write "TBD" if unknown)
3. Open questions we still need answered
4. Decisions that were made',
  'global', null
),
(
  'Client email draft',
  'Draft a concise, professional email to the client.',
  'Draft an email to {{recipient}} at {{client}}.
Purpose: {{purpose}}
Key points to include:
{{key_points}}

Tone: {{tone}}. Keep it under 200 words, end with a clear next step, and do not promise anything not listed above.',
  'global', null
),
(
  'Market sizing outline',
  'Top-down and bottom-up TAM/SAM/SOM outline with assumptions to verify.',
  'Build a market sizing outline for {{product_or_service}} in {{geography}}.
Give both a top-down and a bottom-up approach. For each step list the assumption, a plausible range, and where we could verify it. Finish with TAM / SAM / SOM and the 3 assumptions the answer is most sensitive to. Mark every number you are unsure of as an estimate.',
  'global', null
),
(
  'Competitive analysis / SWOT',
  'Competitor comparison table plus a SWOT for the client.',
  'Client: {{client}} ({{industry}}).
Competitors to compare: {{competitors}}

1. A comparison table across: target customer, pricing, key features, distribution, strengths, weaknesses.
2. A SWOT for {{client}}.
3. Three strategic implications for our recommendation.
Only use facts from the provided context or clearly label them as assumptions.',
  'global', null
),
(
  'Slide deck outline',
  'Storyline and slide-by-slide outline for a client deliverable.',
  'Create a slide-by-slide outline for a {{deck_type}} deck for {{client}}.
Audience: {{audience}}
Main recommendation: {{recommendation}}
Length: about {{slide_count}} slides.

Use a pyramid-principle storyline. For each slide give: action title (a full-sentence takeaway), 2-4 bullet points of content, and the chart or visual that should support it.',
  'global', null
);
