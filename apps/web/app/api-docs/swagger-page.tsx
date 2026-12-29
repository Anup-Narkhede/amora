'use client';

import 'swagger-ui-dist/swagger-ui.css';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@/lib/hooks';
import { request } from '@/lib/apiClient';

export function SwaggerPage() {
  const container = useRef<HTMLDivElement>(null);
  const { data: document, error } = useQuery<object | null>(['openapi'], () => request<object>('GET', 'openapi'), null);

  useEffect(() => {
    if (!document) return;
    let active = true;
    // Loaded only here: it's large, and no other page needs it.
    void import('swagger-ui-dist/swagger-ui-es-bundle.js').then(({ default: SwaggerUI }) => {
      if (active) {
        SwaggerUI({ domNode: container.current, spec: document, docExpansion: 'none', filter: true, defaultModelsExpandDepth: 0 });
      }
    });
    return () => {
      active = false;
    };
  }, [document]);

  return (
    // Swagger has no dark design, so this page is always light.
    // Its "Authorize" button is hidden: signing in to the app is all that's needed.
    <div className="min-h-dvh bg-white text-black [&_.auth-wrapper]:hidden! [&_.authorization\_\_btn]:hidden!">
      <div className="mx-auto flex max-w-[1460px] items-center justify-between px-5 pt-4">
        <Button asChild variant="link" className="px-0 text-emerald-800"><Link href="/">Back to the app</Link></Button>
        <a className="text-sm text-emerald-800 underline-offset-4 hover:underline" href="/api/openapi" download="hms-openapi.json">Download OpenAPI file</a>
      </div>
      {error && <p role="alert" className="p-8 text-center text-red-700">{error}</p>}
      {!document && !error && <p role="status" className="p-8 text-center">Loading the documentation…</p>}
      <div ref={container} />
    </div>
  );
}
