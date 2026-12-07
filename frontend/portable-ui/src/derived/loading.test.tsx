import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { Loading, LoadingBlock, LoadingStrip } from './loading';
import { useServerList } from './use-server-list';

afterEach(cleanup);

describe('Loading', () => {
  it('is one row a row high, told as a status, with any JSX as its label', () => {
    render(<Loading when label={<>Loading <b>classes</b>…</>} />);
    const row = screen.getByRole('status');
    expect(row.textContent).toBe('Loading classes…');
    expect(row.querySelector('b')).toBeTruthy();
    expect(document.querySelector<HTMLElement>('[data-slot=skeleton]')!.className).toContain('h-(--row-height)');
  });

  it('is gone when not waiting, or shows what was given in its place', () => {
    const { rerender, container } = render(<Loading when={false} />);
    expect(container.innerHTML).toBe('');
    rerender(<Loading when={false}>Nobody by that name</Loading>);
    expect(screen.getByText('Nobody by that name')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('LoadingStrip', () => {
  it('is a thin bar over the top of its box while updating, taking no room, and gone otherwise', () => {
    const { rerender, container } = render(<LoadingStrip when label="Updating classes" />);
    const strip = screen.getByRole('progressbar', { name: 'Updating classes' });
    expect(strip.className).toContain('absolute');
    expect(strip.className).toContain('h-0.5');
    rerender(<LoadingStrip when={false} />);
    expect(container.innerHTML).toBe('');
  });
});

function deferred<T>() {
  let ok!: (v: T) => void, fail!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { ok = a; fail = b; });
  return { promise, ok, fail };
}

function Probe({ open, load, cache }: { open: boolean; load: () => Promise<string[]>; cache?: boolean }) {
  const list = useServerList(open, load, { cache });
  return <div data-testid="p">{JSON.stringify(list.items ?? null)}|{String(list.loading)}|{list.error ? 'error' : ''}</div>;
}
const read = () => screen.getByTestId('p').textContent;

describe('useServerList', () => {
  it('asks nothing until opened, then waits from the very render that opens it', async () => {
    let asked = 0;
    const d = deferred<string[]>();
    const load = () => { asked++; return d.promise; };
    const { rerender } = render(<Probe open={false} load={load} />);
    expect(read()).toBe('null|false|');
    expect(asked).toBe(0);
    rerender(<Probe open load={load} />);
    expect(read()).toBe('null|true|');
    await act(async () => d.ok(['a', 'b']));
    expect(read()).toBe('["a","b"]|false|');
    expect(asked).toBe(1);
  });

  it('with cache, keeps the last answer on show while asking again; without, starts from nothing', async () => {
    let d = deferred<string[]>();
    const load = () => d.promise;
    const { rerender } = render(<Probe open load={load} />);
    await act(async () => d.ok(['a']));
    rerender(<Probe open={false} load={load} />);
    d = deferred();
    rerender(<Probe open load={load} />);
    expect(read()).toBe('["a"]|true|');
    await act(async () => d.ok(['a', 'b']));
    rerender(<Probe open={false} load={load} cache={false} />);
    d = deferred();
    rerender(<Probe open load={load} cache={false} />);
    expect(read()).toBe('null|true|');
  });

  it('drops an answer to an older opening', async () => {
    const first = deferred<string[]>(), second = deferred<string[]>();
    let n = 0;
    const load = () => (n++ === 0 ? first.promise : second.promise);
    const { rerender } = render(<Probe open load={load} />);
    rerender(<Probe open={false} load={load} />);
    rerender(<Probe open load={load} />);
    await act(async () => first.ok(['old']));
    expect(read()).toBe('null|true|');
    await act(async () => second.ok(['new']));
    expect(read()).toBe('["new"]|false|');
  });

  it('says when the server failed, and stops waiting', async () => {
    const d = deferred<string[]>();
    render(<Probe open load={() => d.promise} />);
    await act(async () => d.fail(new Error('down')));
    expect(read()).toBe('null|false|error');
  });
});

describe('LoadingBlock', () => {
  it('a spinner and what is loading, centred, a status; sized by its className as the content will be, with no pulsing block', () => {
    render(<LoadingBlock label="Loading the docs…" className="h-64" />);
    const block = screen.getByRole('status');
    expect(block.textContent).toBe('Loading the docs…');
    expect(block.className).toContain('h-64');
    expect(block.className).toContain('justify-center');
    expect(block.querySelector('[data-slot=spinner]')).not.toBeNull();
    expect(block.querySelector('.animate-pulse, [data-slot=skeleton]')).toBeNull();
  });
});
