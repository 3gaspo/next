import { formatWeekday, formatMonthName } from '@3gaspo/app-ui/formats';
import { StateFeedback } from '../components/StateFeedback';
import React, { useState, useMemo } from 'react';
import { useData } from '../hooks/useData';
import StatsChart from '../components/StatsChart';
import { 
  format, 
  subDays, 
  addDays,
  parseISO, 
  eachDayOfInterval,
  subYears,
  eachWeekOfInterval,
  eachMonthOfInterval,
  isSameDay,
  isSameWeek,
  isSameMonth
} from 'date-fns';
import { ChevronDown, CheckCircle, ListTodo } from 'lucide-react';
import { getLeafTasks } from '../lib/tree';

type Period = 'weekly' | 'monthly' | 'yearly';

export default function Stats() {
  const { tasks, loading, today } = useData();
  const [projectId, setProjectId] = useState<string>('all');
  const [period, setPeriod] = useState<Period>('weekly');

  const rootProjects = useMemo(() => {
    return tasks.filter(t => !t.parentId);
  }, [tasks]);

  const stats = useMemo(() => {
    const now = today;
    
    // Filter by project
    const projectSubtasks = projectId === 'all' 
      ? tasks 
      : tasks.filter(t => {
          if (t.id === projectId) return true;
          const getRootId = (taskId: string): string => {
            const task = tasks.find(it => it.id === taskId);
            if (!task || !task.parentId) return task?.id || '';
            const parent = tasks.find(it => it.id === task.parentId);
            if (!parent) return task.id;
            return getRootId(task.parentId);
          };
          return getRootId(t.id) === projectId;
        });

    const leafTasks = getLeafTasks(projectSubtasks);
    const completedTasks = leafTasks.filter(t => t.completed && t.completedAt);
    const totalToDos = leafTasks.filter(t => !t.completed).length;

    // The first and last calendar days count in full, including partial weeks
    // and months at the edges of the chart. The global total stays unfiltered.
    const periodStart = period === 'yearly' ? subYears(now, 1) : subDays(now, period === 'weekly' ? 6 : 28);
    const endExclusive = addDays(now, 1);
    const dates = completedTasks.map(task => parseISO(task.completedAt!))
      .filter(date => date >= periodStart && date < endExclusive);
    const interval = { start: periodStart, end: now };
    const periodDone = dates.length;
    const chartData = period === 'weekly'
      ? eachDayOfInterval(interval).map(day => ({
          date: formatWeekday(day),
          count: dates.filter(date => isSameDay(date, day)).length,
        }))
      : period === 'monthly'
        ? eachWeekOfInterval(interval).map(week => ({
            date: `W${format(week, 'w')}`,
            count: dates.filter(date => isSameWeek(date, week)).length,
          }))
        : eachMonthOfInterval(interval).map(month => ({
            date: formatMonthName(month),
            count: dates.filter(date => isSameMonth(date, month)).length,
          }));

    return { 
      chartData, 
      overallDone: completedTasks.length, 
      overallToDo: totalToDos,
      periodDone,
      periodToDos: totalToDos // Assuming to-do doesn't vary by period start in the same way
    };
  }, [tasks, projectId, period, today]);

  return (
    <div className="app-page">
      {loading && <StateFeedback kind="loading" />}
      <header className="mb-10 space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">Statistics</h1>
        
        <div className="ui-filter-grid flex gap-3">
          <div className="relative flex-1">
            <select 
              aria-label="Project" value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="ui-field ui-field-trailing w-full h-14 pl-6 pr-12 bg-ui-section text-ui-text rounded-2xl border-none font-bold appearance-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all text-sm"
            >
              <option value="all" className="bg-ui-surface text-ui-text">All Projects</option>
              {rootProjects.map(p => (
                <option key={p.id} value={p.id} className="bg-ui-surface text-ui-text">{p.name}</option>
              ))}
            </select>
            <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-ui-ink/40">
              <ChevronDown size={18} />
            </div>
          </div>

          <div className="relative flex-1">
            <select 
              aria-label="Period" value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              className="ui-field ui-field-trailing w-full h-14 pl-6 pr-12 bg-ui-section text-ui-text rounded-2xl border-none font-bold appearance-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all text-sm"
            >
              <option value="weekly" className="bg-ui-surface text-ui-text">Weekly</option>
              <option value="monthly" className="bg-ui-surface text-ui-text">Monthly</option>
              <option value="yearly" className="bg-ui-surface text-ui-text">Yearly</option>
            </select>
            <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-ui-ink/40">
              <ChevronDown size={18} />
            </div>
          </div>
        </div>
      </header>

      <div className="space-y-4 mb-8">
        <div className="grid grid-cols-2 gap-4">
          <MetricGroup 
            label="Overall"
            done={stats.overallDone}
            todo={stats.overallToDo}
          />
          <MetricGroup 
            label="This Period"
            done={stats.periodDone}
            todo={stats.overallToDo}
          />
        </div>
      </div>

      <div className="ui-section-card bg-ui-section p-8 rounded-[32px] space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="ui-section-title text-[10px] font-black uppercase tracking-widest text-ui-ink/40">Activity</h2>
        </div>
        <div className="ui-item-card bg-ui-surface rounded-3xl p-6 shadow-sm">
          <StatsChart data={stats.chartData} />
        </div>
      </div>
    </div>
  );
}

function MetricGroup({ label, done, todo }: { label: string; done: number; todo: number }) {
  return (
    <div className="ui-section-card bg-ui-section p-6 rounded-[32px] space-y-4">
      <h3 className="ui-section-title text-[10px] font-black uppercase tracking-widest text-ui-ink/40">{label}</h3>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-500">
            <CheckCircle size={16} />
            <span className="text-xs font-bold">Done</span>
          </div>
          <span className="text-xl font-black">{done}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-ui-ink/40">
            <ListTodo size={16} />
            <span className="text-xs font-bold">To Do</span>
          </div>
          <span className="text-xl font-black">{todo}</span>
        </div>
      </div>
    </div>
  );
}
