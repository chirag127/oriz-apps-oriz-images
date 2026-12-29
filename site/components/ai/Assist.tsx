'use client';

import type { AiClient, Privacy } from '@chirag127/oriz-ai';
import { AiAssist, type AiAssistProps } from '@chirag127/oriz-ai-settings';
import { Button } from '@chirag127/oriz-ui';
import { useEffect, useState } from 'react';
import { getAiClient, getAiSettingsStore } from '@/lib/ai-client';
import { type AiFeatureId, privacyForFeature } from '@/lib/ai-features';

const ASSIST_CLASS =
  'inline-flex h-8 items-center gap-1 rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50';

type AssistProps = Omit<AiAssistProps, 'client' | 'privacy'> & {
  /** The app feature, for its privacy floor and the user's per-feature choice in Settings. */
  readonly feature: AiFeatureId;
};

/**
 * The kit AiAssist button with the shared settings client and the feature's privacy level.
 * The client is created after mount (no SSR storage) and the level follows settings changes.
 */
export function Assist({ feature, ...props }: AssistProps) {
  const [client, setClient] = useState<AiClient | null>(null);
  const [privacy, setPrivacy] = useState<Privacy | null>(null);
  useEffect(() => {
    const store = getAiSettingsStore();
    const sync = () => setPrivacy(privacyForFeature(store.get(), feature));
    sync();
    setClient(getAiClient());
    return store.subscribe(sync);
  }, [feature]);
  if (!client || !privacy) {
    return (
      <Button type="button" variant="outline" size="sm" disabled>
        {props.label ?? 'AI assist'}
      </Button>
    );
  }
  return <AiAssist client={client} className={ASSIST_CLASS} privacy={privacy} {...props} />;
}
