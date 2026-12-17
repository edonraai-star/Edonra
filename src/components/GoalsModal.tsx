import React, { useState, useEffect } from "react";
import {
  Target,
  X,
  Plus,
  CheckCircle2,
  Circle,
  Calendar,
  Edit2,
  Trash2,
  Check,
  TrendingUp,
} from "lucide-react";
import { StudentGoal } from "../types";
import {
  getSavedGoals,
  addGoal,
  updateGoal,
  deleteGoal,
  toggleGoalCompletion,
  GOALS_CHANGE_EVENT,
} from "../utils/goalsService";

interface GoalsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  onOpenChatWithPrompt?: (prompt: string) => void;
}

export const GoalsModal: React.FC<GoalsModalProps> = React.memo(
  ({ isOpen, onClose, userId, onOpenChatWithPrompt }) => {
    const [goals, setGoals] = useState<StudentGoal[]>(() => getSavedGoals(userId));
    const [isAdding, setIsAdding] = useState(false);
    const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

    // Form inputs
    const [titleInput, setTitleInput] = useState("");
    const [descriptionInput, setDescriptionInput] = useState("");
    const [targetDateInput, setTargetDateInput] = useState("");
    const [progressInput, setProgressInput] = useState(0);

    useEffect(() => {
      if (isOpen) {
        setGoals(getSavedGoals(userId));
        setIsAdding(false);
        setEditingGoalId(null);
      }
    }, [isOpen, userId]);

    useEffect(() => {
      const handleGoalsChange = () => {
        setGoals(getSavedGoals(userId));
      };
      window.addEventListener(GOALS_CHANGE_EVENT, handleGoalsChange);
      return () => window.removeEventListener(GOALS_CHANGE_EVENT, handleGoalsChange);
    }, [userId]);

    if (!isOpen) return null;

    const startAddGoal = () => {
      setTitleInput("");
      setDescriptionInput("");
      setTargetDateInput(
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
      );
      setProgressInput(0);
      setEditingGoalId(null);
      setIsAdding(true);
    };

    const startEditGoal = (goal: StudentGoal) => {
      setTitleInput(goal.title);
      setDescriptionInput(goal.description || "");
      setTargetDateInput(goal.targetDate || "");
      setProgressInput(goal.progress);
      setIsAdding(false);
      setEditingGoalId(goal.id);
    };

    const handleSaveNew = (e: React.FormEvent) => {
      e.preventDefault();
      if (!titleInput.trim()) return;

      addGoal(
        {
          title: titleInput,
          description: descriptionInput,
          targetDate: targetDateInput,
          progress: progressInput,
        },
        userId
      );

      setIsAdding(false);
      setTitleInput("");
      setDescriptionInput("");
    };

    const handleSaveEdit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingGoalId || !titleInput.trim()) return;

      updateGoal(
        editingGoalId,
        {
          title: titleInput,
          description: descriptionInput,
          targetDate: targetDateInput,
          progress: progressInput,
        },
        userId
      );

      setEditingGoalId(null);
    };

    const handleToggleComplete = (goalId: string) => {
      toggleGoalCompletion(goalId, userId);
    };

    const handleDelete = (goalId: string) => {
      deleteGoal(goalId, userId);
      if (editingGoalId === goalId) {
        setEditingGoalId(null);
      }
    };

    const completedCount = goals.filter((g) => g.isCompleted).length;
    const totalGoals = goals.length;
    const overallPercent =
      totalGoals > 0
        ? Math.round(
            goals.reduce((acc, g) => acc + (g.isCompleted ? 100 : g.progress), 0) / totalGoals
          )
        : 0;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-3 sm:p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Dialog Content */}
        <div
          id="edonra-goals-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goals-modal-title"
          className="relative z-10 flex h-full max-h-[88vh] w-full max-w-lg flex-col rounded-3xl border border-slate-200/80 bg-white shadow-2xl overflow-hidden animate-fadeIn"
        >
          {/* Top Header */}
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-amber-50/70 via-white to-orange-50/70 px-5 py-4 select-none shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-xs">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h2 id="goals-modal-title" className="text-base font-bold text-slate-900">
                  My Goals
                </h2>
                <p className="text-xs text-slate-500">
                  Set, track and achieve your academic milestones
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-close-goals"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition active:scale-95 touch-manipulation cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Overview Stats Bar */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-3 select-none shrink-0">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-amber-600" />
              <span className="text-xs font-semibold text-slate-700">
                {completedCount} of {totalGoals} Goals Done
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-24 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
              <span className="text-xs font-bold text-amber-700">{overallPercent}%</span>
            </div>
          </div>

          {/* Main Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 overscroll-contain">
            {/* Add Goal Button (when form is closed) */}
            {!isAdding && !editingGoalId && (
              <button
                type="button"
                id="btn-add-new-goal"
                onClick={startAddGoal}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 py-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100/60 active:scale-[0.99] touch-manipulation cursor-pointer shadow-2xs"
              >
                <Plus className="h-4 w-4" />
                <span>Add New Goal</span>
              </button>
            )}

            {/* Add / Edit Form Card */}
            {(isAdding || editingGoalId) && (
              <form
                onSubmit={isAdding ? handleSaveNew : handleSaveEdit}
                className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm space-y-3 animate-fadeIn"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900">
                    {isAdding ? "Create Goal" : "Edit Goal"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdding(false);
                      setEditingGoalId(null);
                    }}
                    className="text-slate-400 hover:text-slate-600 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Goal Title */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Goal Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="e.g. Score 95%+ in Class 12 CBSE Physics"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none shadow-2xs"
                  />
                </div>

                {/* Short Description */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Short Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={descriptionInput}
                    onChange={(e) => setDescriptionInput(e.target.value)}
                    placeholder="e.g. Complete NCERT exercises and 5 previous year question papers"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none shadow-2xs"
                  />
                </div>

                {/* Target Date & Progress Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={targetDateInput}
                      onChange={(e) => setTargetDateInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:outline-none shadow-2xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Progress
                      </label>
                      <span className="text-[11px] font-bold text-amber-700">
                        {progressInput}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={progressInput}
                      onChange={(e) => setProgressInput(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer mt-1"
                    />
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdding(false);
                      setEditingGoalId(null);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-amber-600 transition"
                  >
                    {isAdding ? "Save Goal" : "Update Goal"}
                  </button>
                </div>
              </form>
            )}

            {/* Goals List */}
            {goals.length === 0 && !isAdding ? (
              <div className="flex flex-col items-center justify-center py-10 text-center select-none text-slate-400">
                <Target className="h-10 w-10 text-slate-300 stroke-1 mb-2" />
                <p className="text-xs font-semibold text-slate-700">No goals added yet</p>
                <p className="mt-1 text-[11px] text-slate-500 max-w-xs">
                  Set your target score, exam milestones, and daily study objectives to stay focused.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {goals.map((goal) => {
                  const isEditingThis = editingGoalId === goal.id;
                  if (isEditingThis) return null;

                  return (
                    <div
                      key={goal.id}
                      className={`group relative rounded-2xl border p-3.5 transition shadow-2xs ${
                        goal.isCompleted
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-slate-200 bg-white hover:border-amber-300 hover:shadow-xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        {/* Complete Checkbox */}
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(goal.id)}
                          className="mt-0.5 text-slate-400 hover:text-emerald-600 transition shrink-0 cursor-pointer"
                          title={goal.isCompleted ? "Mark as in-progress" : "Mark as completed"}
                        >
                          {goal.isCompleted ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 fill-emerald-100" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300 hover:text-amber-500" />
                          )}
                        </button>

                        {/* Title & Details */}
                        <div className="min-w-0 flex-1">
                          <h4
                            className={`text-xs font-bold text-slate-900 leading-snug ${
                              goal.isCompleted ? "line-through text-slate-500" : ""
                            }`}
                          >
                            {goal.title}
                          </h4>

                          {goal.description && (
                            <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                              {goal.description}
                            </p>
                          )}

                          {/* Progress Bar & Target Date */}
                          <div className="mt-2.5 space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span className="font-semibold text-slate-700">
                                Progress: {goal.isCompleted ? 100 : goal.progress}%
                              </span>
                              {goal.targetDate && (
                                <span className="flex items-center gap-1 text-slate-400">
                                  <Calendar className="h-3 w-3" />
                                  Target: {goal.targetDate}
                                </span>
                              )}
                            </div>

                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  goal.isCompleted ? "bg-emerald-500" : "bg-amber-500"
                                }`}
                                style={{
                                  width: `${goal.isCompleted ? 100 : goal.progress}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Edit & Delete Controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditGoal(goal)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                            title="Edit goal"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(goal.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                            title="Delete goal"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Chat with EDONRA for this Goal button */}
                      {onOpenChatWithPrompt && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100/80 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenChatWithPrompt(
                                `Help me achieve my academic goal: "${goal.title}". Break down the best strategy and practice plan for me.`
                              );
                            }}
                            className="text-[10px] font-semibold text-amber-700 hover:text-amber-900 transition flex items-center gap-1"
                          >
                            <span>Ask EDONRA how to achieve this</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
