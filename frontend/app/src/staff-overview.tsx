import { Link } from './Link'
import { Bars, Integrity, Panel } from './staff-frame'
import './overview.css'

const latency: [string, number, number][] = [
  ['graph', 11.0, 10.1], ['algorithm', 19.4, 17.9], ['graph learning', 19.3, 28.6],
  ['graph neural networks', 15.8, 25.0], ['data analysis', 37.7, 35.3],
]

export function Overview() {
  return <>
    <section className="overview-summary" aria-label="Bundled mini index demo summary">
      {[['Documents', '100', 'Indexed papers'], ['Terms', '3,874', 'Unique entries in the lexicon'], ['Barrels', '1', '130,974 bytes of postings']].map(([label, value, detail]) =>
        <div key={label}><p>{label}</p><strong>{value}</strong><p>{detail}</p></div>)}
    </section>
    <div className="staff-grid overview-charts">
      <Panel title="Keyword latency by store" subtitle="Median of 200 warm runs per query · bundled index sample · µs">
        <ul className="latency-list">{latency.map(([term, barrel, plain]) => <li key={term}><strong>{term}</strong>
          {([['Barrel', barrel, 'mint'], ['Plain', plain, 'blue']] as const).map(([label, value, color]) =>
            <div key={label}><span>{label}</span><span className="bar-track" aria-hidden="true"><span className={color} style={{ width: 2.5 * value + '%' }} /></span><strong>{value.toFixed(1)}</strong></div>)}
        </li>)}</ul>
      </Panel>
      <Panel title="Candidates by query stage" subtitle="Sample query · high dimensional data">
        <Bars rows={[[ 'dimensional', 16], ['data', 3], ['high', 1]]} max={16} highlight="high" />
        <div className="row between section-action"><span className="hint">1 document matched all terms</span><Link className="button" href="/staff/debug?q=high+dimensional+data">Open query trace</Link></div>
      </Panel>
      <Panel title="Papers by category" subtitle="Top five primary arXiv categories">
        <Bars rows={[[ 'cs.CV', 5], ['cs.DC', 5], ['cond-mat.mtrl-sci', 5], ['astro-ph.GA', 4], ['cond-mat.mes-hall', 4]]} max={5} palette="gray" />
      </Panel>
      <Panel title="Index storage" subtitle="Main files · Size in KiB">
        <Bars rows={[[ 'Metadata', 138.5], ['Forward index', 133.9], ['Inverted index', 127.9], ['Lexicon', 65], ['Inverted offsets', 45.4]]} max={150} palette="gray" />
      </Panel>
    </div>
    <Panel title="Index integrity" subtitle="Bundled mini index sample">
      <Integrity />
      <div className="row"><Link className="button" href="/staff/debug">Open Search Debug</Link></div>
    </Panel>
  </>
}
