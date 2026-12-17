import React, { useState, useEffect } from "react";
import { Target, Calendar } from "lucide-react";
import { AidoLogo } from "./AidoLogo";
import { getSavedGoals, GOALS_CHANGE_EVENT } from "../utils/goalsService";
import { getActiveStudyPlan, getTodayPlannerStats, STUDY_PLAN_CHANGE_EVENT } from "../utils/studyPlannerService";

interface WelcomeStateProps {
  onSelectPrompt?: (prompt: string) => void;
  onOpenMyGoals: () => void;
  onOpenStudyPlanner: () => void;
  userId?: string | null;
}

export const WelcomeState: React.FC<WelcomeStateProps> = React.memo(
  ({ onOpenMyGoals, onOpenStudyPlanner, userId }) => {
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
        id="edonra-home-welcome"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-12 text-center select-none animate-fadeIn"
      >
        {/* EDONRA Logo + Brand Wordmark */}
        <div className="flex flex-col items-center gap-3">
          <AidoLogo size="lg" variant="indigo" withGlow={false} />
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-sans">
            EDONRA
          </h1>
        </div>

        {/* Welcome Line */}
        <p className="mt-2 text-sm sm:text-base text-slate-500 font-normal">
          How can I help you today?
        </p>

        {/* Two Quick-Access Cards: My Goals & Study Planner */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 w-full max-w-md">
          <button
            type="button"
            id="card-my-goals"
            onClick={onOpenMyGoals}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs hover:border-indigo-300 hover:bg-slate-50/80 hover:text-indigo-600 active:scale-95 transition-all cursor-pointer touch-manipulation"
          >
            <Target className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>My Goals</span>
            {activeGoalsCount > 0 && (
              <span className="ml-0.5 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 tabular-nums">
                {activeGoalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            id="card-study-planner"
            onClick={onOpenStudyPlanner}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs hover:border-indigo-300 hover:bg-slate-50/80 hover:text-indigo-600 active:scale-95 transition-all cursor-pointer touch-manipulation"
          >
            <Calendar className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Study Planner</span>
            {todayTasksCount > 0 && (
              <span className="ml-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
                {todayTasksCount} today
              </span>
            )}
          </button>
        </div>
      </div>
    );
  }
);
