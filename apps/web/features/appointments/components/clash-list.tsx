import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { clashKey, describeClash, type Clash } from '../logic';

/** Says who, where and when a booking overlaps. */
export function ClashWarning({ clashes }: { clashes: Clash[] }) {
  return (
    <Alert className="border-warning/50 bg-warning/10">
      <TriangleAlert className="text-warning" />
      <AlertTitle>This overlaps another booking</AlertTitle>
      <AlertDescription className="text-foreground">
        <ul className="list-disc pl-4">
          {clashes.map((clash) => <li key={clashKey(clash)}>{describeClash(clash)}</li>)}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
