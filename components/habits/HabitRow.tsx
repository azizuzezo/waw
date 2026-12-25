import { Check } from 'lucide-react';
import { habitState, streakText, targetText, type Habit } from '@/lib/habits';
import { cn } from '@/lib/utils';

/** One habit with its tick for today. */
export function HabitRow({ habit, today, onCheck, children }: { habit: Habit; today: string; onCheck: (done: boolean) => void; children?: React.ReactNode }) {
  const state = habitState(habit, today);
  const notes = [
    habit.per_week === 7 ? targetText(7) : `${state.thisWeek} of ${habit.per_week} this week`,
    state.streak > 1 && streakText(state),
  ].filter(Boolean).join(', ');
  return (
    <div className="flex items-center gap-3 py-1.5">
      <button
        type="button" aria-pressed={state.done} aria-label={`${habit.title}, done today`} onClick={() => onCheck(!state.done)}
        className="group/check -ml-1.5 flex h-13 w-12 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors', state.done ? 'border-[#5CC7A0] bg-[#5CC7A0] text-[#10213F]' : 'border-input text-transparent group-hover/check:border-foreground group-hover/check:text-foreground')}>
          <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[17px] font-semibold leading-tight tracking-[-0.02em]">{habit.title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{notes}</p>
      </div>
      {children}
    </div>
  );
}
