import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from './useApiResource.js';

type Workout = { title: string; focus: string; minutes: number; difficulty: string; reason: string };
type WorkoutResponse = { suggestions: Workout[] };

export default function Workouts() {
  const state = useApiResource<WorkoutResponse>(
    '/api/workouts/suggestions/mona%40example.com',
    getJson<WorkoutResponse>,
  );
  return <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns.">
    {state.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
    {state.status === 'error' && <p role="alert">Unable to load workout suggestions: {state.error.message}</p>}
    {state.status === 'success' && (state.data.suggestions.length === 0
      ? <p>No workout suggestions yet.</p>
      : <ul>{state.data.suggestions.map((workout) => <li key={workout.title}>
        <strong>{workout.title}</strong> — {workout.focus}, {workout.minutes} minutes ({workout.difficulty}).
        <p>{workout.reason}</p>
      </li>)}</ul>)}
  </CapabilityCard>;
}
