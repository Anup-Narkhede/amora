'use client';

import { useState } from 'react';
import { TextAreaField } from '@/components/app/fields';
import { Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/apiClient';
import { useAction } from '@/lib/hooks';
import type { License } from '../logic';

export function LicenseSection({ license, hospitalId }: { license: License; hospitalId: string }) {
  const { run, pending } = useAction();
  const [licenseKey, setLicenseKey] = useState('');
  return (
    <Section title="License" description={license.statusMessage} padded>
      <form
        className="flex flex-col items-start gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await run(() => request<License>('PUT', 'license', { licenseKey }), (saved) => saved.statusMessage)) setLicenseKey('');
        }}
      >
        <p className="text-sm text-muted-foreground">Hospital ID, needed to order a key: <span className="font-mono break-all">{hospitalId}</span></p>
        <TextAreaField label="License key" required rows={3} className="w-full" value={licenseKey} onChange={setLicenseKey} />
        <Button type="submit" variant="outline" disabled={pending}>Save license key</Button>
      </form>
    </Section>
  );
}
