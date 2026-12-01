import React, { useState, useEffect, useRef } from 'react';
import {
  Trash2,
  CheckCircle2,
  Circle,
  GripVertical,
  TrendingUp,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  X,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Target,
  Plus,
  ListChecks,
} from 'lucide-react';
import { toast } from 'sonner';
import { DeleteConfirmationDialog } from '@/components/ui/DeleteConfirmationDialog';
import { apiClient } from '../../lib/apiClient';

interface Task {
  id: string;
  title: string;
  description?: string;
  estimatedTime?: number;
  completed: boolean;
  date: string;
}

interface Habit {
  id: string;
  title: string;
  completedDates: string[];
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
}

export interface StudyPlannerGreetInfo {
  greeting: string;
  firstName: string;
  subtitle?: string;
}

interface StudyPlannerProps {
  greetInfo?: StudyPlannerGreetInfo;
}

const getLocalDateString = (d: Date | string): string => {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function StudyPlanner({ greetInfo }: StudyPlannerProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState('');
  const taskInputRef = useRef<HTMLInputElement>(null);
  const [newDesc, setNewDesc] = useState('');
  const [showDescInput, setShowDescInput] = useState(false);
  const [newEstimatedTime, setNewEstimatedTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);

  // Habits
  const [habits, setHabits] = useState<Habit[]>([]);
  const [newHabit, setNewHabit] = useState('');

  // Calendar
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [showEventForm, setShowEventForm] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');

  // Pomodoro
  const [pomodoroTask, setPomodoroTask] = useState<Task | null>(() => {
    const saved = localStorage.getItem('pomodoroTask');
    return saved ? JSON.parse(saved) : null;
  });
  const [timerMode, setTimerMode] = useState<'work' | 'break'>(() => {
    return (localStorage.getItem('pomodoroMode') as 'work' | 'break') || 'work';
  });
  const [timerActive, setTimerActive] = useState(() => {
    return localStorage.getItem('pomodoroActive') === 'true';
  });
  const [timeLeft, setTimeLeft] = useState(() => {
    const savedTime = localStorage.getItem('pomodoroTimeLeft');
    const savedEndTime = localStorage.getItem('pomodoroEndTime');
    if (localStorage.getItem('pomodoroActive') === 'true' && savedEndTime) {
      const remaining = Math.floor((parseInt(savedEndTime, 10) - Date.now()) / 1000);
      return remaining > 0 ? remaining : 0;
    }
    return savedTime ? parseInt(savedTime, 10) : 25 * 60;
  });
  const [pendingDelete, setPendingDelete] = useState<{ type: 'task' | 'habit' | 'event'; id: string; name: string } | null>(null);

  const todayStr = getLocalDateString(new Date());

  // Sync state to local storage
  useEffect(() => {
    if (pomodoroTask) {
      localStorage.setItem('pomodoroTask', JSON.stringify(pomodoroTask));
    } else {
      localStorage.removeItem('pomodoroTask');
    }
    localStorage.setItem('pomodoroMode', timerMode);
    localStorage.setItem('pomodoroActive', timerActive.toString());
    localStorage.setItem('pomodoroTimeLeft', timeLeft.toString());
  }, [pomodoroTask, timerMode, timerActive, timeLeft]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timerActive && timeLeft > 0) {
      if (!localStorage.getItem('pomodoroEndTime')) {
        localStorage.setItem('pomodoroEndTime', (Date.now() + timeLeft * 1000).toString());
      }

      interval = setInterval(() => {
        const endTimeStr = localStorage.getItem('pomodoroEndTime');
        if (endTimeStr) {
          const remaining = Math.floor((parseInt(endTimeStr, 10) - Date.now()) / 1000);
          if (remaining <= 0) {
            setTimeLeft(0);
            setTimerActive(false);
            localStorage.removeItem('pomodoroEndTime');
            if (timerMode === 'work') {
              setTimerMode('break');
              setTimeLeft(5 * 60);
            } else {
              setTimerMode('work');
              setTimeLeft(25 * 60);
            }
          } else {
            setTimeLeft(remaining);
          }
        }
      }, 1000);
    } else if (timeLeft <= 0 && timerActive) {
      setTimerActive(false);
      localStorage.removeItem('pomodoroEndTime');
      if (timerMode === 'work') {
        setTimerMode('break');
        setTimeLeft(5 * 60);
      } else {
        setTimerMode('work');
        setTimeLeft(25 * 60);
      }
    } else {
      if (!timerActive) {
        localStorage.removeItem('pomodoroEndTime');
      }
    }
    return () => clearInterval(interval);
  }, [timerActive, timeLeft, timerMode]);

  const toggleTimer = () => setTimerActive(!timerActive);

  const resetTimer = () => {
    setTimerActive(false);
    localStorage.removeItem('pomodoroEndTime');
    setTimeLeft(timerMode === 'work' ? 25 * 60 : 5 * 60);
  };

  const startPomodoroSession = (task: Task) => {
    setPomodoroTask(task);
    setTimerMode('work');
    setTimeLeft(25 * 60);
    setTimerActive(false);
    localStorage.removeItem('pomodoroEndTime');
  };

  const closePomodoro = () => {
    setPomodoroTask(null);
    setTimerActive(false);
    localStorage.removeItem('pomodoroEndTime');
    localStorage.removeItem('pomodoroTask');
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [tasksRes, habitsRes, calRes] = await Promise.all([
        apiClient.fetch('/api/v1/student/tasks'),
        apiClient.fetch('/api/v1/student/habits'),
        apiClient.fetch('/api/v1/student/calendar'),
      ]);

      const tasksData = await tasksRes.json();
      const habitsData = await habitsRes.json();
      const calData = await calRes.json();

      setTasks(tasksData.tasks || []);
      if (tasksData.streak !== undefined) setStreak(tasksData.streak);

      setHabits(Array.isArray(habitsData) ? habitsData : []);
      if (calData?.success) {
        setCalendarEvents(calData.data.map((e: any) => ({ ...e, date: getLocalDateString(e.date) })));
      }
    } catch (error) {
      console.error('Failed to fetch data', error);
    } finally {
      setLoading(false);
    }
  };

  // --- TASKS ---
  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    try {
      const res = await apiClient.fetch('/api/v1/student/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTask.trim(),
          description: newDesc.trim() || undefined,
          estimatedTime: newEstimatedTime ? parseInt(newEstimatedTime, 10) : undefined,
          date: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      setTasks([...tasks, data]);
      setNewTask('');
      setNewDesc('');
      setNewEstimatedTime('');
      setShowDescInput(false);
    } catch (error) {
      console.error('Failed to add task', error);
    }
  };

  const toggleTask = async (id: string, currentStatus: boolean) => {
    try {
      const res = await apiClient.fetch(`/api/v1/student/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !currentStatus }),
      });
      const data = await res.json();
      setTasks(tasks.map((t) => (t.id === id ? data : t)));

      if (!currentStatus) {
        fetchData();
      }
    } catch (error) {
      console.error('Failed to toggle task', error);
      fetchData();
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const { type, id } = pendingDelete;
    const endpoint =
      type === 'task'
        ? `/api/v1/student/tasks/${id}`
        : type === 'habit'
          ? `/api/v1/student/habits/${id}`
          : `/api/v1/student/calendar/${id}`;

    const res = await apiClient.fetch(endpoint, { method: 'DELETE' });
    const data = await res.json?.().catch(() => null);
    if (res?.ok === false || data?.success === false) {
      const msg = data?.error || data?.message || `Failed to delete ${type}.`;
      toast.error(msg);
      throw new Error(msg);
    }

    if (type === 'task') {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (pomodoroTask?.id === id) setPomodoroTask(null);
      toast.success('Task deleted successfully.');
    } else if (type === 'habit') {
      setHabits((prev) => prev.filter((h) => h.id !== id));
      toast.success('Habit deleted successfully.');
    } else {
      setCalendarEvents((prev) => prev.filter((ev) => ev.id !== id));
      toast.success('Calendar event deleted successfully.');
    }
    setPendingDelete(null);
  };

  // --- HABITS ---
  const addHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabit.trim()) return;
    try {
      const res = await apiClient.fetch('/api/v1/student/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newHabit.trim() }),
      });
      const data = await res.json();
      setHabits([...habits, data]);
      setNewHabit('');
    } catch {
      // keep silent
    }
  };

  const toggleHabit = async (id: string) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit) return;

    const isCompleted = habit.completedDates.includes(todayStr);
    const newDates = isCompleted
      ? habit.completedDates.filter((d) => d !== todayStr)
      : [...habit.completedDates, todayStr];
    setHabits(habits.map((h) => (h.id === id ? { ...h, completedDates: newDates } : h)));

    try {
      await apiClient.fetch(`/api/v1/student/habits/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: todayStr }),
      });
    } catch {
      fetchData();
    }
  };

  // --- CALENDAR ---
  const handleAddEvent = async () => {
    if (!selectedDate || !newEventTitle.trim()) return;
    const title = newEventTitle.trim();
    const localDateStr = getLocalDateString(selectedDate);
    const date = `${localDateStr}T12:00:00.000Z`;
    setNewEventTitle('');
    setShowEventForm(false);
    try {
      const res = await apiClient.fetch('/api/v1/student/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, date }),
      });
      const data = await res.json();
      if (data?.success) {
        setCalendarEvents([...calendarEvents, { ...data.data, date: getLocalDateString(data.data.date) }]);
      }
    } catch {
      // keep silent
    }
  };

  // --- DRAG DROP ---
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => {
      if (e.target instanceof HTMLElement) e.target.style.opacity = '0.5';
    }, 0);
  };
  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    const newTasks = [...tasks];
    const draggedItem = newTasks[draggedIndex];
    newTasks.splice(draggedIndex, 1);
    newTasks.splice(index, 0, draggedItem);
    setDraggedIndex(index);
    setTasks(newTasks);
  };
  const handleDragEnd = (e: React.DragEvent<HTMLDivElement>) => {
    setDraggedIndex(null);
    if (e.target instanceof HTMLElement) e.target.style.opacity = '1';
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 xl:col-span-8 animate-pulse bg-white dark:bg-[#18181B] rounded-2xl h-[460px] border border-border-soft dark:border-neutral-800" />
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-5">
          <div className="animate-pulse bg-white dark:bg-[#18181B] rounded-2xl h-[230px] border border-border-soft dark:border-neutral-800" />
          <div className="animate-pulse bg-white dark:bg-[#18181B] rounded-2xl h-[210px] border border-border-soft dark:border-neutral-800" />
        </div>
      </div>
    );
  }

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalEstimatedTime = tasks.reduce((sum, t) => sum + (t.estimatedTime || 0), 0);
  const completedTime = tasks.filter((t) => t.completed).reduce((sum, t) => sum + (t.estimatedTime || 0), 0);
  const habitsCompletedToday = habits.filter((h) => h.completedDates.includes(todayStr)).length;

  // Calendar Helpers
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const isCurrentMonth =
    currentDate.getFullYear() === today.getFullYear() && currentDate.getMonth() === today.getMonth();

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const todayDisplay = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const starterSuggestions = [
    { label: 'Revise lecture notes', mins: '25' },
    { label: 'Practice 3 problems', mins: '45' },
    { label: 'Review weak topics', mins: '20' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* ── LEFT BENTO CELL: Greet + Daily Action Plan ── */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
        <section
          aria-label="Greeting and Daily Plan"
          className="bg-white dark:bg-[#18181B] rounded-2xl border border-border-soft dark:border-neutral-800 shadow-xs flex flex-col flex-1 overflow-hidden"
        >
          {/* Greet Header */}
          {greetInfo && (
            <div className="px-5 py-6 sm:px-6 border-b border-border-soft dark:border-neutral-800 bg-gradient-to-r from-cream/70 via-cream/35 to-white dark:from-neutral-900/70 dark:via-neutral-900/35 dark:to-[#18181B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink dark:text-neutral-100 leading-tight tracking-tight">
                  {greetInfo.greeting}, {greetInfo.firstName}
                </h1>
                <p className="text-sm text-gray-body dark:text-neutral-400 mt-1">
                  {greetInfo.subtitle || 'Plan your day, track habits, and stay on schedule.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-neutral-900/75 border border-border-soft dark:border-neutral-700/80 min-w-[78px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-body dark:text-neutral-400">Tasks</p>
                  <p className="text-sm font-bold text-ink dark:text-neutral-100 mt-0.5">
                    {completedCount}/{tasks.length}
                  </p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-neutral-900/75 border border-border-soft dark:border-neutral-700/80">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-body dark:text-neutral-400">Today</p>
                  <p className="text-sm font-bold text-ink dark:text-neutral-100 mt-0.5 flex items-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-maroon dark:text-rose-400" />
                    <span>{todayDisplay}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Pomodoro Focus Banner (if active) */}
          {pomodoroTask && (
            <div
              className={`mx-5 mt-4 p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                timerMode === 'work'
                  ? 'bg-maroon text-white border-maroon-deep shadow-sm'
                  : 'bg-green-600 text-white border-green-700 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 bg-white/20 rounded-full shrink-0">
                  {timerMode === 'work' ? <Target className="w-5 h-5 text-white" /> : <Clock className="w-5 h-5 text-white" />}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold font-serif leading-tight">
                    {timerMode === 'work' ? 'Focus Session' : 'Break Time'}
                  </h3>
                  <p className="text-white/90 text-xs font-medium mt-0.5 truncate">{pomodoroTask.title}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="text-2xl sm:text-3xl font-mono font-bold tracking-tight">{formatTime(timeLeft)}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleTimer}
                    aria-label={timerActive ? 'Pause timer' : 'Start timer'}
                    className="p-2 bg-white text-ink rounded-full hover:bg-neutral-100 transition-colors shadow-xs cursor-pointer"
                  >
                    {timerActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={resetTimer}
                    aria-label="Reset timer"
                    className="p-2 bg-white/15 text-white rounded-full hover:bg-white/25 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={closePomodoro}
                    aria-label="Close focus timer"
                    className="p-1.5 text-white/75 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Daily Action Plan Subheader */}
          <div className="px-5 pt-6 pb-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-3 border-b border-border-soft/70 dark:border-neutral-800/80">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-maroon/10 dark:bg-rose-500/15 text-maroon dark:text-rose-400 flex items-center justify-center shrink-0">
                <ListChecks className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-serif font-bold text-ink dark:text-neutral-100 leading-tight">Daily Action Plan</h2>
                <div className="flex items-center gap-2.5 mt-0.5 text-xs text-gray-body dark:text-neutral-400">
                  <span className="font-medium">
                    {tasks.length === 0 ? 'Add tasks to structure your day' : `${completedCount} of ${tasks.length} tasks done`}
                  </span>
                  {totalEstimatedTime > 0 && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-border-soft dark:bg-neutral-700" />
                      <span className="flex items-center gap-1 font-semibold text-ink/80 dark:text-neutral-300">
                        <Clock className="w-3.5 h-3.5 text-maroon dark:text-rose-400" /> {completedTime} / {totalEstimatedTime} min
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {tasks.length > 0 ? (
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="w-24 h-2 rounded-full bg-cream-edge dark:bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-maroon dark:bg-rose-400 rounded-full transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-ink dark:text-neutral-200 tabular-nums">{completionPct}%</span>
              </div>
            ) : !greetInfo && streak > 0 ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-maroon/10 dark:bg-rose-500/15 border border-maroon/20 text-maroon dark:text-rose-300">
                <TrendingUp className="w-3.5 h-3.5" />
                <span className="text-[11px] font-bold uppercase tracking-wider">{streak} Day Streak</span>
              </div>
            ) : null}
          </div>

          {/* Task List */}
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-2.5 min-h-[240px] max-h-[420px]">
            {tasks.map((task, index) => (
              <div
                key={task.id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragEnter={(e) => handleDragEnter(e, index)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => e.preventDefault()}
                className={`flex items-start justify-between p-3.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing group ${
                  task.completed
                    ? 'bg-cream/40 dark:bg-neutral-900/40 border-border-soft/50 dark:border-neutral-800/50 opacity-70'
                    : 'bg-white dark:bg-[#202025] border-border-soft dark:border-neutral-800 hover:border-maroon/35 dark:hover:border-rose-400/40 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <GripVertical className="w-4 h-4 text-gray-body/45 dark:text-neutral-600 hover:text-gray-body shrink-0 mt-1 cursor-grab" />
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id, task.completed)}
                    aria-label={task.completed ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                    className="shrink-0 text-maroon dark:text-rose-400 hover:text-maroon-deep transition-colors mt-0.5 cursor-pointer"
                  >
                    {task.completed ? <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" /> : <Circle className="w-5 h-5" />}
                  </button>
                  <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-sm font-semibold break-words ${
                          task.completed ? 'line-through text-gray-body dark:text-neutral-500' : 'text-ink dark:text-neutral-100'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.estimatedTime && (
                        <span className="shrink-0 text-[10px] font-bold tracking-wider uppercase text-maroon dark:text-rose-300 bg-maroon/8 dark:bg-rose-500/15 border border-maroon/15 dark:border-rose-500/30 px-2 py-0.5 rounded-full">
                          {task.estimatedTime}m
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p
                        className={`text-xs mt-0.5 break-words ${
                          task.completed ? 'text-gray-body/70 dark:text-neutral-500' : 'text-gray-body dark:text-neutral-400'
                        }`}
                      >
                        {task.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1 ml-2 opacity-80 sm:opacity-65 group-hover:opacity-100 transition-opacity">
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => startPomodoroSession(task)}
                      className="text-gray-body dark:text-neutral-400 hover:text-maroon dark:hover:text-rose-400 transition-colors p-1.5 rounded-lg hover:bg-maroon/8 cursor-pointer"
                      title="Start 25m focus timer"
                      aria-label={`Start focus timer for ${task.title}`}
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete task ${task.title}`}
                    onClick={() => setPendingDelete({ type: 'task', id: task.id, name: task.title })}
                    className="text-gray-body/75 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {tasks.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full py-6">
                <div className="w-full max-w-md rounded-2xl border border-dashed border-border-soft dark:border-neutral-700/80 bg-cream/35 dark:bg-neutral-900/35 p-6 text-center">
                  <p className="text-sm font-bold text-ink dark:text-neutral-200">Make your daily plan clear</p>
                  <p className="text-xs text-gray-body dark:text-neutral-400 mt-1">
                    Add a study task below or pick a quick starter:
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                    {starterSuggestions.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setNewTask(item.label);
                          setNewEstimatedTime(item.mins);
                          taskInputRef.current?.focus();
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-[#232328] border border-border-soft dark:border-neutral-700 text-ink dark:text-neutral-200 hover:border-maroon/50 hover:text-maroon dark:hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        + {item.label} ({item.mins}m)
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Add Task Bar */}
          <div className="p-4 sm:px-6 border-t border-border-soft dark:border-neutral-800 bg-cream/25 dark:bg-neutral-900/30 shrink-0">
            <form onSubmit={addTask} className="space-y-2">
              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  ref={taskInputRef}
                  type="text"
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Add an action item (e.g., Revise Trees & Graphs)..."
                  className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#25252A] text-ink dark:text-neutral-100 focus:border-maroon focus:ring-1 focus:ring-maroon outline-none transition-all text-sm"
                />
                <input
                  type="number"
                  value={newEstimatedTime}
                  onChange={(e) => setNewEstimatedTime(e.target.value)}
                  placeholder="Mins"
                  min="1"
                  aria-label="Estimated minutes"
                  className="w-20 px-3 py-2 rounded-xl border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#25252A] text-ink dark:text-neutral-100 focus:border-maroon focus:ring-1 focus:ring-maroon outline-none transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowDescInput((prev) => !prev)}
                  title="Add optional note"
                  aria-label="Toggle task note"
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    showDescInput
                      ? 'bg-maroon/10 border-maroon/30 text-maroon dark:text-rose-300'
                      : 'bg-white dark:bg-[#25252A] border-border-soft dark:border-neutral-700 text-gray-body dark:text-neutral-300 hover:text-ink'
                  }`}
                >
                  + Note
                </button>
                <button
                  type="submit"
                  disabled={!newTask.trim()}
                  className="bg-maroon hover:bg-maroon-deep text-white px-4 py-2 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 text-sm cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Task</span>
                </button>
              </div>
              {showDescInput && (
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional description or study focus..."
                  className="w-full px-3.5 py-2 rounded-xl border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#25252A] text-ink dark:text-neutral-200 focus:border-maroon focus:ring-1 focus:ring-maroon outline-none transition-all text-xs"
                />
              )}
            </form>
          </div>
        </section>
      </div>

      {/* ── RIGHT BENTO COLUMN: Calendar (top) + Daily Core Habits (bottom) ── */}
      <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-5">
        {/* Top-Right Bento Card: Calendar */}
        <section
          aria-label="Calendar"
          className="bg-white dark:bg-[#18181B] border border-border-soft dark:border-neutral-800 p-5 rounded-2xl shadow-xs"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-base font-bold flex items-center text-ink dark:text-neutral-100 font-serif">
                <CalendarIcon className="w-4 h-4 mr-2 text-maroon dark:text-rose-400 shrink-0" />
                Calendar
              </h3>
              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCurrentDate(now);
                    setSelectedDate(now);
                  }}
                  className="text-[11px] font-semibold text-maroon dark:text-rose-300 bg-maroon/8 dark:bg-rose-500/15 px-2 py-0.5 rounded-full hover:bg-maroon/15 transition-colors cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 bg-cream dark:bg-neutral-800 rounded-lg p-1 border border-border-soft dark:border-neutral-700 shrink-0">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}
                className="p-1 hover:bg-cream-edge/50 dark:hover:bg-neutral-700 rounded text-ink dark:text-neutral-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold w-20 text-center text-ink dark:text-neutral-200">
                {monthNames[currentDate.getMonth()].slice(0, 3)} {currentDate.getFullYear()}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}
                className="p-1 hover:bg-cream-edge/50 dark:hover:bg-neutral-700 rounded text-ink dark:text-neutral-200 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
              <div key={i} className="text-center text-[10px] font-bold text-gray-body dark:text-neutral-400 uppercase py-0.5">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="h-8 rounded-lg" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
              const dateStr = getLocalDateString(dateObj);
              const dayEvents = calendarEvents.filter((e) => e.date === dateStr);
              const hasEvents = dayEvents.length > 0;

              const isPast = dateObj < today;
              const isToday = dateObj.getTime() === today.getTime();
              const isSelected = selectedDate && getLocalDateString(selectedDate) === dateStr;

              return (
                <button
                  type="button"
                  key={day}
                  disabled={isPast}
                  onClick={() => {
                    if (!isPast) {
                      setSelectedDate(isSelected ? null : dateObj);
                      setShowEventForm(false);
                    }
                  }}
                  className={`relative h-8 rounded-lg flex items-center justify-center transition-all border ${
                    isPast
                      ? 'bg-gray-50/40 dark:bg-neutral-900/30 border-transparent opacity-40 cursor-not-allowed'
                      : 'cursor-pointer'
                  } ${
                    isSelected
                      ? 'border-maroon bg-maroon text-white shadow-2xs'
                      : isToday
                        ? 'border-maroon/60 bg-maroon/10 dark:border-rose-400/60 dark:bg-rose-950/30'
                        : 'bg-cream/25 dark:bg-[#232328] border-border-soft/70 dark:border-neutral-800 hover:border-maroon/40'
                  }`}
                >
                  {hasEvents && (
                    <span
                      className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-maroon dark:bg-rose-400'
                      }`}
                    />
                  )}
                  <span
                    className={`text-[11px] ${
                      isSelected
                        ? 'font-bold text-white'
                        : isToday
                          ? 'font-bold text-maroon dark:text-rose-300'
                          : 'font-medium text-ink dark:text-neutral-200'
                    }`}
                  >
                    {day}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedDate && (
            <div className="mt-3.5 pt-3.5 border-t border-border-soft dark:border-neutral-800">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-semibold text-ink dark:text-neutral-100">
                  {selectedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </h4>
                <button
                  type="button"
                  aria-label="Close selected date"
                  onClick={() => setSelectedDate(null)}
                  className="text-gray-body dark:text-neutral-400 hover:text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 mb-2.5 max-h-24 overflow-y-auto custom-scrollbar">
                {calendarEvents.filter((e) => e.date === getLocalDateString(selectedDate)).length === 0 && !showEventForm && (
                  <p className="text-[11px] text-gray-body dark:text-neutral-400 italic">No events scheduled.</p>
                )}
                {calendarEvents
                  .filter((e) => e.date === getLocalDateString(selectedDate))
                  .map((ev) => (
                    <div
                      key={ev.id}
                      className="text-[11px] bg-cream/40 dark:bg-neutral-900/40 px-2.5 py-1.5 rounded-lg border border-border-soft dark:border-neutral-800 flex items-center justify-between group"
                    >
                      <div className="flex items-center text-ink dark:text-neutral-200 min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-maroon dark:bg-rose-400 mr-2 shrink-0" />
                        <span className="truncate">{ev.title}</span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete event ${ev.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDelete({ type: 'event', id: ev.id, name: ev.title });
                        }}
                        className="text-red-500 opacity-75 sm:opacity-60 group-hover:opacity-100 transition-opacity ml-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
              </div>

              {!showEventForm ? (
                <button
                  type="button"
                  onClick={() => setShowEventForm(true)}
                  className="w-full py-1.5 bg-cream/40 dark:bg-[#232328] border border-border-soft dark:border-neutral-700 hover:border-maroon/40 text-ink dark:text-neutral-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  + Add Event
                </button>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    autoFocus
                    type="text"
                    placeholder="Event title..."
                    className="flex-1 px-2.5 py-1.5 text-xs border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#25252A] text-ink dark:text-neutral-100 rounded-lg focus:outline-none focus:border-maroon"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddEvent()}
                  />
                  <button
                    type="button"
                    onClick={handleAddEvent}
                    className="px-3 py-1.5 bg-maroon text-white text-xs font-semibold rounded-lg hover:bg-maroon-deep cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Bottom-Right Bento Card: Daily Core Habits */}
        <section
          aria-label="Daily Core Habits"
          className="bg-white dark:bg-[#18181B] border border-border-soft dark:border-neutral-800 p-5 rounded-2xl shadow-xs flex-1 flex flex-col min-h-[240px]"
        >
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h3 className="text-base font-bold flex items-center text-ink dark:text-neutral-100 font-serif">
              <TrendingUp className="w-4 h-4 mr-2 text-maroon dark:text-rose-400" />
              Daily Core Habits
            </h3>
            {habits.length > 0 && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cream dark:bg-neutral-800 border border-border-soft dark:border-neutral-700 text-ink dark:text-neutral-200">
                {habitsCompletedToday}/{habits.length} today
              </span>
            )}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1 max-h-[220px]">
            {habits.length === 0 ? (
              <p className="text-xs text-gray-body/75 dark:text-neutral-400 italic text-center py-6">
                Add daily habits below to build consistency.
              </p>
            ) : (
              habits.map((habit) => {
                const isCompleted = habit.completedDates.includes(todayStr);
                return (
                  <div
                    key={habit.id}
                    className="group flex items-center justify-between p-2.5 rounded-xl border border-border-soft dark:border-neutral-800 bg-cream/20 dark:bg-neutral-900/30 hover:bg-cream/45 dark:hover:bg-neutral-900/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHabit(habit.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div
                        className={`shrink-0 flex items-center justify-center w-5 h-5 rounded-md border ${
                          isCompleted
                            ? 'bg-maroon border-maroon text-white'
                            : 'bg-white dark:bg-[#25252A] border-border-soft dark:border-neutral-700 text-transparent'
                        } transition-colors`}
                      >
                        {isCompleted && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                      <span
                        className={`text-xs font-semibold truncate ${
                          isCompleted ? 'line-through text-gray-body/70 dark:text-neutral-500' : 'text-ink dark:text-neutral-100'
                        }`}
                      >
                        {habit.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete habit ${habit.title}`}
                      onClick={() => setPendingDelete({ type: 'habit', id: habit.id, name: habit.title })}
                      className="opacity-75 sm:opacity-60 group-hover:opacity-100 p-1 text-gray-body dark:text-neutral-400 hover:text-red-500 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={addHabit} className="mt-3.5 pt-3.5 border-t border-border-soft dark:border-neutral-800 flex gap-2">
            <input
              type="text"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="New habit (e.g., 20m DSA practice)"
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#25252A] text-ink dark:text-neutral-100 rounded-xl focus:outline-none focus:border-maroon"
            />
            <button
              type="submit"
              disabled={!newHabit.trim()}
              className="px-3.5 py-2 bg-maroon text-white rounded-xl text-xs font-semibold hover:bg-maroon-deep disabled:opacity-50 cursor-pointer shrink-0"
            >
              Add
            </button>
          </form>
        </section>
      </div>

      <DeleteConfirmationDialog
        open={Boolean(pendingDelete)}
        itemName={pendingDelete?.name || 'this item'}
        title="Confirm Deletion"
        description="This action cannot be undone."
        confirmLabel="Delete"
        requireConfirmationWord={false}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
