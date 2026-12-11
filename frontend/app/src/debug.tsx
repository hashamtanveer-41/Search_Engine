import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { demoCorpus, getPaper, words, type Paper } from './data'
import { Bars, KeyValues, Panel } from './staff-frame'
import { Notice } from './ui'
import './debug.css'

type Document = { paper: Paper; titleSize: number; tokens: string[] }
type Posting = { id: string; positions: number[] }

function inspect(documents: Document[]) {
  const allTerms = [...new Set(documents.flatMap(document => document.tokens))].sort()
  const inverted = new Map<string, Posting[]>()
  const forward = new Map<string, Map<string, number[]>>()
  for (const document of documents) {
    const id = String(document.paper.id)
    const local = new Map<string, number[]>()
    document.tokens.forEach((term, position) => {
      if (!local.has(term)) local.set(term, [])
      local.get(term)!.push(position)
    })
    forward.set(id, local)
    for (const [term, positions] of local) {
      if (!inverted.has(term)) inverted.set(term, [])
      inverted.get(term)!.push({ id, positions })
    }
  }
  return { allTerms, inverted, forward }
}

function trace(query: string, terms: string[], inverted: Map<string, Posting[]>) {
  const tokens = [...new Set(words(query))]
  const order = tokens.sort((a, b) => (inverted.get(a)?.length ?? 0) - (inverted.get(b)?.length ?? 0))
  let candidates: Set<string> | undefined
  const steps = order.map((term, index) => {
    const postings = inverted.get(term) ?? []
    const count = postings.length
    if (candidates?.size === 0) return { term, id: terms.indexOf(term), count, remaining: null, result: 'Skipped' }
    const next = new Set(postings.map(item => item.id).filter(id => !candidates || candidates.has(id)))
    candidates = next
    return { term, id: terms.indexOf(term), count, remaining: next.size, result: count === 0 ? 'Unknown term' : index === 0 ? 'Seeded from postings' : 'Intersected with postings' }
  })
  return { steps, count: candidates?.size ?? 0, unknown: steps.filter(step => step.id === -1).length }
}

const number = new Intl.NumberFormat()

export function SearchDebug({ params }: { params: URLSearchParams }) {
  const initialQuery = params.get('q') || 'graph neural networks'
  const selectedDoc = params.get('doc') ?? ''
  const [query, setQuery] = useState(initialQuery)
  const [store, setStore] = useState('barrel')
  const [limit, setLimit] = useState('10')
  const [completed, setCompleted] = useState({ query: initialQuery, store: 'barrel', limit: 10 })
  const [findBy, setFindBy] = useState('term')
  const [lookup, setLookup] = useState('graph')
  const [term, setTerm] = useState('graph')
  const [docInput, setDocInput] = useState(selectedDoc || 'demo-2401.15444')
  const [docId, setDocId] = useState(docInput)
  const [docFilter, setDocFilter] = useState('')
  const [appliedDocFilter, setAppliedDocFilter] = useState('')
  const [record, setRecord] = useState<Paper>()
  const [lookupError, setLookupError] = useState('')
  const [documentError, setDocumentError] = useState('')
  const [barrelDraft, setBarrelDraft] = useState('0')
  const [barrel, setBarrel] = useState(0)
  const [barrelStats, setBarrelStats] = useState<{ seen: number[]; hits: number }>({ seen: [], hits: 0 })
  const [scope, setScope] = useState('all')
  const [checks, setChecks] = useState<{ forward?: boolean; stores?: boolean }>({})
  const corpus = useMemo((): Document[] => [...demoCorpus(), ...(record ? [record] : [])].map(paper => ({
    paper, titleSize: words(paper.title).length, tokens: words(paper.title + ' ' + (paper.abstract ?? '')),
  })), [record])
  const { allTerms, inverted, forward } = useMemo(() => inspect(corpus), [corpus])
  const document = corpus.find(item => String(item.paper.id) === docId)
  const wordId = allTerms.indexOf(term)
  const postings = inverted.get(term) ?? []
  const shownPostings = postings.filter(item => !appliedDocFilter || item.id === appliedDocFilter)
  const positions = forward.get(docId)?.get(term) ?? []
  const run = trace(completed.query, allTerms, inverted)
  const barrelCount = Math.max(1, Math.ceil(allTerms.length / 64))
  const barrelStart = barrel * 64
  const barrelTerms = allTerms.slice(barrelStart, barrelStart + 64)
  const postingCount = barrelTerms.reduce((sum, item) => sum + (inverted.get(item)?.length ?? 0), 0)

  useEffect(() => {
    const id = /^\d+$/.test(docId) ? docId : ''
    if (!id || String(record?.id) === id) return
    const controller = new AbortController()
    getPaper(id, controller.signal).then(paper => {
      if (!controller.signal.aborted) { setRecord(paper); setDocumentError('') }
    }).catch(error => {
      if (!controller.signal.aborted) setDocumentError(String(error.message ?? error))
    })
    return () => controller.abort()
  }, [docId, record?.id])

  function runTrace(event: FormEvent) {
    event.preventDefault()
    setCompleted({ query: query.trim(), store, limit: Number(limit) })
  }
  function findTerm(event: FormEvent) {
    event.preventDefault()
    const key = lookup.trim().toLowerCase()
    const next = findBy === 'id' ? /^\d+$/.test(key) ? allTerms[Number(key)] : undefined : key
    if (!next || !inverted.has(next)) { setLookupError('No matching term in the demo lexicon.'); return }
    setTerm(next)
    setLookupError('')
  }
  function selectDocument(id: string) {
    setDocId(id.trim())
    setDocInput(id.trim())
    setDocumentError(id.trim().startsWith('demo-') && !corpus.some(item => item.paper.id === id.trim()) ? 'No demo document matches that ID.' : '')
  }
  function inspectBarrel(event: FormEvent) {
    event.preventDefault()
    const next = Number(barrelDraft)
    setBarrel(next)
    setBarrelStats(previous => previous.seen.includes(next)
      ? { seen: previous.seen, hits: previous.hits + 1 }
      : { seen: [...previous.seen, next], hits: previous.hits })
  }
  function runChecks(event: FormEvent) {
    event.preventDefault()
    const forwardMatch = [...inverted].every(([token, items]) => items.every(item =>
      JSON.stringify(item.positions) === JSON.stringify(forward.get(item.id)?.get(token))))
    const barrels = Array.from({ length: barrelCount }, (_, index) => allTerms.slice(index * 64, index * 64 + 64)).flat()
    const storesMatch = barrels.length === inverted.size && barrels.every(item => inverted.has(item))
    setChecks(previous => ({ ...previous, ...(scope === 'all' || scope === 'forward' ? { forward: forwardMatch } : {}),
      ...(scope === 'all' || scope === 'barrel' ? { stores: storesMatch } : {}) }))
  }

  const checked = (value?: boolean) => <span className={'status-label ' + (value === true ? 'success' : value === false ? 'disabled' : '')}>
    {value === true ? 'Pass' : value === false ? 'Fail' : 'Ready'}</span>
  const seconds = barrelStats.seen.length + barrelStats.hits
  return <>
    <Panel title="Query trace" subtitle="Demo Keyword trace · Token matching requires every term.">
      {params.get('mode') === 'semantic' && <p className="hint">This inspector demonstrates Keyword postings. Meaning traces are unavailable from the API.</p>}
      <form className="debug-form trace-form" onSubmit={runTrace}>
        <label>Query<input required value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Postings store<select value={store} onChange={event => setStore(event.target.value)}><option value="barrel">Barrel store</option><option value="plain">Plain store</option></select></label>
        <label>Result limit<input required type="number" min="1" max="100" value={limit} onChange={event => setLimit(event.target.value)} /></label>
        <button>Run trace</button>
      </form>
      <div className="row between debug-summary" aria-live="polite">
        <strong>{run.count} {run.count === 1 ? 'match' : 'matches'}</strong>
        <span className="hint">{run.steps.length} unique terms · {run.unknown} unknown terms · {completed.store === 'barrel' ? 'Barrel' : 'Plain'} demo store · limit {completed.limit}</span>
      </div>
      <h3>Candidate flow</h3>
      <ol className="candidate-flow">{run.steps.map((step, index) => <li key={step.term}>
        <div className="row between"><strong>{step.remaining === null ? '' : String(index + 1).padStart(2, '0') + ' · '}{step.term}</strong>
          <span className="hint">{step.remaining === null ? 'Skipped' : step.remaining + ' left'}</span></div>
        <p className="hint">Word ID {step.id < 0 ? '—' : step.id} · {step.count} {step.count === 1 ? 'document' : 'documents'}</p><p>{step.result}</p>
      </li>)}</ol>
      <table className="debug-table trace-table">
        <thead><tr><th>Lookup order</th><th>Token</th><th>Word ID</th><th>Documents</th><th>Candidates</th></tr></thead>
        <tbody>{run.steps.map((step, index) => <tr key={step.term}>
          <td>{step.remaining === null ? '—' : String(index + 1).padStart(2, '0')}</td>
          <th scope="row">{step.term}</th><td>{step.id < 0 ? '—' : step.id}</td><td>{step.count}</td>
          <td>{step.remaining ?? 'Skipped'}</td>
        </tr>)}</tbody>
      </table>
    </Panel>
    <header className="debug-section-heading"><h2>Index inspection</h2><p>Follow the selected term from its word ID to postings, barrel storage, and document tokens.</p></header>
    <div className="staff-grid">
      <Panel title="Lexicon lookup">
        <form className="debug-form" onSubmit={findTerm}>
          <label>Find by<select value={findBy} onChange={event => { setFindBy(event.target.value); setLookup('') }}><option value="term">Term</option><option value="id">Word ID</option></select></label>
          <label>Lookup<input required value={lookup} placeholder={findBy === 'id' ? '0' : 'graph'} onChange={event => setLookup(event.target.value)} /></label>
          <button>Look up</button>
        </form>
        {lookupError && <Notice error>{lookupError}</Notice>}
        <table className="debug-table"><thead><tr><th>Term</th><th>Word ID</th><th>Doc freq.</th></tr></thead>
          <tbody>{[term, ...run.steps.map(step => step.term)].filter((item, index, all) => all.indexOf(item) === index && inverted.has(item)).map(item =>
            <tr key={item} className={term === item ? 'selected-row' : undefined}><th scope="row"><button className="quiet" onClick={() => { setTerm(item); setLookupError('') }}>{item}</button></th>
              <td>{allTerms.indexOf(item)}</td><td>{inverted.get(item)?.length}</td></tr>)}</tbody>
        </table>
        <p className="hint">Choose Word ID to look up a token by its numeric ID.</p>
      </Panel>
      <Panel title="Inverted index">
        <form className="debug-form" onSubmit={event => { event.preventDefault(); setAppliedDocFilter(docFilter.trim()) }}>
          <label>Document filter<input placeholder="Any document ID" value={docFilter} onChange={event => setDocFilter(event.target.value)} /></label><button>Apply</button>
        </form>
        <p className="hint">{term} · Word ID {wordId < 0 ? '—' : wordId} · Demo barrel {wordId < 0 ? '—' : Math.floor(wordId / 64)}</p>
        <table className="debug-table"><thead><tr><th>Document</th><th>Frequency</th><th>Positions</th></tr></thead>
          <tbody>{shownPostings.map(item => <tr key={item.id} className={docId === item.id ? 'selected-row' : undefined}>
            <th scope="row"><button className="quiet" onClick={() => selectDocument(item.id)}>{item.id}</button></th><td>{item.positions.length}</td><td>{item.positions.join(', ')}</td></tr>)}</tbody>
        </table>
        {!shownPostings.length && <p className="hint">No postings match the current filter.</p>}
      </Panel>
      <Panel title="Barrels and cache" subtitle="Simulated barrel storage and cache for this browser session.">
        <form className="debug-form" onSubmit={inspectBarrel}>
          <label>Barrel<select value={barrelDraft} onChange={event => setBarrelDraft(event.target.value)}>
            {Array.from({ length: barrelCount }, (_, index) => <option value={index} key={index}>barrel_{String(index).padStart(3, '0')}.bin</option>)}
          </select></label><button>Inspect</button>
        </form>
        <KeyValues values={[
          ['Word IDs', barrelStart + '–' + Math.max(barrelStart, barrelStart + barrelTerms.length - 1)],
          ['Terms', number.format(barrelTerms.length)], ['Posting lists populated', number.format(postingCount)],
          ['Cache snapshot', barrelStats.seen.length + ' loads · ' + barrelStats.hits + ' hits'],
          ['Hit share', seconds ? (100 * barrelStats.hits / seconds).toFixed(2) + '%' : 'No reads yet'],
        ]} />
      </Panel>
      <Panel title="Forward index">
        <form className="debug-form" onSubmit={event => { event.preventDefault(); selectDocument(docInput) }}>
          <label>Document ID<input required value={docInput} onChange={event => setDocInput(event.target.value)} /></label><button>Load document</button>
        </form>
        {documentError ? <Notice error>{documentError}</Notice> : document ? <>
          <p className="hint">{document.paper.title}</p>
          <KeyValues values={[
            ['Title / total tokens', document.titleSize + ' / ' + document.tokens.length],
            ['Unique terms', forward.get(docId)?.size ?? 0],
            [term + ' in title / abstract', positions.filter(position => position < document.titleSize).length + ' / ' + positions.filter(position => position >= document.titleSize).length],
            [term + ' token positions', positions.join(', ') || 'None'],
          ]} />
        </> : <p className="hint">Select a document from the postings table or enter a record ID.</p>}
      </Panel>
    </div>
    <header className="debug-section-heading"><h2>Index visualizations</h2></header>
    <div className="staff-grid">
      <Panel title="Posting frequency" subtitle={'Selected token: ' + term + ' · Occurrences per document'}>
        {postings.length ? <Bars rows={postings.map(item => [item.id, item.positions.length])} max={Math.max(...postings.map(item => item.positions.length))} highlight={docId} />
          : <p className="hint">No postings for this term.</p>}
      </Panel>
      <Panel title="Token position map" subtitle={document ? document.paper.title : 'Select a document to see where the term occurs.'}>
        {document && <>
          <div className="position-track" aria-hidden="true">
            {positions.map(position => <i key={position} style={{ left: 100 * position / Math.max(1, document.tokens.length) + '%' }} />)}
          </div>
          <div className="row between hint"><span>0</span><span>{document.tokens.length} tokens</span></div>
          <p className="hint">Title: {document.titleSize} tokens. {positions.length ? 'Matches at offsets ' + positions.join(', ') + '.' : 'No matches for this term.'}</p>
        </>}
      </Panel>
    </div>
    <Panel title="Integrity checks" subtitle="Run checks against the in-browser demo index.">
      <form className="debug-form" onSubmit={runChecks}><label>Check scope<select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="all">All checks</option><option value="forward">Forward and inverted</option><option value="barrel">Barrel and plain</option>
      </select></label><button>Run checks</button></form>
      <ul className="integrity-list" aria-live="polite"><li>Forward and inverted indexes{checked(checks.forward)}</li><li>Barrel and plain stores{checked(checks.stores)}</li></ul>
    </Panel>
  </>
}
