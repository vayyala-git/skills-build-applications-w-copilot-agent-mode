import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from './useApiResource.js';

type Team = { name: string; mascot?: string; members?: Array<string | { name: string }> };
type TeamResponse = { teams: Team[] };

export default function Teams() {
  const state = useApiResource<TeamResponse>('/api/teams', getJson<TeamResponse>);
  return <CapabilityCard title="Teams" description="Manage teams and members.">
    {state.status === 'loading' && <p role="status">Loading teams...</p>}
    {state.status === 'error' && <p role="alert">Unable to load teams: {state.error.message}</p>}
    {state.status === 'success' && (state.data.teams.length === 0
      ? <p>No teams yet.</p>
      : <ul>{state.data.teams.map((team) => <li key={team.name}>
        {team.name}{team.mascot ? ` (${team.mascot})` : ''}
        {team.members?.length ? <ul>{team.members.map((member, index) => (
          <li key={`${typeof member === 'string' ? member : member.name}-${index}`}>
            {typeof member === 'string' ? member : member.name}
          </li>
        ))}</ul> : null}
      </li>)}</ul>)}
  </CapabilityCard>;
}
