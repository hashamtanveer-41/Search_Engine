import { Link } from './Link'
import { Bars, Integrity, Panel } from './staff-frame'
import './overview.css'

const latency: [string, number, number][] = [
  ['graph', 11.0, 10.1], ['algorithm', 19.4, 17.9], ['graph learning', 19.3, 28.6],
  ['graph neural networks', 15.8, 25.0], ['data analysis', 37.7, 35.3],
]

function LatencyChart() {
  const x = (value: number) => 126 + value * 9.1
  const ticks = [0, 10, 20, 30, 40]
  return <svg className="desktop-chart" viewBox="0 0 520 274" role="img" aria-labelledby="latency-title latency-values">
    <title id="latency-title">Median keyword latency by store, in microseconds</title>
    <desc id="latency-values">{latency.map(([term, barrel, plain]) => term + ': Barrel ' + barrel + ', Plain ' + plain).join('. ')}</desc>
    {ticks.map(tick => <g key={tick}>
      <line x1={x(tick)} x2={x(tick)} y1={24} y2={236} className="chart-gridline" />
      <text x={x(tick)} y={253} textAnchor="middle">{tick}</text>
    </g>)}
    <line x1={x(0)} x2={x(40)} y1={236} y2={236} className="chart-axis" />
    {latency.map(([term, barrel, plain], index) => {
      const y = 47 + index * 42
      return <g key={term}>
        <text x={114} y={y + 3} textAnchor="end">{term}</text>
        <line x1={x(barrel)} x2={x(plain)} y1={y - 4} y2={y + 4} className="chart-axis" />
        <circle cx={x(barrel)} cy={y - 4} r={4} className="chart-mint" />
        <circle cx={x(plain)} cy={y + 4} r={4} className="chart-blue" />
        <text x={x(barrel) + 8} y={y - 9} className="chart-value">{barrel.toFixed(1)}</text>
        <text x={x(plain) + 8} y={y + 15} className="chart-value">{plain.toFixed(1)}</text>
      </g>
    })}
    <text x={308} y={270} textAnchor="middle">Latency (µs)</text>
  </svg>
}

const candidates: [string, number][] = [['dimensional', 16], ['data', 3], ['high', 1]]

function CandidatesChart() {
  return <svg className="desktop-chart" viewBox="0 0 380 240" role="img" aria-labelledby="candidates-title candidates-values">
    <title id="candidates-title">Candidates by query stage</title>
    <desc id="candidates-values">{candidates.map(([term, value]) => term + ': ' + value).join('. ')}</desc>
    {[0, 5, 10, 15, 20].map(tick => <g key={tick}>
      <text x={21} y={206 - tick * 9}>{tick}</text>
      <line x1={36} x2={369} y1={202 - tick * 9} y2={202 - tick * 9} className="chart-gridline" />
    </g>)}
    {candidates.map(([term, value], index) => {
      const x = 98 + index * 104
      return <g key={term}>
        <rect x={x - 25} y={202 - value * 9} width={50} height={value * 9} rx={3} className={term === 'high' ? 'chart-mint' : 'chart-blue'} />
        <text x={x} y={195 - value * 9} textAnchor="middle" className="chart-value">{value}</text>
        <text x={x} y={224} textAnchor="middle">{term}</text>
      </g>
    })}
  </svg>
}

export function Overview() {
  return <>
    <section className="overview-summary" aria-label="Bundled mini index demo summary">
      {[['Documents', '100', 'Indexed papers'], ['Terms', '3,874', 'Unique entries in the lexicon'], ['Barrels', '1', '130,974 bytes of postings']].map(([label, value, detail]) =>
        <div key={label}><p>{label}</p><strong>{value}</strong><p className="desktop-detail">{detail}</p><p className="mobile-detail">{label === 'Terms' ? 'Unique terms' : label === 'Barrels' ? '130,974 B' : detail}</p></div>)}
    </section>
    <div className="staff-grid overview-charts">
      <Panel title="Keyword latency by store" subtitle="Median of 200 warm runs per query · bundled index sample · µs">
        <div className="desktop-chart chart-legend"><span>Barrel store</span><span>Plain store</span></div>
        <LatencyChart />
        <ul className="latency-list mobile-chart">{latency.map(([term, barrel, plain]) => <li key={term}><strong>{term}</strong>
          {([['Barrel', barrel, 'mint'], ['Plain', plain, 'blue']] as const).map(([label, value, color]) =>
            <div key={label}><span>{label}</span><span className="bar-track" aria-hidden="true"><span className={color} style={{ width: 2.5 * value + '%' }} /></span><strong>{value.toFixed(1)}</strong></div>)}
        </li>)}</ul>
      </Panel>
      <Panel title="Candidates by query stage" subtitle="Sample query · high dimensional data">
        <CandidatesChart />
        <div className="mobile-chart"><Bars rows={candidates} max={16} highlight="high" /></div>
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
