import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ErrorState, Notice } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { parseConfig } from '@/lib/config';
import { useSession } from '@/lib/session';
import { listConfigRows, saveConfigValue } from './adminApi';
import { CONFIG_FIELDS, validateConfigValue, type ConfigField } from './adminHelpers';
import { useLoad } from './useLoad';

function ConfigRow({
  f,
  current,
  onSaved,
}: {
  f: ConfigField;
  current: string;
  onSaved: () => Promise<void>;
}) {
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = value.trim() !== current;

  const save = async () => {
    const v = validateConfigValue(f, value);
    if (!v.ok) return setError(v.error);
    setSaving(true);
    setError(null);
    try {
      await saveConfigValue(f.key, v.value);
      toast.success(`${f.label} saved`, {
        description: 'Laptops pick it up the next time the app starts.',
      });
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="grid gap-x-6 gap-y-1.5 border-t border-border px-5 py-4 first:border-t-0 sm:grid-cols-[1fr_18rem]"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div>
        <label htmlFor={`cfg-${f.key}`} className="text-ui font-semibold">
          {f.label}
        </label>
        <p className="text-xs leading-relaxed text-muted">{f.help}</p>
        {f.warning && dirty && (
          <p className="mt-1 flex gap-1.5 text-xs leading-relaxed text-gold-text">
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
            {f.warning}
          </p>
        )}
        <p className="mt-1 font-mono text-[11px] text-muted">{f.key}</p>
      </div>
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <Input
            id={`cfg-${f.key}`}
            value={value}
            inputMode={f.kind === 'number' ? 'decimal' : undefined}
            className="font-mono"
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
          />
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </form>
  );
}

export function ConfigAdmin() {
  const session = useSession();
  const { data, error, loading, reload } = useLoad(listConfigRows);
  const config = data ? parseConfig(data) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
      <Notice tone="info">
        These settings apply to everyone. Model changes download in the background on each laptop’s
        next launch. Use exact tags from ollama.com/library.
      </Notice>
      {error ? (
        <ErrorState
          title="Couldn’t load app settings"
          description={error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      ) : loading && !config ? (
        <div className="space-y-2" aria-label="Loading app settings">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : (
        config && (
          <section className="rounded-lg border border-border bg-surface">
            {CONFIG_FIELDS.map((f) => {
              const v = config[f.field];
              const current = Array.isArray(v) ? v.join(', ') : String(v);
              return (
                <ConfigRow
                  // Re-mount after a save so the field shows the stored value.
                  key={`${f.key}:${current}`}
                  f={f}
                  current={current}
                  onSaved={async () => {
                    await Promise.all([reload(), session.refresh()]);
                  }}
                />
              );
            })}
          </section>
        )
      )}
    </div>
  );
}
