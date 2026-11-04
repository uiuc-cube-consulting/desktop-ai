# 26 · Model picker & performance mode

Settings → Local AI lets each person choose which chat model their laptop uses, from the models execs approved in `app_config`. **Automatic** (the default) keeps the RAM-based pick: `chat_model`, or `chat_model_small` below `small_model_max_ram_gb`.

- **The list** is `chat_model`, `chat_model_small` and the optional `chat_models_allowed` array (at most 10 tags). Execs edit it in Admin → App settings → Extra chat models.
- **The choice** is saved in localStorage on the laptop. If execs remove that model, the app goes back to Automatic.
- **Downloads ask first.** Picking a model that isn't on the laptop shows its size (looked up in the Ollama registry: only the model name is sent) and downloads after the user confirms, with progress in Settings and the status pill.
- **Recent speed** is the average generation speed (Ollama's `eval_count / eval_duration`, prompt reading not included) over the last 10 answers with the current model. It's kept per model.
- **Search is unaffected.** The embedding model isn't pickable, so switching chat models never needs re-embedding.

```
26-model-picker/
  modelChoice.ts   saved choice + resolving it against the approved list
  modelSize.ts     registry size lookup for the confirm dialog
  perfStats.ts     per-model tokens/sec history
```

**Test:** `npx vitest run src/features/26-model-picker src/lib/config.test.ts src/features/11-admin-console`.
