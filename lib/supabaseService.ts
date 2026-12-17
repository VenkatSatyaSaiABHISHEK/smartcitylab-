import { supabase } from './supabase';
import {
  BatchInfo,
  BatchMember,
  LabInnovator,
  ProjectItem,
  NewsItem,
  BlogItem,
  QuestItem,
  TeamItem,
  TaskItem,
  SubmissionItem,
  ContactSettings,
  NetworkLocation,
  NetworkCredential,
} from './data';
import { UserSession } from './store';

export interface SupabaseUserProfile {
  uid: string;
  email: string;
  name: string;
  role: 'super_admin' | 'team_lead' | 'student';
  rollNo?: string;
  teamId?: string;
  teamName?: string;
  avatar?: string;
  createdAt?: string;
}

export type Unsubscribe = () => void;

/**
 * Strips undefined properties recursively before persisting JSONB payloads.
 */
export function sanitizeForStorage<T extends Record<string, any>>(obj: T): T {
  const clean: any = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
        clean[key] = sanitizeForStorage(val);
      } else if (Array.isArray(val)) {
        clean[key] = val.map((item) => (item !== null && typeof item === 'object' ? sanitizeForStorage(item) : item));
      } else {
        clean[key] = val;
      }
    }
  }
  return clean;
}

async function fetchCollection<T extends { id: string }>(table: string): Promise<T[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from(table).select('id, data');
  if (error) {
    console.error(`Error fetching ${table} from Supabase:`, error);
    return [];
  }
  return (data || []).map((row: { id: string; data: any }) => ({
    ...(row.data || {}),
    id: row.id,
  })) as T[];
}

function subscribeCollection<T extends { id: string }>(
  table: string,
  callback: (items: T[]) => void
): Unsubscribe {
  if (!supabase) return () => {};

  let active = true;
  const load = async () => {
    const items = await fetchCollection<T>(table);
    if (active) callback(items);
  };

  load();

  const channel = supabase
    .channel(`realtime:${table}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => {
        load();
      }
    )
    .subscribe();

  return () => {
    active = false;
    supabase?.removeChannel(channel);
  };
}

async function saveItem<T extends { id: string }>(table: string, item: T): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not configured');
  const cleanData = sanitizeForStorage(item);
  const { error } = await supabase.from(table).upsert(
    {
      id: item.id,
      data: cleanData,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error(`Error saving to ${table} in Supabase:`, error);
    throw error;
  }
  return item.id;
}

async function deleteItem(table: string, id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) {
    console.error(`Error deleting from ${table} in Supabase:`, error);
    throw error;
  }
}

// ── Auth Services ────────────────────────────────────────────────────────────
export async function loginAdmin(email: string, pass: string): Promise<UserSession> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password: pass,
  });

  if (authError || !authData.user) {
    throw authError || new Error('Authentication failed');
  }

  const authUser = authData.user;
  const uid = authUser.id;
  const meta = authUser.user_metadata || {};

  let profile: UserSession = {
    role: 'super_admin',
    name: meta.full_name || meta.name || email.split('@')[0] || 'Super Admin',
    email: authUser.email || email,
    avatar: meta.avatar_url || undefined,
  };

  try {
    const { data: userRow } = await supabase
      .from('users')
      .select('id, data')
      .eq('id', uid)
      .maybeSingle();

    if (userRow?.data) {
      const u = userRow.data as SupabaseUserProfile;
      profile = {
        role: u.role || 'super_admin',
        name: u.name || profile.name,
        email: u.email || profile.email,
        avatar: u.avatar || profile.avatar,
        teamId: u.teamId,
        teamName: u.teamName,
        rollNo: u.rollNo,
      };
    } else {
      await supabase.from('users').upsert(
        {
          id: uid,
          data: sanitizeForStorage({
            uid,
            ...profile,
            createdAt: new Date().toISOString(),
          }),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    }
  } catch (err) {
    console.warn('Supabase profile note:', err);
  }

  return profile;
}

export async function logoutUser(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

// ── Students ─────────────────────────────────────────────────────────────────
export const fetchStudentsFromSupabase = () => fetchCollection<BatchMember>('students');
export const subscribeToStudents = (cb: (items: BatchMember[]) => void) => subscribeCollection<BatchMember>('students', cb);
export const saveStudentToSupabase = (item: BatchMember) => saveItem('students', item);
export const deleteStudentFromSupabase = (id: string) => deleteItem('students', id);

// ── Projects ─────────────────────────────────────────────────────────────────
export const fetchProjectsFromSupabase = () => fetchCollection<ProjectItem>('projects');
export const subscribeToProjects = (cb: (items: ProjectItem[]) => void) => subscribeCollection<ProjectItem>('projects', cb);
export const saveProjectToSupabase = (item: ProjectItem) => saveItem('projects', item);
export const deleteProjectFromSupabase = (id: string) => deleteItem('projects', id);

// ── Batches ──────────────────────────────────────────────────────────────────
export const fetchBatchesFromSupabase = () => fetchCollection<BatchInfo>('batches');
export const subscribeToBatches = (cb: (items: BatchInfo[]) => void) => subscribeCollection<BatchInfo>('batches', cb);
export const saveBatchToSupabase = (item: BatchInfo) => saveItem('batches', item);
export const deleteBatchFromSupabase = (id: string) => deleteItem('batches', id);

// ── Faculty ──────────────────────────────────────────────────────────────────
export const fetchFacultyFromSupabase = () => fetchCollection<LabInnovator>('faculty');
export const subscribeToFaculty = (cb: (items: LabInnovator[]) => void) => subscribeCollection<LabInnovator>('faculty', cb);
export const saveFacultyToSupabase = (item: LabInnovator) => saveItem('faculty', item);
export const deleteFacultyFromSupabase = (id: string) => deleteItem('faculty', id);

// ── News ─────────────────────────────────────────────────────────────────────
export const fetchNewsFromSupabase = () => fetchCollection<NewsItem>('news');
export const subscribeToNews = (cb: (items: NewsItem[]) => void) => subscribeCollection<NewsItem>('news', cb);
export const saveNewsToSupabase = (item: NewsItem) => saveItem('news', item);
export const deleteNewsFromSupabase = (id: string) => deleteItem('news', id);

// ── Blogs ────────────────────────────────────────────────────────────────────
export const fetchBlogsFromSupabase = () => fetchCollection<BlogItem>('blogs');
export const subscribeToBlogs = (cb: (items: BlogItem[]) => void) => subscribeCollection<BlogItem>('blogs', cb);
export const saveBlogToSupabase = (item: BlogItem) => saveItem('blogs', item);
export const deleteBlogFromSupabase = (id: string) => deleteItem('blogs', id);

// ── Quests ───────────────────────────────────────────────────────────────────
export const fetchQuestsFromSupabase = () => fetchCollection<QuestItem>('quests');
export const subscribeToQuests = (cb: (items: QuestItem[]) => void) => subscribeCollection<QuestItem>('quests', cb);
export const saveQuestToSupabase = (item: QuestItem) => saveItem('quests', item);
export const deleteQuestFromSupabase = (id: string) => deleteItem('quests', id);

// ── Teams ────────────────────────────────────────────────────────────────────
export const fetchTeamsFromSupabase = () => fetchCollection<TeamItem>('teams');
export const subscribeToTeams = (cb: (items: TeamItem[]) => void) => subscribeCollection<TeamItem>('teams', cb);
export const saveTeamToSupabase = (item: TeamItem) => saveItem('teams', item);
export const deleteTeamFromSupabase = (id: string) => deleteItem('teams', id);

// ── Tasks ────────────────────────────────────────────────────────────────────
export const fetchTasksFromSupabase = () => fetchCollection<TaskItem>('tasks');
export const subscribeToTasks = (cb: (items: TaskItem[]) => void) => subscribeCollection<TaskItem>('tasks', cb);
export const saveTaskToSupabase = (item: TaskItem) => saveItem('tasks', item);
export const deleteTaskFromSupabase = (id: string) => deleteItem('tasks', id);

// ── Submissions ──────────────────────────────────────────────────────────────
export const fetchSubmissionsFromSupabase = () => fetchCollection<SubmissionItem>('submissions');
export const subscribeToSubmissions = (cb: (items: SubmissionItem[]) => void) => subscribeCollection<SubmissionItem>('submissions', cb);
export const saveSubmissionToSupabase = (item: SubmissionItem) => saveItem('submissions', item);
export const deleteSubmissionFromSupabase = (id: string) => deleteItem('submissions', id);

// ── Settings ─────────────────────────────────────────────────────────────────
export async function fetchSettingsFromSupabase(): Promise<ContactSettings | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('settings')
    .select('data')
    .eq('id', 'platform')
    .maybeSingle();
  if (error) {
    console.error('Error fetching settings from Supabase:', error);
    return null;
  }
  return (data?.data as ContactSettings) || null;
}

export function subscribeToSettings(callback: (settings: ContactSettings) => void): Unsubscribe {
  if (!supabase) return () => {};

  let active = true;
  const load = async () => {
    const s = await fetchSettingsFromSupabase();
    if (active && s) callback(s);
  };

  load();

  const channel = supabase
    .channel(`realtime:settings:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'settings', filter: 'id=eq.platform' },
      () => {
        load();
      }
    )
    .subscribe();

  return () => {
    active = false;
    supabase?.removeChannel(channel);
  };
}

export async function saveSettingsToSupabase(settings: ContactSettings): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');
  const clean = sanitizeForStorage(settings);
  const { error } = await supabase.from('settings').upsert(
    {
      id: 'platform',
      data: clean,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error('Error saving settings to Supabase:', error);
    throw error;
  }
}

// ── Network Locations & Credentials ──────────────────────────────────────────
export const fetchNetworkLocationsFromSupabase = () => fetchCollection<NetworkLocation>('network_locations');
export const subscribeToNetworkLocations = (cb: (items: NetworkLocation[]) => void) => subscribeCollection<NetworkLocation>('network_locations', cb);
export const saveNetworkLocationToSupabase = (item: NetworkLocation) => saveItem('network_locations', item);
export const deleteNetworkLocationFromSupabase = (id: string) => deleteItem('network_locations', id);

export const fetchNetworkCredentialsFromSupabase = () => fetchCollection<NetworkCredential>('network_credentials');
export const subscribeToNetworkCredentials = (cb: (items: NetworkCredential[]) => void) => subscribeCollection<NetworkCredential>('network_credentials', cb);
export const saveNetworkCredentialToSupabase = (item: NetworkCredential) => saveItem('network_credentials', item);
export const deleteNetworkCredentialFromSupabase = (id: string) => deleteItem('network_credentials', id);
