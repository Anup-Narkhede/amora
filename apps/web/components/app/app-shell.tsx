'use client';

import { KeyRound, LogOut, Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { HospitalSwitcher } from '@/components/app/hospital-switcher';
import { NAVIGATION } from '@/components/app/navigation';
import { Section } from '@/components/app/page';
import { ThemeToggle } from '@/components/app/theme-toggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ChangePinForm } from '@/features/session/components/change-pin-form';
import { can, isPhysicianOrAdmin } from '@/features/session/logic';
import type { Session } from '@/features/session/types';
import { useIdleSignOut } from '@/features/session/useIdleSignOut';
import { useCurrentSession, useSignOut } from '@/features/session/useSession';
import { cn } from '@/lib/utils';

/** Navigation and top bar around every page except login and the API documentation. */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const session = useCurrentSession();
  const [menuOpen, setMenuOpen] = useState(false);
  useIdleSignOut(Boolean(session) && pathname !== '/login');
  if (pathname === '/login' || pathname === '/api-docs' || !session) return <main>{children}</main>;

  if (session.mustChangePin) {
    return (
      <main className="grid min-h-dvh place-items-center bg-accent/40 p-4">
        <div className="w-full max-w-sm">
          <Section title="Choose your own PIN" description="Someone else set your PIN. Change it so only you know it." padded>
            <ChangePinForm />
          </Section>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-sidebar lg:block print:hidden">
        <SidebarContent session={session} pathname={pathname} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0">
              <SheetHeader className="sr-only">
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>Pages and hospitals</SheetDescription>
              </SheetHeader>
              <SidebarContent session={session} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
          <PatientSearch />
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>
        {!session.license.isValid && (
          <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
            <AlertDescription>{session.license.statusMessage} You can view records but not change them.</AlertDescription>
          </Alert>
        )}
        <main id="content" className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function PatientSearch() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  return (
    <form
      role="search"
      className="relative w-full max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const text = query.trim();
        if (text) router.push(`/patients?search=${encodeURIComponent(text)}`);
        setQuery('');
      }}
    >
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search patients"
        placeholder="Search name, UHID or phone"
        className="pl-9"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </form>
  );
}

function SidebarContent({ session, pathname, onNavigate }: {
  session: Session;
  pathname: string;
  onNavigate?: () => void;
}) {
  const signOut = useSignOut();
  const { user } = session;
  const [changingPin, setChangingPin] = useState(false);
  const isCurrent = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`) || (href === '/patients' && pathname.startsWith('/ipd/'));

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-2">
        <HospitalSwitcher session={session} />
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
        {NAVIGATION.map(({ heading, items }) => {
          const visible = items.filter((item) => (!item.area || can(user, item.area, 'view')) && (!item.adminOnly || isPhysicianOrAdmin(user)));
          if (visible.length === 0) return null;
          return (
            <div key={heading}>
              <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{heading}</h2>
              <ul className="flex flex-col gap-0.5">
                {visible.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={isCurrent(href) ? 'page' : undefined}
                      className={cn(
                        'flex h-9 items-center gap-3 rounded-lg px-2 text-sm text-sidebar-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11',
                        isCurrent(href) && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent'
                      )}
                    >
                      <Icon aria-hidden className="size-4 shrink-0" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      {changingPin && (
        <Dialog open onOpenChange={(open) => !open && setChangingPin(false)}>
          <DialogContent aria-describedby="">
            <DialogHeader><DialogTitle>Change my PIN</DialogTitle></DialogHeader>
            <ChangePinForm onDone={() => setChangingPin(false)} />
          </DialogContent>
        </Dialog>
      )}
      <div className="flex items-center gap-1 border-t p-3">
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-medium">{user.staffName}</p>
          <p className="truncate text-xs text-muted-foreground">{user.roleType}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Change my PIN" onClick={() => setChangingPin(true)}>
          <KeyRound />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => void signOut()}>
          <LogOut />
        </Button>
      </div>
    </div>
  );
}
