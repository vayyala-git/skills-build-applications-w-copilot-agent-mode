import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type ServiceError = Error & { status: number };

function serviceError(status: number, message: string): ServiceError {
  return Object.assign(new Error(message), { status });
}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw serviceError(400, 'Request body must be an object');
  }
  return input as Record<string, unknown>;
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const body = asRecord(input);
  const { userId, teamId, type, minutes } = body;
  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw serviceError(400, 'Valid userId and teamId are required');
  }
  if (typeof type !== 'string' || !type.trim()) {
    throw serviceError(400, 'Activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1) {
    throw serviceError(400, 'Minutes must be a positive whole number');
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw serviceError(404, 'User or team not found');

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = asRecord(input);
  const { name, mascot } = body;
  if (typeof name !== 'string' || !name.trim()) {
    throw serviceError(400, 'Team name is required');
  }
  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw serviceError(400, 'Team mascot is required');
  }

  const members = body.members ?? [];
  if (!Array.isArray(members) || !members.every(isObjectId)) {
    throw serviceError(400, 'Members must be an array of valid user IDs');
  }
  if (members.length > 0) {
    const memberCount = await User.countDocuments({ _id: { $in: members } });
    if (memberCount !== new Set(members).size) throw serviceError(404, 'One or more members were not found');
  }

  return Team.create({ name: name.trim(), mascot: mascot.trim(), members });
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const totalsByTeam = new Map(pointTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totalsByTeam.get(team._id.toString()) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw serviceError(404, 'User not found');

  const recentActivities = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean();
  const goalFocus = user.fitnessGoal.trim().toLowerCase();
  const activityFocuses = recentActivities.map(({ type }) => {
    const normalizedType = type.trim().toLowerCase();
    return normalizedType === 'run' || normalizedType === 'cycle' ? 'endurance' : normalizedType;
  });
  const focusOrder = [...new Set([goalFocus, ...activityFocuses].filter(Boolean))];
  const workouts = await Workout.find().lean();
  workouts.sort((left, right) => {
    const leftIndex = focusOrder.indexOf(left.focus.toLowerCase());
    const rightIndex = focusOrder.indexOf(right.focus.toLowerCase());
    return (leftIndex < 0 ? Number.MAX_SAFE_INTEGER : leftIndex) -
      (rightIndex < 0 ? Number.MAX_SAFE_INTEGER : rightIndex);
  });
  const recentTypes = [...new Set(recentActivities.map(({ type }) => type))];
  return workouts.map((workout) => ({
    ...workout,
    reason: workout.focus.toLowerCase() === goalFocus
      ? `Recommended for your ${user.fitnessGoal} goal${recentTypes.length ? ` and recent ${recentTypes.join(', ')} activity` : ''}.`
      : `Recommended based on your recent ${recentTypes.join(', ')} activity.`,
  }));
}

export { User };
