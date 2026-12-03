import React from 'react';

export const VisitorLineChart: React.FC<{
  data: { day: string; pageViews: number; uniqueVisitors: number }[];
}> = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-[#787268] border border-dashed border-[#E2DDD3] rounded-xl">
        No visitor activity recorded in this date range yet.
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const pad = 24;
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.pageViews, d.uniqueVisitors)));

  const pointsFor = (key: 'pageViews' | 'uniqueVisitors') =>
    data
      .map((d, idx) => {
        const x = data.length === 1 ? width / 2 : pad + (idx / (data.length - 1)) * (width - pad * 2);
        const y = height - pad - (d[key] / maxVal) * (height - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 overflow-visible" role="img" aria-label="Visitor trends line chart">
        {[0, 0.5, 1].map((t) => {
          const y = height - pad - t * (height - pad * 2);
          return (
            <line
              key={t}
              x1={pad}
              x2={width - pad}
              y1={y}
              y2={y}
              stroke="#E2DDD3"
              strokeDasharray="3 3"
            />
          );
        })}
        {data.length > 1 && (
          <>
            <polyline
              fill="none"
              stroke="#1F4E46"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pointsFor('pageViews')}
            />
            <polyline
              fill="none"
              stroke="#B45309"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 4"
              points={pointsFor('uniqueVisitors')}
            />
          </>
        )}
        {data.map((d, idx) => {
          const x = data.length === 1 ? width / 2 : pad + (idx / (data.length - 1)) * (width - pad * 2);
          const y = height - pad - (d.pageViews / maxVal) * (height - pad * 2);
          return <circle key={d.day} cx={x} cy={y} r="3.5" fill="#1F4E46" />;
        })}
      </svg>
      <div className="flex items-center justify-between text-xs text-[#787268] mt-2 font-mono tabular-nums">
        <span>{data[0]?.day}</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#1F4E46]">Page Views</span>
          <span className="inline-flex items-center gap-1.5 text-[#B45309]">Unique Visitors</span>
        </div>
        <span>{data[data.length - 1]?.day}</span>
      </div>
    </div>
  );
};

export const PopularBooksBarChart: React.FC<{
  books: { id: number; title: string; views: number; saves: number }[];
}> = ({ books }) => {
  if (!books || books.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-[#787268] border border-dashed border-[#E2DDD3] rounded-xl">
        No book exploration data available yet.
      </div>
    );
  }

  const maxViews = Math.max(1, ...books.map((b) => b.views));

  return (
    <div className="space-y-3">
      {books.slice(0, 6).map((b) => {
        const pct = Math.round((b.views / maxViews) * 100);
        return (
          <div key={b.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#1A1917] truncate pr-3">{b.title}</span>
              <span className="font-mono tabular-nums text-[#4A463F] shrink-0">
                {b.views} views · {b.saves} saves
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EFECE5] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1F4E46] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ProviderDoughnutChart: React.FC<{
  providers: { provider: string; count: number }[];
}> = ({ providers }) => {
  const total = providers.reduce((sum, p) => sum + Number(p.count || 0), 0);
  if (total === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-[#787268] border border-dashed border-[#E2DDD3] rounded-xl">
        No registered users recorded yet.
      </div>
    );
  }

  const colors: Record<string, string> = {
    email: '#1F4E46',
    google: '#B45309',
    apple: '#1A1917',
  };

  let cumulative = 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" className="w-28 h-28 shrink-0 -rotate-90" role="img" aria-label="Authentication providers doughnut chart">
        {providers.map((p) => {
          const frac = p.count / total;
          const dash = frac * circumference;
          const offset = -cumulative * circumference;
          cumulative += frac;
          return (
            <circle
              key={p.provider}
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke={colors[p.provider] || '#787268'}
              strokeWidth="14"
              strokeDasharray={`${dash} ${circumference}`}
              strokeDashoffset={offset}
            />
          );
        })}
      </svg>
      <div className="space-y-2 flex-1">
        {providers.map((p) => {
          const pct = Math.round((p.count / total) * 100);
          return (
            <div key={p.provider} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: colors[p.provider] || '#787268' }}
                />
                <span className="capitalize font-medium text-[#1A1917]">{p.provider}</span>
              </div>
              <span className="font-mono tabular-nums text-[#4A463F]">
                {p.count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
