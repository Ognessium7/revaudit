import React, { useState } from 'react';
import { BarChart2, ScatterChart } from 'lucide-react';

export function CohortLatencyChart({ baselineMedians = {} }) {
  const [hoveredCohort, setHoveredCohort] = useState(null);

  const cohortKeys = ['Small', 'Medium', 'Large', 'Unknown'];
  const cohortsData = cohortKeys.map((key) => {
    const d = baselineMedians?.[key];
    const median = d?.median_hours ?? null;
    const ciLower = d?.confidence_interval_95 ? d.confidence_interval_95[0] : null;
    const ciUpper = d?.confidence_interval_95 ? d.confidence_interval_95[1] : null;
    const sample = d ? d.sample_size : 0;
    const estimated = d?.median_hours != null;
    return { key, median, ciLower, ciUpper, sample, estimated, hasInterval: Boolean(d?.confidence_interval_95) };
  });

  const maxVal = Math.max(
    ...cohortsData.flatMap(c => [c.median, c.ciUpper].filter(value => value != null)),
    10.0
  );

  const chartHeight = 200;
  const chartWidth = 520;
  const padding = { top: 20, right: 30, bottom: 35, left: 50 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  const yScale = (val) => innerHeight - (val / (maxVal * 1.15)) * innerHeight;
  const colWidth = innerWidth / cohortsData.length;

  return (
    <div className="p-4 rounded-lg border border-slate-800 bg-slate-900 flex flex-col justify-between space-y-3 font-sans">
      <div>
        <h4 className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
          <BarChart2 className="w-3.5 h-3.5 text-slate-400" />
          <span>First Review Latency by Code Change Scope</span>
        </h4>
        <p className="text-xs text-slate-400 mt-0.5">
          Kaplan–Meier medians with bootstrap 95% intervals where estimable
        </p>
      </div>

      <div className="w-full overflow-x-auto">
        <svg 
          viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
          className="w-full h-auto min-w-[420px] select-none font-sans"
        >
          {/* Subtle horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
            const val = (maxVal * 1.15 * frac);
            const y = yScale(val) + padding.top;
            return (
              <g key={idx}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={chartWidth - padding.right}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? 'none' : '2 2'}
                />
                <text
                  x={padding.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-slate-400 tabular-nums"
                >
                  {val.toFixed(1)}h
                </text>
              </g>
            );
          })}

          {/* Cohort Columns */}
          {cohortsData.map((c, idx) => {
            const xCenter = padding.left + idx * colWidth + colWidth / 2;
            const barWidth = 40;
            const barX = xCenter - barWidth / 2;
            const barY = c.estimated ? yScale(c.median) + padding.top : null;
            const barH = c.estimated ? Math.max(2, innerHeight - yScale(c.median)) : 0;

            const ciY1 = c.hasInterval ? yScale(c.ciUpper) + padding.top : null;
            const ciY2 = c.hasInterval ? yScale(c.ciLower) + padding.top : null;

            const isHovered = hoveredCohort === c.key;

            return (
              <g 
                key={c.key}
                onMouseEnter={() => setHoveredCohort(c.key)}
                onMouseLeave={() => setHoveredCohort(null)}
                className="cursor-pointer"
              >
                {/* Main Bar */}
                {c.sample > 0 && c.estimated ? (
                  <rect
                    x={barX}
                    y={barY}
                    width={barWidth}
                    height={barH}
                    rx="3"
                    fill={isHovered ? '#3b82f6' : '#2563eb'}
                    className="transition-colors duration-150"
                  />
                ) : (
                  <g>
                    <line
                      x1={barX}
                      y1={padding.top + innerHeight - 1}
                      x2={barX + barWidth}
                      y2={padding.top + innerHeight - 1}
                      stroke="#475569"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={xCenter}
                      y={padding.top + innerHeight - 7}
                      textAnchor="middle"
                      className="text-[9px] font-mono fill-slate-500"
                    >
                      {c.sample === 0 ? 'no data' : 'not reached'}
                    </text>
                  </g>
                )}

                {/* Bootstrap 95% interval whisker */}
                {c.sample > 0 && c.hasInterval && ciY1 != null && ciY2 != null && (
                  <g stroke="#93c5fd" strokeWidth="1.5">
                    <line x1={xCenter} y1={ciY1} x2={xCenter} y2={ciY2} />
                    <line x1={xCenter - 5} y1={ciY1} x2={xCenter + 5} y2={ciY1} />
                    <line x1={xCenter - 5} y1={ciY2} x2={xCenter + 5} y2={ciY2} />
                  </g>
                )}

                {/* Median Text */}
                {c.sample > 0 && c.estimated && (
                  <text
                    x={xCenter}
                    y={barY - 5}
                    textAnchor="middle"
                    className="text-[10px] font-mono font-medium fill-slate-200"
                  >
                    {c.median.toFixed(2)}h
                  </text>
                )}

                {/* X Axis Labels */}
                <text
                  x={xCenter}
                  y={chartHeight - 14}
                  textAnchor="middle"
                  className="text-[11px] font-sans font-medium fill-slate-300"
                >
                  {c.key}
                </text>
                <text
                  x={xCenter}
                  y={chartHeight - 3}
                  textAnchor="middle"
                  className="text-[9px] font-mono fill-slate-400"
                >
                  n = {c.sample}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400 font-sans">
        <div className="flex items-center space-x-3">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded bg-blue-600 inline-block"></span>
            <span>Median (x̃)</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-3 h-0.5 bg-blue-300 inline-block"></span>
            <span>95% bootstrap CI</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-3 h-0.5 border-t border-amber-500 border-dashed inline-block"></span>
            <span>Robust model triage</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function TurnaroundScatterChart({ anomalies = [], baselineMedians = {}, pullRequests = [], onSelectAnomaly }) {
  const [selectedPointId, setSelectedPointId] = useState(null);

  const anomalyByPr = new Map(anomalies.map((item) => [String(item.pr_number), item]));

  const reviewedPoints = pullRequests
    .filter((pr) => pr.first_review_observed === true && pr.first_review_latency_hours != null)
    .map((pr) => {
      const anomaly = anomalyByPr.get(String(pr.pr_number));
      const groupMedian = baselineMedians?.[pr.size_category]?.median_hours ?? anomaly?.group_median_hours ?? null;
      return {
        id: `pr_${pr.pr_number}`,
        raw: anomaly || pr,
        prNumber: pr.pr_number,
        title: pr.title,
        author: pr.author,
        size: pr.changed_lines != null ? Number(pr.changed_lines) : 2500,
        time: Number(pr.first_review_latency_hours),
        cohort: pr.size_category || 'Unknown',
        groupMedian,
        ratio: anomaly?.standardized_residual ?? pr.standardized_residual ?? 0,
        htmlUrl: pr.html_url,
        isAnomaly: Boolean(anomaly || pr.is_anomaly),
        synthetic: false,
      };
    });

  const cohortPoints = Object.entries(baselineMedians || {})
    .filter(([, value]) => value?.median_hours != null)
    .map(([cohort, value]) => ({
      id: `median_${cohort}`,
      raw: null,
      prNumber: `${cohort} median`,
      title: `${cohort} cohort median`,
      author: 'baseline',
      size: cohort === 'Small' ? 50 : cohort === 'Medium' ? 500 : cohort === 'Large' ? 1500 : 2500,
      time: Number(value.median_hours),
      cohort,
      groupMedian: Number(value.median_hours),
      ratio: 1.0,
      htmlUrl: null,
      isAnomaly: false,
      synthetic: true,
    }));

  const allDisplayPoints = [...cohortPoints, ...reviewedPoints];
  const selectedPoint = allDisplayPoints.find((point) => point.id === selectedPointId) || null;
  const maxTime = Math.max(...allDisplayPoints.map((point) => point.time), 10.0);
  const maxSize = 2500;

  const chartHeight = 200;
  const chartWidth = 520;
  const padding = { top: 20, right: 30, bottom: 35, left: 50 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  const xScale = (size) => (Math.min(size, maxSize) / maxSize) * innerWidth;
  const yScale = (time) => innerHeight - (Math.min(time, maxTime * 1.15) / (maxTime * 1.15)) * innerHeight;

  return (
    <div className="p-4 rounded-lg border border-slate-800 bg-slate-900 flex flex-col justify-between space-y-3 font-sans">
      <div>
        <h4 className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
          <ScatterChart className="w-3.5 h-3.5 text-slate-400" />
          <span>Review Latency vs. PR Complexity</span>
        </h4>
        <p className="text-xs text-slate-400 mt-0.5">
          Observed first reviews only. Censored PRs are counted in cohort coverage; missing medians are not plotted as zero.
        </p>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-auto min-w-[420px] select-none font-sans"
        >
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
            const val = maxTime * 1.15 * frac;
            const y = yScale(val) + padding.top;
            return (
              <g key={idx}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={chartWidth - padding.right}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? 'none' : '2 2'}
                />
                <text
                  x={padding.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-slate-400 tabular-nums"
                >
                  {val.toFixed(1)}h
                </text>
              </g>
            );
          })}

          <line
            x1={padding.left + xScale(250)}
            y1={padding.top}
            x2={padding.left + xScale(250)}
            y2={padding.top + innerHeight}
            stroke="#1e293b"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <line
            x1={padding.left + xScale(1000)}
            y1={padding.top}
            x2={padding.left + xScale(1000)}
            y2={padding.top + innerHeight}
            stroke="#1e293b"
            strokeWidth="1"
            strokeDasharray="2 2"
          />

          {reviewedPoints.length === 0 && (
            <text
              x={padding.left + innerWidth / 2}
              y={padding.top + innerHeight / 2}
              textAnchor="middle"
              className="text-[10px] font-sans fill-slate-500"
            >
              No observed first reviews in this sample
            </text>
          )}

          {allDisplayPoints.map((point) => {
            const cx = padding.left + xScale(point.size);
            const cy = padding.top + yScale(point.time);
            const isSelected = selectedPointId === point.id;

            if (point.synthetic) {
              return (
                <g key={point.id} onClick={() => setSelectedPointId(isSelected ? null : point.id)} className="cursor-pointer">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 7 : 5}
                    fill="#0f172a"
                    stroke="#60a5fa"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                </g>
              );
            }

            return (
              <g key={point.id} onClick={() => setSelectedPointId(isSelected ? null : point.id)} className="cursor-pointer">
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? (point.isAnomaly ? 8 : 6) : (point.isAnomaly ? 6 : 4.5)}
                  fill={point.isAnomaly ? '#ef4444' : '#3b82f6'}
                  fillOpacity={isSelected ? '1' : '0.85'}
                  stroke={point.isAnomaly ? '#dc2626' : '#2563eb'}
                  strokeWidth={isSelected ? '2' : '1'}
                />
                {point.isAnomaly && (
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    className="text-[9px] font-mono font-medium fill-rose-300 pointer-events-none"
                  >
                    #{point.prNumber} ({point.ratio > 0 ? '+' : ''}{point.ratio} z)
                  </text>
                )}
              </g>
            );
          })}

          <text x={padding.left + xScale(125)} y={chartHeight - 12} textAnchor="middle" className="text-[10px] font-sans fill-slate-400">
            Small
          </text>
          <text x={padding.left + xScale(625)} y={chartHeight - 12} textAnchor="middle" className="text-[10px] font-sans fill-slate-400">
            Medium
          </text>
          <text x={padding.left + xScale(1750)} y={chartHeight - 12} textAnchor="middle" className="text-[10px] font-sans fill-slate-400">
            Large / Unknown
          </text>
        </svg>
      </div>

      {selectedPoint && (
        <div className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between text-xs animate-fade-in">
          <div className="space-y-0.5 max-w-[70%] truncate">
            <div className="flex items-center space-x-2">
              <span className={`font-mono font-medium ${selectedPoint.isAnomaly ? 'text-rose-400' : 'text-blue-400'}`}>
                {selectedPoint.synthetic ? selectedPoint.title : `PR #${selectedPoint.prNumber}`}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                {selectedPoint.cohort} Cohort
              </span>
            </div>
            {!selectedPoint.synthetic && (
              <p className="text-[11px] text-slate-300 truncate">{selectedPoint.title}</p>
            )}
            <div className="text-[10px] text-slate-400 font-mono">
              {selectedPoint.synthetic ? 'Cohort median' : 'First review'}: <strong className="text-slate-200">{selectedPoint.time.toFixed(2)}h</strong>
              {!selectedPoint.synthetic && (
                <> • Cohort median: {selectedPoint.groupMedian == null ? 'not reached' : `${Number(selectedPoint.groupMedian).toFixed(2)}h`}</>
              )}
              {selectedPoint.isAnomaly && ` (${selectedPoint.ratio > 0 ? '+' : ''}${selectedPoint.ratio} z)`}
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {selectedPoint.isAnomaly && selectedPoint.raw && onSelectAnomaly && (
              <button
                onClick={() => onSelectAnomaly(selectedPoint.raw)}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] rounded font-medium border border-slate-700 transition-colors cursor-pointer"
              >
                Inspect Dossier
              </button>
            )}
            {selectedPoint.htmlUrl && (
              <a
                href={selectedPoint.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-1 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 hover:text-blue-300 text-[11px] rounded font-medium border border-blue-500/30 transition-colors"
              >
                GitHub ↗
              </a>
            )}
            <button
              onClick={() => setSelectedPointId(null)}
              className="p-1 text-slate-500 hover:text-slate-300 text-[10px] font-mono"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400 font-sans">
        <div className="flex items-center space-x-3">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block"></span>
            <span>Observed first review</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
            <span>Adjusted latency signal</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full border border-blue-400 border-dashed inline-block"></span>
            <span>Cohort median</span>
          </span>
        </div>
      </div>
    </div>
  );
}
