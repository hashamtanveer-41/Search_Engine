// Skeleton (base) and Loading (derived from it), each on its own section. A skeleton holds the place of
// what loads, in its size, so nothing round it moves when it comes; Loading is a list's "nothing here
// yet" row, and LoadingStrip its "updating" bar.
import * as React from 'react';
import { Avatar, AvatarFallback } from '../src/base/avatar';
import { Button } from '../src/base/button';
import { Skeleton } from '../src/base/skeleton';
import { Loading, LoadingStrip } from '../src/derived/loading';

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function SkeletonDemo() {
  const [student, setStudent] = React.useState<{ name: string; seen: string } | null>(null);
  const load = async () => {
    setStudent(null);
    await wait(1200);
    setStudent({ name: 'Ada Lovelace', seen: 'Last seen 2 hours ago' });
  };
  React.useEffect(() => { void load(); }, []);
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <Skeleton loading={!student} className="size-9 rounded-full">
          <Avatar className="size-9"><AvatarFallback>AL</AvatarFallback></Avatar>
        </Skeleton>
        <div className="grid gap-1">
          <Skeleton loading={!student} className="h-5 w-40 text-sm font-medium">{student?.name}</Skeleton>
          <Skeleton loading={!student} className="h-4 w-40 text-xs text-muted-foreground">{student?.seen}</Skeleton>
        </div>
      </div>
      <Button variant="outline" size="sm" className="w-fit" onClick={load}>Load again</Button>
    </div>
  );
}

const CHAPTERS = ['Chapter 1 · Limits', 'Chapter 2 · Derivatives', 'Chapter 3 · Integrals'];

function LoadingDemo() {
  const [chapters, setChapters] = React.useState<string[] | null>(null);
  const [waiting, setWaiting] = React.useState(false);
  const ask = async (fresh: boolean) => {
    if (fresh) setChapters(null);
    setWaiting(true);
    await wait(1500);
    setChapters(CHAPTERS);
    setWaiting(false);
  };
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => ask(true)}>Load from nothing</Button>
        <Button variant="outline" size="sm" onClick={() => ask(false)} disabled={!chapters}>Update</Button>
      </div>
      <div className="relative w-64 overflow-hidden rounded-md border p-1 text-sm">
        <LoadingStrip when={!!chapters && waiting} label="Updating chapters" />
        {chapters?.map((c) => <div key={c} className="flex h-(--row-height) items-center px-2">{c}</div>)}
        <Loading when={!chapters && waiting} label={<>Loading <b className="font-medium">chapters</b>…</>} />
        {!chapters && !waiting && <div className="flex h-(--row-height) items-center px-2 text-muted-foreground">Nothing loaded yet</div>}
      </div>
    </div>
  );
}

export { SkeletonDemo, LoadingDemo };
