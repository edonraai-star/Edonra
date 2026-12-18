import React, { useState, useEffect } from 'react';
import { Target, Calendar, Sparkles } from 'lucide-react';
import { LunaZLogo } from './AidoLogo';
import { getSavedGoals, GOALS_CHANGE_EVENT } from '../utils/goalsService';
import {
  getActiveStudyPlan,
  getTodayPlannerStats,
  STUDY_PLAN_CHANGE_EVENT,
} from '../utils/studyPlannerService';

interface WelcomeStateProps {
  onSelectPrompt?: (prompt: string) => void;
  onOpenMyGoals: () => void;
  onOpenStudyPlanner: () => void;
  onOpenTools?: () => void;
  userId?: string | null;
}

export const WelcomeState: React.FC<WelcomeStateProps> = React.memo(
  ({ onOpenMyGoals, onOpenStudyPlanner, onOpenTools, userId }) => {
    const [activeGoalsCount, setActiveGoalsCount] = useState<number>(0);
    const [todayTasksCount, setTodayTasksCount] = useState<number>(0);

    useEffect(() => {
      const refreshStats = () => {
        const goals = getSavedGoals(userId);
        setActiveGoalsCount(goals.filter((g) => !g.isCompleted).length);
        const plan = getActiveStudyPlan(userId);
        const stats = getTodayPlannerStats(plan);
        setTodayTasksCount(stats.totalCount);
      };

      refreshStats();
      window.addEventListener(GOALS_CHANGE_EVENT, refreshStats);
      window.addEventListener(STUDY_PLAN_CHANGE_EVENT, refreshStats);
      return () => {
        window.removeEventListener(GOALS_CHANGE_EVENT, refreshStats);
        window.removeEventListener(STUDY_PLAN_CHANGE_EVENT, refreshStats);
      };
    }, [userId]);

    return (
      <div
        id="lunaz-home-welcome"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-10 text-center select-none animate-fadeIn"
      >
        <div className="flex flex-col items-center gap-3">
          <LunaZLogo size="lg" variant="indigo" withGlow={false} />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            LUNA Z
          </h1>
        </div>

        {/* Clean Action Shortcuts Only (Zero Clutter) */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 w-full max-w-md">
          <button
            type="button"
            id="card-my-goals"
            onClick={onOpenMyGoals}
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-400 dark:hover:border-sky-600 transition cursor-pointer"
          >
            <Target className="h-3.5 w-3.5 text-sky-500 shrink-0" />
            <span>My Goals</span>
            {activeGoalsCount > 0 && (
              <span className="text-[11px] font-bold text-sky-500 tabular-nums">
                ({activeGoalsCount})
              </span>
            )}
          </button>

          <button
            type="button"
            id="card-study-planner"
            onClick={onOpenStudyPlanner}
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-400 dark:hover:border-sky-600 transition cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-sky-500 shrink-0" />
            <span>Study Planner</span>
            {todayTasksCount > 0 && (
              <span className="text-[11px] font-bold text-emerald-500 tabular-nums">
                ({todayTasksCount})
              </span>
            )}
          </button>

          {onOpenTools && (
            <button
              type="button"
              onClick={onOpenTools}
              className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-400 dark:hover:border-sky-600 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              <span>AI Tools</span>
            </button>
          )}
        </div>
      </div>
    );
  }
);
