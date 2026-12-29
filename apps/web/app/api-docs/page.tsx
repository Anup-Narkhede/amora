import type { Metadata } from 'next';
import { SwaggerPage } from './swagger-page';

export const metadata: Metadata = { title: 'API documentation' };

export default function ApiDocsPage() {
  return <SwaggerPage />;
}
