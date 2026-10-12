# 05 · Prompt templates

Type `/` in the composer (or click **Templates**) to list prompt templates: global ones plus the chat's project's own. Picking a template with `{{placeholders}}` opens a small form. The filled text goes into the composer for you to review and send. Five consulting templates ship in the defaults migration.

```
05-prompt-templates/
  templates.ts         placeholder parsing/filling, labels, matching (+ test)
  templatesApi.ts      list global + project templates
  TemplatePicker.tsx   TemplateMenu (list) + TemplateForm (placeholders)
```

**Test:** `npx vitest run src/features/05-prompt-templates`. Permissions: `supabase/tests/060_config_and_templates_test.sql`.
