import { useState, useEffect } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import StudyPlanner from '../student/StudyPlanner';

interface SISData {
  sis: number;
  components: { currentPerformance: number; improvement: number; topicMastery: number; consistency: number; recovery: number };
  insufficientData: boolean;
  attemptCount: number;
  trend: number;
  latestScore: number;
}

interface StudentSpaceProps {
  isDemo?: boolean;
  onNavigateTab?: (tab: string) => void;
}

const C = { maroon: '#9B2242', good: '#2A6B4A', danger: '#C13535', warn: '#C07820' };

function SISRing({ sis, insufficient }: { sis: number; insufficient: boolean }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dash = insufficient ? 0 : (sis / 100) * circ;
  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: 96, height: 96 }}>
      <svg width="96" height="96" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="48" cy="48" r={r} fill="none" className="stroke-cream-edge dark:stroke-neutral-800" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          className="stroke-maroon dark:stroke-red-400"
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </svg>
      <div className="absolute text-center">
        {insufficient ? (
          <span className="text-[11px] text-gray-body dark:text-neutral-400 font-medium">No data</span>
        ) : (
          <>
            <div className="text-2xl font-bold text-ink dark:text-neutral-100 leading-none">{sis}</div>
            <div className="text-[10px] text-gray-body dark:text-neutral-400 font-semibold">/100</div>
          </>
        )}
      </div>
    </div>
  );
}

export default function StudentSpace({ isDemo, onNavigateTab }: StudentSpaceProps) {
  const [sis, setSIS] = useState<SISData | null>(null);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('cira_user') || '{}');

  const fetchOverviewData = () => {
    apiClient
      .fetch('/api/v1/student/improvement/sis')
      .then((r) => r.json())
      .then((sisRes) => {
        if (sisRes?.success) setSIS(sisRes.data);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isDemo) {
      setSIS({
        sis: 82,
        components: { currentPerformance: 85, improvement: 78, topicMastery: 80, consistency: 88, recovery: 75 },
        insufficientData: false,
        attemptCount: 12,
        trend: 5,
        latestScore: 88,
      });
      setLoading(false);
      return;
    }

    fetchOverviewData();
    const handleUpdate = () => fetchOverviewData();
    window.addEventListener('cira_user_updated', handleUpdate);
    return () => {
      window.removeEventListener('cira_user_updated', handleUpdate);
    };
  }, [isDemo]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="w-6 h-6 animate-spin text-gray-body dark:text-neutral-400" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      {/* ── BENTO GRID: Greet + Daily Plan (Left) & Calendar + Habits (Right) ── */}
      <StudyPlanner
        greetInfo={{
          greeting,
          firstName: user.name?.split(' ')[0] ?? 'Student',
          subtitle: 'Here is your overview for today.',
        }}
      />

      {/* ── CURRENT PERFORMANCE OVERVIEW (Compact strip below Bento Grid) ── */}
      <section
        aria-label="Current Performance Overview"
        className="bg-white dark:bg-[#18181B] rounded-2xl border border-border-soft dark:border-neutral-800 shadow-xs p-5 sm:p-6 transition-colors duration-200"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-serif font-bold text-ink dark:text-neutral-100 leading-tight">
                  Current Performance
                </h2>
                <p className="text-xs text-gray-body dark:text-neutral-400 mt-0.5">
                  Snapshot from your recent assessments
                </p>
              </div>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('analytics')}
                  className="text-xs font-bold text-maroon dark:text-rose-400 hover:text-maroon-deep dark:hover:text-rose-300 flex items-center gap-1 py-1 px-2.5 rounded-lg hover:bg-cream-edge/40 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                >
                  <span>Full Analytics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
              <div className="border-l-2 pl-4 py-0.5 border-maroon dark:border-rose-400">
                <p className="text-[10px] uppercase tracking-widest font-bold mb-1 text-gray-body dark:text-neutral-400">
                  Performance
                </p>
                <p className="text-2xl font-bold text-ink dark:text-neutral-100 leading-none">
                  {sis?.latestScore ?? 0}
                  <span className="text-sm font-normal text-gray-body dark:text-neutral-400 ml-0.5">%</span>
                </p>
              </div>
              <div className="border-l-2 pl-4 py-0.5 border-border-soft dark:border-neutral-700">
                <p className="text-[10px] uppercase tracking-widest font-bold mb-1 text-gray-body dark:text-neutral-400">
                  Assessments
                </p>
                <p className="text-2xl font-bold text-ink dark:text-neutral-100 leading-none">
                  {sis?.attemptCount ?? 0}
                </p>
              </div>
              <div className="border-l-2 pl-4 py-0.5 border-border-soft dark:border-neutral-700">
                <p className="text-[10px] uppercase tracking-widest font-bold mb-1 text-gray-body dark:text-neutral-400">
                  Improvement
                </p>
                <p
                  className="text-2xl font-bold leading-none"
                  style={{ color: (sis?.trend ?? 0) >= 0 ? C.good : C.danger }}
                >
                  {(sis?.trend ?? 0) >= 0 ? '+' : ''}
                  {sis?.trend ?? 0}%
                </p>
              </div>
            </div>

            {(!sis || sis.insufficientData) && (
              <p className="text-xs text-gray-body dark:text-neutral-400 mt-3">
                Complete {sis ? `${Math.max(1, 3 - sis.attemptCount)} more` : 'at least 3'} assessments to unlock your full improvement score.
              </p>
            )}
          </div>

          <div className="flex items-center gap-4 md:flex-col md:gap-2 shrink-0 bg-cream/40 dark:bg-neutral-900/50 px-5 py-4 rounded-xl border border-cream-edge dark:border-neutral-800">
            <SISRing sis={sis?.sis ?? 0} insufficient={!sis || sis.insufficientData} />
            <div className="md:text-center">
              <p className="text-[10px] uppercase tracking-widest font-bold text-gray-body dark:text-neutral-400">
                Improvement Score
              </p>
              {sis && !sis.insufficientData && sis.trend !== 0 && (
                <span
                  className="text-xs font-semibold mt-0.5 block"
                  style={{ color: sis.trend > 0 ? C.good : C.danger }}
                >
                  {sis.trend > 0 ? `▲ +${sis.trend}` : `▼ ${sis.trend}`} pts vs last
                </span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
