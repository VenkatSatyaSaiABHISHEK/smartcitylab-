'use client';

import { useState, useEffect } from 'react';
import {
  LabInnovator,
  ProjectItem,
  NewsItem,
  BlogItem,
  BatchMember,
  BatchInfo,
  GalleryItem,
  QuestItem,
  TeamItem,
  TaskItem,
  SubmissionItem,
  ContactSettings,
  NetworkLocation,
  NetworkCredential,
  INITIAL_INNOVATORS,
  INITIAL_PROJECTS,
  INITIAL_NEWS,
  INITIAL_BLOGS,
  INITIAL_BATCHES,
  INITIAL_BATCH_INFOS,
  INITIAL_GALLERY,
  INITIAL_QUESTS,
  INITIAL_TEAMS,
  INITIAL_TASKS,
  INITIAL_SUBMISSIONS,
  INITIAL_CONTACT_SETTINGS,
  INITIAL_NETWORK_LOCATIONS,
} from './data';
import { isSupabaseConfigured } from './supabase';
import { 
  saveStudentToSupabase, 
  deleteStudentFromSupabase,
  subscribeToStudents,
  subscribeToProjects,
  saveProjectToSupabase,
  deleteProjectFromSupabase,
  subscribeToBatches,
  saveBatchToSupabase,
  deleteBatchFromSupabase,
  subscribeToFaculty,
  saveFacultyToSupabase,
  deleteFacultyFromSupabase,
  subscribeToNews,
  saveNewsToSupabase,
  deleteNewsFromSupabase,
  subscribeToBlogs,
  saveBlogToSupabase,
  deleteBlogFromSupabase,
  subscribeToQuests,
  saveQuestToSupabase,
  deleteQuestFromSupabase,
  subscribeToTeams,
  saveTeamToSupabase,
  deleteTeamFromSupabase,
  subscribeToTasks,
  saveTaskToSupabase,
  deleteTaskFromSupabase,
  subscribeToSubmissions,
  saveSubmissionToSupabase,
  deleteSubmissionFromSupabase,
  subscribeToSettings,
  saveSettingsToSupabase,
  subscribeToNetworkLocations,
  saveNetworkLocationToSupabase,
  deleteNetworkLocationFromSupabase,
  subscribeToNetworkCredentials,
  saveNetworkCredentialToSupabase,
  deleteNetworkCredentialFromSupabase
} from './supabaseService';

export interface UserSession {
  role: 'super_admin' | 'team_lead' | 'student';
  name: string;
  email: string;
  rollNo?: string;
  teamId?: string;
  teamName?: string;
  teamColor?: 'blue' | 'emerald' | 'purple' | 'amber' | 'cyan';
  avatar?: string;
}

const STORAGE_KEYS = {
  INNOVATORS: 'smt_innovators_v2',
  PROJECTS: 'smt_projects_v2',
  NEWS: 'smt_news_v2',
  BLOGS: 'smt_blogs_v2',
  BATCHES: 'smt_batches_v2',
  BATCH_INFOS: 'smt_batch_infos_v2',
  GALLERY: 'smt_gallery_v2',
  QUESTS: 'smt_quests_v2',
  TEAMS: 'smt_teams_v2',
  TASKS: 'smt_tasks_v2',
  SUBMISSIONS: 'smt_submissions_v2',
  SETTINGS: 'smt_settings_v2',
  USER: 'smt_user_v2',
  NETWORK_LOCATIONS: 'smt_network_locations_v2',
  NETWORK_CREDENTIALS: 'smt_network_credentials_v2',
};

const TOMBSTONES_KEY = 'smt_tombstones_v2';

function getTombstones(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(TOMBSTONES_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function addTombstone(id: string) {
  if (typeof window === 'undefined' || !id) return;
  try {
    const set = getTombstones();
    set.add(id);
    localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function isTombstoned(id: string): boolean {
  if (typeof window === 'undefined' || !id) return false;
  return getTombstones().has(id);
}

const DEFAULT_USER: UserSession = {
  role: 'super_admin',
  name: 'Super Admin',
  email: 'admin@kiet.edu',
};

export function usePortalStore() {
  const [mounted, setMounted] = useState(false);
  const [innovators, setInnovators] = useState<LabInnovator[]>(INITIAL_INNOVATORS);
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [news, setNews] = useState<NewsItem[]>(INITIAL_NEWS);
  const [blogs, setBlogs] = useState<BlogItem[]>(INITIAL_BLOGS);
  const [batches, setBatches] = useState<BatchMember[]>(INITIAL_BATCHES);
  const [batchInfos, setBatchInfos] = useState<BatchInfo[]>(INITIAL_BATCH_INFOS);
  const [gallery] = useState<GalleryItem[]>(INITIAL_GALLERY);
  const [quests, setQuests] = useState<QuestItem[]>(INITIAL_QUESTS);
  const [teams, setTeams] = useState<TeamItem[]>(INITIAL_TEAMS);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>(INITIAL_SUBMISSIONS);
  const [contactSettings, setContactSettings] = useState<ContactSettings>(INITIAL_CONTACT_SETTINGS);
  const [networkLocations, setNetworkLocations] = useState<NetworkLocation[]>(INITIAL_NETWORK_LOCATIONS);
  const [user, setUser] = useState<UserSession>(DEFAULT_USER);

  useEffect(() => {
    setMounted(true);
    try {
      // Clear legacy v1 mock keys from localStorage
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith('smt_') && key.endsWith('_v1')) {
          localStorage.removeItem(key);
        }
      });

      // Automatically tombstone old demo IDs if present
      addTombstone('fac-demo');
      addTombstone('innovator-demo');

      const safeParse = (str: string | null) => {
        if (!str || str === 'undefined' || str === 'null') return null;
        try {
          return JSON.parse(str);
        } catch {
          return null;
        }
      };

      const inn = safeParse(localStorage.getItem(STORAGE_KEYS.INNOVATORS));
      if (inn && Array.isArray(inn) && inn.length > 0) {
        const filtered = inn.filter(
          (i: any) =>
            i &&
            !isTombstoned(i.id) &&
            !i.name?.toLowerCase().includes('abhishek') &&
            !i.designation?.toLowerCase().includes('demo')
        );
        const finalInn = filtered.length > 0 ? filtered : INITIAL_INNOVATORS;
        setInnovators(finalInn);
        saveItem(STORAGE_KEYS.INNOVATORS, finalInn);
      } else {
        setInnovators(INITIAL_INNOVATORS);
        saveItem(STORAGE_KEYS.INNOVATORS, INITIAL_INNOVATORS);
      }

      const p = safeParse(localStorage.getItem(STORAGE_KEYS.PROJECTS));
      if (p && Array.isArray(p)) {
        const filtered = p.filter((item: any) => !isTombstoned(item.id));
        setProjects(filtered);
      }

      const n = safeParse(localStorage.getItem(STORAGE_KEYS.NEWS));
      if (n && Array.isArray(n)) {
        const filtered = n.filter((item: any) => !isTombstoned(item.id));
        setNews(filtered);
      }

      const b = safeParse(localStorage.getItem(STORAGE_KEYS.BLOGS));
      if (b && Array.isArray(b)) {
        const filtered = b.filter((item: any) => !isTombstoned(item.id));
        setBlogs(filtered);
      }

      const bt = safeParse(localStorage.getItem(STORAGE_KEYS.BATCHES));
      if (bt && Array.isArray(bt)) {
        const filtered = bt.filter((item: any) => !isTombstoned(item.id));
        setBatches(filtered);
      }

      const bi = safeParse(localStorage.getItem(STORAGE_KEYS.BATCH_INFOS));
      if (bi && Array.isArray(bi) && bi.length > 0) {
        const filtered = bi.filter((item: any) => !isTombstoned(item.id));
        setBatchInfos(filtered.length > 0 ? filtered : INITIAL_BATCH_INFOS);
      } else {
        setBatchInfos(INITIAL_BATCH_INFOS);
        saveItem(STORAGE_KEYS.BATCH_INFOS, INITIAL_BATCH_INFOS);
      }

      const q = safeParse(localStorage.getItem(STORAGE_KEYS.QUESTS));
      if (q && Array.isArray(q)) {
        const filtered = q.filter((item: any) => !isTombstoned(item.id));
        setQuests(filtered);
      }

      const t = safeParse(localStorage.getItem(STORAGE_KEYS.TEAMS));
      if (t && Array.isArray(t)) {
        const filtered = t.filter((item: any) => !isTombstoned(item.id));
        setTeams(filtered);
      }

      const tk = safeParse(localStorage.getItem(STORAGE_KEYS.TASKS));
      if (tk && Array.isArray(tk)) {
        const filtered = tk.filter((item: any) => !isTombstoned(item.id));
        setTasks(filtered);
      }

      const sub = safeParse(localStorage.getItem(STORAGE_KEYS.SUBMISSIONS));
      if (sub && Array.isArray(sub)) {
        const filtered = sub.filter((item: any) => !isTombstoned(item.id));
        setSubmissions(filtered);
      }

      const cs = safeParse(localStorage.getItem(STORAGE_KEYS.SETTINGS));
      if (cs && cs.contactEmail) {
        setContactSettings({ ...INITIAL_CONTACT_SETTINGS, ...cs });
      }

      const nl = safeParse(localStorage.getItem(STORAGE_KEYS.NETWORK_LOCATIONS));
      if (nl && Array.isArray(nl)) {
        const filtered = nl.filter((item: any) => !isTombstoned(item.id));
        setNetworkLocations(filtered);
      }

      const u = safeParse(localStorage.getItem(STORAGE_KEYS.USER));
      if (u) setUser(u);

      // Fetch live real data from Supabase and subscribe with tombstone-protected clean sync
      if (isSupabaseConfigured) {
        const unsubStudents = subscribeToStudents((SupabaseStudents) => {
          if (SupabaseStudents && Array.isArray(SupabaseStudents)) {
            const clean = SupabaseStudents.filter((s) => {
              if (isTombstoned(s.id)) {
                deleteStudentFromSupabase(s.id).catch(() => {});
                return false;
              }
              return true;
            });
            setBatches(clean);
            saveItem(STORAGE_KEYS.BATCHES, clean);
          }
        });

        const unsubProjects = subscribeToProjects((SupabaseProjects) => {
          if (SupabaseProjects && Array.isArray(SupabaseProjects)) {
            const clean = SupabaseProjects.filter((p) => {
              if (isTombstoned(p.id)) {
                deleteProjectFromSupabase(p.id).catch(() => {});
                return false;
              }
              return true;
            });
            if (clean.length > 0) {
              setProjects(clean);
              saveItem(STORAGE_KEYS.PROJECTS, clean);
            }
          }
        });

        // Backup backend API fetch for projects
        fetch('/api/projects')
          .then((r) => r.json())
          .then((res) => {
            if (res.success && Array.isArray(res.data) && res.data.length > 0) {
              const clean = res.data.filter((p: any) => !isTombstoned(p.id));
              if (clean.length > 0) {
                setProjects((prev) => {
                  const map = new Map();
                  clean.forEach((item: any) => map.set(item.id, item));
                  prev.forEach((item: any) => {
                    if (!map.has(item.id) && !isTombstoned(item.id)) {
                      map.set(item.id, item);
                    }
                  });
                  const combined = Array.from(map.values());
                  saveItem(STORAGE_KEYS.PROJECTS, combined);
                  return combined;
                });
              }
            }
          })
          .catch(() => {});

        const unsubBatches = subscribeToBatches((SupabaseBatches) => {
          if (SupabaseBatches && Array.isArray(SupabaseBatches)) {
            const clean = SupabaseBatches.filter((b) => {
              if (isTombstoned(b.id)) {
                deleteBatchFromSupabase(b.id).catch(() => {});
                return false;
              }
              return true;
            });
            if (clean.length > 0) {
              setBatchInfos(clean);
              saveItem(STORAGE_KEYS.BATCH_INFOS, clean);
            }
          }
        });

        const unsubFaculty = subscribeToFaculty((SupabaseFaculty) => {
          if (SupabaseFaculty && Array.isArray(SupabaseFaculty)) {
            const clean = SupabaseFaculty.filter((f) => {
              const isDemo = f.name?.toLowerCase().includes('abhishek') || f.designation?.toLowerCase().includes('demo');
              if (isTombstoned(f.id) || isDemo) {
                addTombstone(f.id);
                deleteFacultyFromSupabase(f.id).catch(() => {});
                return false;
              }
              return true;
            });
            // If Supabase is empty, seed with INITIAL_INNOVATORS
            if (clean.length === 0 && SupabaseFaculty.length === 0) {
              INITIAL_INNOVATORS.forEach((fac) => {
                saveFacultyToSupabase(fac).catch(() => {});
              });
              setInnovators(INITIAL_INNOVATORS);
              saveItem(STORAGE_KEYS.INNOVATORS, INITIAL_INNOVATORS);
            } else {
              setInnovators(clean);
              saveItem(STORAGE_KEYS.INNOVATORS, clean);
            }
          }
        });

        const unsubNews = subscribeToNews((SupabaseNews) => {
          if (SupabaseNews && Array.isArray(SupabaseNews)) {
            const clean = SupabaseNews.filter((n) => {
              if (isTombstoned(n.id)) {
                deleteNewsFromSupabase(n.id).catch(() => {});
                return false;
              }
              return true;
            });
            setNews(clean);
            saveItem(STORAGE_KEYS.NEWS, clean);
          }
        });

        const unsubBlogs = subscribeToBlogs((SupabaseBlogs) => {
          if (SupabaseBlogs && Array.isArray(SupabaseBlogs)) {
            const clean = SupabaseBlogs.filter((b) => {
              if (isTombstoned(b.id)) {
                deleteBlogFromSupabase(b.id).catch(() => {});
                return false;
              }
              return true;
            });
            setBlogs(clean);
            saveItem(STORAGE_KEYS.BLOGS, clean);
          }
        });

        const unsubQuests = subscribeToQuests((SupabaseQuests) => {
          if (SupabaseQuests && Array.isArray(SupabaseQuests)) {
            const clean = SupabaseQuests.filter((q) => {
              if (isTombstoned(q.id)) {
                deleteQuestFromSupabase(q.id).catch(() => {});
                return false;
              }
              return true;
            });
            setQuests(clean);
            saveItem(STORAGE_KEYS.QUESTS, clean);
          }
        });

        const unsubTeams = subscribeToTeams((SupabaseTeams) => {
          if (SupabaseTeams && Array.isArray(SupabaseTeams)) {
            const clean = SupabaseTeams.filter((t) => {
              if (isTombstoned(t.id)) {
                deleteTeamFromSupabase(t.id).catch(() => {});
                return false;
              }
              return true;
            });
            setTeams(clean);
            saveItem(STORAGE_KEYS.TEAMS, clean);
          }
        });

        const unsubTasks = subscribeToTasks((SupabaseTasks) => {
          if (SupabaseTasks && Array.isArray(SupabaseTasks)) {
            const clean = SupabaseTasks.filter((t) => {
              if (isTombstoned(t.id)) {
                deleteTaskFromSupabase(t.id).catch(() => {});
                return false;
              }
              return true;
            });
            setTasks(clean);
            saveItem(STORAGE_KEYS.TASKS, clean);
          }
        });

        const unsubSubmissions = subscribeToSubmissions((SupabaseSubs) => {
          if (SupabaseSubs && Array.isArray(SupabaseSubs)) {
            const clean = SupabaseSubs.filter((s) => {
              if (isTombstoned(s.id)) {
                deleteSubmissionFromSupabase(s.id).catch(() => {});
                return false;
              }
              return true;
            });
            setSubmissions(clean);
            saveItem(STORAGE_KEYS.SUBMISSIONS, clean);
          }
        });

        const unsubSettings = subscribeToSettings((SupabaseSettings) => {
          if (SupabaseSettings && SupabaseSettings.contactEmail) {
            setContactSettings((prev) => ({ ...prev, ...SupabaseSettings }));
            saveItem(STORAGE_KEYS.SETTINGS, SupabaseSettings);
          }
        });

        const unsubNetworkLocations = subscribeToNetworkLocations((SupabaseLocations) => {
          if (SupabaseLocations && Array.isArray(SupabaseLocations)) {
            const clean = SupabaseLocations.filter((loc) => {
              if (isTombstoned(loc.id)) {
                deleteNetworkLocationFromSupabase(loc.id).catch(() => {});
                return false;
              }
              return true;
            });
            clean.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setNetworkLocations(clean);
            saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, clean);
          }
        });

        return () => {
          unsubStudents();
          unsubProjects();
          unsubBatches();
          unsubFaculty();
          unsubNews();
          unsubBlogs();
          unsubQuests();
          unsubTeams();
          unsubTasks();
          unsubSubmissions();
          unsubSettings();
          unsubNetworkLocations();
        };
      }
    } catch {
      // fallback
    }
  }, []);

  const saveItem = (key: string, data: unknown) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        // quota fallback
      }
    }
  };

  const switchUser = (newUser: UserSession | 'super_admin' | 'team_lead' | 'student') => {
    if (typeof newUser === 'string') {
      let u: UserSession;
      if (newUser === 'super_admin') {
        u = {
          role: 'super_admin',
          name: 'Dr. Vivek Upadhyay',
          email: 'director.smartcity@kiet.edu',
          avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
        };
      } else if (newUser === 'team_lead') {
        u = {
          role: 'team_lead',
          name: 'Aarav Sharma',
          email: 'aarav.sharma@kiet.edu',
          rollNo: '2200290100012',
          teamId: 'team-1',
          teamName: 'Team CyberVision',
          teamColor: 'blue',
          avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=80',
        };
      } else {
        u = {
          role: 'student',
          name: 'Priya Patel',
          email: 'priya.patel@kiet.edu',
          rollNo: '2200290100045',
        };
      }
      setUser(u);
      saveItem(STORAGE_KEYS.USER, u);
    } else {
      setUser(newUser);
      saveItem(STORAGE_KEYS.USER, newUser);
    }
  };

  const updateUser = (u: UserSession | ((prev: UserSession) => UserSession)) => {
    setUser((prev) => {
      const nextUser = typeof u === 'function' ? u(prev) : u;
      saveItem(STORAGE_KEYS.USER, nextUser);
      return nextUser;
    });
  };

  // Interns Management Actions for Admin CRM
  const addIntern = (internData: Omit<BatchMember, 'id'>) => {
    const newIntern: BatchMember = {
      ...internData,
      id: `int-${Date.now()}`,
    };
    const updated = [newIntern, ...batches];
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    if (isSupabaseConfigured) {
      saveStudentToSupabase(newIntern).catch((e) => console.warn('Supabase sync note:', e));
    }
    return newIntern;
  };

  const updateIntern = (internId: string, patch: Partial<BatchMember>) => {
    const updated = batches.map((b) => (b.id === internId ? { ...b, ...patch } : b));
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    const target = updated.find((b) => b.id === internId);
    if (target && isSupabaseConfigured) {
      saveStudentToSupabase(target).catch((e) => console.warn('Supabase sync note:', e));
    }
  };

  const deleteIntern = (internId: string) => {
    addTombstone(internId);
    const updated = batches.filter((b) => b.id !== internId);
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    if (isSupabaseConfigured) {
      deleteStudentFromSupabase(internId).catch((e) => console.warn('Supabase sync note:', e));
    }
  };

  const bulkAddInterns = (newInterns: Omit<BatchMember, 'id'>[]) => {
    const created: BatchMember[] = newInterns.map((n, i) => ({
      ...n,
      id: `int-${Date.now()}-${i}`,
    }));
    const updated = [...created, ...batches];
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    return created.length;
  };

  const approveSubmission = (subId: string) => {
    const sub = submissions.find((s) => s.id === subId);
    if (!sub) return;

    const updatedSub: SubmissionItem = { ...sub, status: 'approved' as const };
    const nextSubs = submissions.map((s) => (s.id === subId ? updatedSub : s));
    setSubmissions(nextSubs);
    saveItem(STORAGE_KEYS.SUBMISSIONS, nextSubs);
    if (isSupabaseConfigured) {
      saveSubmissionToSupabase(updatedSub).catch((e) => console.warn('Supabase sub sync note:', e));
    }

    if (sub.type === 'project') {
      const details = (sub.details || {}) as Record<string, any>;
      const newProj: ProjectItem = {
        id: `proj-${Date.now()}`,
        title: sub.title,
        tagline: (details.tagline as string) || sub.summary,
        description: (details.description as string) || sub.summary,
        category: (details.category as ProjectItem['category']) || 'IoT & Sensors',
        batchYear: (details.batchYear as ProjectItem['batchYear']) || '2026',
        teamName: sub.teamName || (details.teamName as string) || 'Smart City Lab Team',
        teamLead: (details.teamLead as string) || sub.studentName,
        members: Array.isArray(details.members) && details.members.length > 0 ? details.members : [sub.studentName],
        imageUrl: (details.imageUrl as string) || 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
        videoUrl: (details.videoUrl as string) || undefined,
        demoUrl: (details.demoUrl as string) || undefined,
        repoUrl: (details.repoUrl as string) || undefined,
        status: 'approved',
        views: 1,
        featured: true,
        isVisible: true,
        publishedAt: new Date().toISOString().split('T')[0],
        techStack: Array.isArray(details.techStack) && details.techStack.length > 0 ? details.techStack : ['IoT', 'Embedded Systems'],
      };
      const updatedProjects = [newProj, ...projects];
      setProjects(updatedProjects);
      saveItem(STORAGE_KEYS.PROJECTS, updatedProjects);
      if (isSupabaseConfigured) {
        saveProjectToSupabase(newProj).catch((e) => console.warn('Supabase project save note:', e));
      }
    } else if (sub.type === 'news') {
      const newNews: NewsItem = {
        id: `news-${Date.now()}`,
        title: sub.title,
        summary: sub.summary,
        content: (sub.details?.content as string) || sub.summary,
        category: (sub.details?.category as NewsItem['category']) || 'Lab Update',
        author: sub.studentName,
        teamName: sub.teamName,
        publishedAt: new Date().toISOString().split('T')[0],
        status: 'approved',
        likes: 0,
        trending: true,
      };
      const updatedNews = [newNews, ...news];
      setNews(updatedNews);
      saveItem(STORAGE_KEYS.NEWS, updatedNews);
      if (isSupabaseConfigured) {
        saveNewsToSupabase(newNews).catch((e) => console.warn('Supabase news save note:', e));
      }
    } else if (sub.type === 'blog') {
      const newBlog: BlogItem = {
        id: `blog-${Date.now()}`,
        slug: sub.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: sub.title,
        excerpt: sub.summary,
        content: (sub.details?.content as string) || sub.summary,
        author: {
          name: sub.studentName,
          role: 'Intern',
          rollNo: sub.studentRoll,
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        },
        teamName: sub.teamName,
        coverImage: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
        readTime: '4 min read',
        tags: ['Engineering', 'KIET Lab'],
        publishedAt: new Date().toISOString().split('T')[0],
        status: 'approved',
        views: 1,
      };
      const updatedBlogs = [newBlog, ...blogs];
      setBlogs(updatedBlogs);
      saveItem(STORAGE_KEYS.BLOGS, updatedBlogs);
      if (isSupabaseConfigured) {
        saveBlogToSupabase(newBlog).catch((e) => console.warn('Supabase blog save note:', e));
      }
    }
  };

  const rejectSubmission = (subId: string, feedback?: string) => {
    const target = submissions.find((s) => s.id === subId);
    const updatedSub = target ? { ...target, status: 'rejected' as const, feedback } : undefined;
    const nextSubs = submissions.map((s) => (s.id === subId ? { ...s, status: 'rejected' as const, feedback } : s));
    setSubmissions(nextSubs);
    saveItem(STORAGE_KEYS.SUBMISSIONS, nextSubs);
    if (updatedSub && isSupabaseConfigured) {
      saveSubmissionToSupabase(updatedSub).catch((e) => console.warn('Supabase sub reject note:', e));
    }
  };

  const deleteSubmission = (subId: string) => {
    addTombstone(subId);
    const nextSubs = submissions.filter((s) => s.id !== subId);
    setSubmissions(nextSubs);
    saveItem(STORAGE_KEYS.SUBMISSIONS, nextSubs);
    if (isSupabaseConfigured) {
      deleteSubmissionFromSupabase(subId).catch((e) => console.warn('Supabase sub delete note:', e));
    }
  };

  const addQuickSubmission = (submission: Omit<SubmissionItem, 'id' | 'submittedAt' | 'status'>) => {
    const newSub: SubmissionItem = {
      ...submission,
      id: `sub-${Date.now()}`,
      submittedAt: new Date().toLocaleString(),
      status: 'pending',
    };
    const updated = [newSub, ...submissions];
    setSubmissions(updated);
    saveItem(STORAGE_KEYS.SUBMISSIONS, updated);
    if (isSupabaseConfigured) {
      saveSubmissionToSupabase(newSub).catch((e) => console.warn('Supabase quick sub note:', e));
    }
    return newSub;
  };

  const postQuest = (questData: Omit<QuestItem, 'id' | 'createdAt' | 'status'>) => {
    const newQuest: QuestItem = {
      ...questData,
      id: `quest-${Date.now()}`,
      status: 'open',
      createdAt: new Date().toISOString().split('T')[0],
    };
    const updated = [newQuest, ...quests];
    setQuests(updated);
    saveItem(STORAGE_KEYS.QUESTS, updated);
    if (isSupabaseConfigured) {
      saveQuestToSupabase(newQuest).catch((e) => console.warn('Supabase quest save note:', e));
    }
    return newQuest;
  };

  const updateQuest = (questId: string, patch: Partial<QuestItem>) => {
    const updated = quests.map((q) => (q.id === questId ? { ...q, ...patch } : q));
    setQuests(updated);
    saveItem(STORAGE_KEYS.QUESTS, updated);
    const target = updated.find((q) => q.id === questId);
    if (target && isSupabaseConfigured) {
      saveQuestToSupabase(target).catch((e) => console.warn('Supabase quest update note:', e));
    }
  };

  const deleteQuest = (questId: string) => {
    addTombstone(questId);
    const updated = quests.filter((q) => q.id !== questId);
    setQuests(updated);
    saveItem(STORAGE_KEYS.QUESTS, updated);
    if (isSupabaseConfigured) {
      deleteQuestFromSupabase(questId).catch((e) => console.warn('Supabase quest delete note:', e));
    }
  };

  const applyForQuest = (questId: string, teamName: string) => {
    const updated = quests.map((q) =>
      q.id === questId ? { ...q, status: 'in-progress' as const, acceptedTeam: teamName } : q
    );
    setQuests(updated);
    saveItem(STORAGE_KEYS.QUESTS, updated);
    const target = updated.find((q) => q.id === questId);
    if (target && isSupabaseConfigured) {
      saveQuestToSupabase(target).catch((e) => console.warn('Supabase quest apply note:', e));
    }
  };

  const assignTask = (taskData: Omit<TaskItem, 'id' | 'status'>) => {
    const newTask: TaskItem = {
      ...taskData,
      id: `task-${Date.now()}`,
      status: 'pending',
    };
    const updated = [newTask, ...tasks];
    setTasks(updated);
    saveItem(STORAGE_KEYS.TASKS, updated);
    if (isSupabaseConfigured) {
      saveTaskToSupabase(newTask).catch((e) => console.warn('Supabase task assign note:', e));
    }
    return newTask;
  };

  const updateTask = (taskId: string, patch: Partial<TaskItem>) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t));
    setTasks(updated);
    saveItem(STORAGE_KEYS.TASKS, updated);
    const target = updated.find((t) => t.id === taskId);
    if (target && isSupabaseConfigured) {
      saveTaskToSupabase(target).catch((e) => console.warn('Supabase task update note:', e));
    }
  };

  const deleteTask = (taskId: string) => {
    addTombstone(taskId);
    const updated = tasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    saveItem(STORAGE_KEYS.TASKS, updated);
    if (isSupabaseConfigured) {
      deleteTaskFromSupabase(taskId).catch((e) => console.warn('Supabase task delete note:', e));
    }
  };

  const submitTaskVideo = (taskId: string, videoUrl: string) => {
    const updated = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: 'submitted' as const,
            submissionVideoUrl: videoUrl,
            submittedAt: new Date().toLocaleString(),
          }
        : t
    );
    setTasks(updated);
    saveItem(STORAGE_KEYS.TASKS, updated);
    const target = updated.find((t) => t.id === taskId);
    if (target && isSupabaseConfigured) {
      saveTaskToSupabase(target).catch((e) => console.warn('Supabase task submit note:', e));
    }
  };

  const createTeam = (
    teamData: Omit<TeamItem, 'id'>,
    assignedMemberIds: string[] = [],
    leadStudentId?: string
  ) => {
    const uniqueMemberIds = Array.from(
      new Set([
        ...(leadStudentId ? [leadStudentId] : []),
        ...assignedMemberIds,
      ])
    ).filter(Boolean);

    const assignedStudents = uniqueMemberIds
      .map((id) => batches.find((b) => b.id === id))
      .filter((s): s is BatchMember => Boolean(s));

    const existingRoster = teamData.members || [];
    const mergedMembers = [...existingRoster];
    assignedStudents.forEach((student) => {
      const alreadyInRoster = mergedMembers.some(
        (m) => m.id === student.id || (student.rollNo && m.rollNo === student.rollNo)
      );
      if (!alreadyInRoster) {
        mergedMembers.push({
          id: student.id,
          name: student.name,
          rollNo: student.rollNo,
          email: student.email,
          role: student.id === leadStudentId ? 'Team Lead' : 'Student',
          attendance: 100,
        });
      }
    });

    const newTeam: TeamItem = {
      ...teamData,
      members: mergedMembers,
      membersCount: mergedMembers.length,
      id: `team-${Date.now()}`,
    };

    const assignedRollNos = new Set(assignedStudents.map((s) => s.rollNo).filter(Boolean));
    const assignedIdSet = new Set(uniqueMemberIds);

    // Remove newly assigned students from any previous teams atomically
    const cleanedExistingTeams = teams.map((t) => {
      const filtered = t.members.filter(
        (m) => !assignedIdSet.has(m.id) && !assignedRollNos.has(m.rollNo)
      );
      if (filtered.length !== t.members.length) {
        const nextOther = {
          ...t,
          members: filtered,
          membersCount: filtered.length,
        };
        if (isSupabaseConfigured) {
          saveTeamToSupabase(nextOther).catch((e) => console.warn('Supabase team sync note:', e));
        }
        return nextOther;
      }
      return t;
    });

    const updatedTeams = [...cleanedExistingTeams, newTeam];
    setTeams(updatedTeams);
    saveItem(STORAGE_KEYS.TEAMS, updatedTeams);
    if (isSupabaseConfigured) {
      saveTeamToSupabase(newTeam).catch((e) => console.warn('Supabase team save note:', e));
    }

    if (assignedIdSet.size > 0) {
      const updatedBatches = batches.map((b) => {
        if (!assignedIdSet.has(b.id)) return b;
        const isLead = b.id === leadStudentId;
        return {
          ...b,
          teamName: newTeam.name,
          isTeamLead: isLead,
          role: (isLead ? 'Team Lead' : 'Student') as 'Team Lead' | 'Student',
        };
      });
      setBatches(updatedBatches);
      saveItem(STORAGE_KEYS.BATCHES, updatedBatches);
      if (isSupabaseConfigured) {
        updatedBatches
          .filter((b) => assignedIdSet.has(b.id))
          .forEach((student) => {
            saveStudentToSupabase(student).catch((e) => console.warn('Supabase student team sync note:', e));
          });
      }
    }

    return newTeam;
  };

  const updateTeam = (teamId: string, patch: Partial<TeamItem>) => {
    const updated = teams.map((t) => (t.id === teamId ? { ...t, ...patch } : t));
    setTeams(updated);
    saveItem(STORAGE_KEYS.TEAMS, updated);
    const target = updated.find((t) => t.id === teamId);
    if (target && isSupabaseConfigured) {
      saveTeamToSupabase(target).catch((e) => console.warn('Supabase team update note:', e));
    }
  };

  const deleteTeam = (teamId: string) => {
    addTombstone(teamId);
    const updated = teams.filter((t) => t.id !== teamId);
    setTeams(updated);
    saveItem(STORAGE_KEYS.TEAMS, updated);
    if (isSupabaseConfigured) {
      deleteTeamFromSupabase(teamId).catch((e) => console.warn('Supabase team delete note:', e));
    }
  };

  const updateTeamColor = (teamId: string, colorTheme: TeamItem['colorTheme']) => {
    const updated = teams.map((t) => (t.id === teamId ? { ...t, colorTheme } : t));
    setTeams(updated);
    saveItem(STORAGE_KEYS.TEAMS, updated);
    const target = updated.find((t) => t.id === teamId);
    if (target && isSupabaseConfigured) {
      saveTeamToSupabase(target).catch((e) => console.warn('Supabase team color note:', e));
    }

    if (user.teamId === teamId) {
      const updatedUser = { ...user, teamColor: colorTheme };
      setUser(updatedUser);
      saveItem(STORAGE_KEYS.USER, updatedUser);
    }
  };

  const markAttendance = (teamId: string, memberId: string, attendancePercent: number) => {
    const updated = teams.map((t) => {
      if (t.id !== teamId) return t;
      return {
        ...t,
        members: t.members.map((m) =>
          m.id === memberId ? { ...m, attendance: attendancePercent } : m
        ),
      };
    });
    setTeams(updated);
    saveItem(STORAGE_KEYS.TEAMS, updated);
    const target = updated.find((t) => t.id === teamId);
    if (target && isSupabaseConfigured) {
      saveTeamToSupabase(target).catch((e) => console.warn('Supabase attendance note:', e));
    }
  };

  const addProject = (projectData: Omit<ProjectItem, 'id'>) => {
    const newProj: ProjectItem = {
      ...projectData,
      id: `proj-${Date.now()}`,
      status: projectData.status || 'approved',
      isVisible: projectData.isVisible !== undefined ? projectData.isVisible : true,
    };
    const updated = [newProj, ...projects];
    setProjects(updated);
    saveItem(STORAGE_KEYS.PROJECTS, updated);
    if (isSupabaseConfigured) {
      saveProjectToSupabase(newProj).catch((e) => console.warn('Supabase project save note:', e));
    }
    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newProj),
    }).catch(() => {});
    return newProj;
  };

  const toggleProjectVisibility = (id: string) => {
    const updated = projects.map((p) => {
      if (p.id !== id) return p;
      const current = p.isVisible !== undefined ? p.isVisible : p.status === 'approved';
      return { ...p, isVisible: !current };
    });
    setProjects(updated);
    saveItem(STORAGE_KEYS.PROJECTS, updated);
    const target = updated.find((p) => p.id === id);
    if (target) {
      if (isSupabaseConfigured) {
        saveProjectToSupabase(target).catch((e) => console.warn('Supabase project toggle note:', e));
      }
      fetch('/api/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target),
      }).catch(() => {});
    }
  };

  const updateProject = (id: string, data: Partial<ProjectItem>) => {
    const updated = projects.map((p) => (p.id === id ? { ...p, ...data } : p));
    setProjects(updated);
    saveItem(STORAGE_KEYS.PROJECTS, updated);
    const target = updated.find((p) => p.id === id);
    if (target) {
      if (isSupabaseConfigured) {
        saveProjectToSupabase(target).catch((e) => console.warn('Supabase project update note:', e));
      }
      fetch('/api/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target),
      }).catch(() => {});
    }
  };

  const deleteProject = (id: string) => {
    addTombstone(id);
    const updated = projects.filter((p) => p.id !== id);
    setProjects(updated);
    saveItem(STORAGE_KEYS.PROJECTS, updated);
    if (isSupabaseConfigured) {
      deleteProjectFromSupabase(id).catch((e) => console.warn('Supabase project delete note:', e));
    }
    fetch(`/api/projects?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const toggleNewsVisibility = (id: string) => {
    const updated = news.map((n) => {
      if (n.id !== id) return n;
      const current = n.isVisible !== undefined ? n.isVisible : n.status === 'approved';
      return { ...n, isVisible: !current };
    });
    setNews(updated);
    saveItem(STORAGE_KEYS.NEWS, updated);
    const target = updated.find((n) => n.id === id);
    if (target && isSupabaseConfigured) {
      saveNewsToSupabase(target).catch((e) => console.warn('Supabase news toggle note:', e));
    }
  };

  const toggleBlogVisibility = (id: string) => {
    const updated = blogs.map((b) => {
      if (b.id !== id) return b;
      const current = b.isVisible !== undefined ? b.isVisible : b.status === 'approved';
      return { ...b, isVisible: !current };
    });
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    const target = updated.find((b) => b.id === id);
    if (target && isSupabaseConfigured) {
      saveBlogToSupabase(target).catch((e) => console.warn('Supabase blog toggle note:', e));
    }
  };

  const addBlog = (blogData: Omit<BlogItem, 'id' | 'slug' | 'views'>) => {
    const newBlog: BlogItem = {
      ...blogData,
      id: `blog-${Date.now()}`,
      slug: blogData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      views: 0,
      isVisible: true,
    };
    const updated = [newBlog, ...blogs];
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    if (isSupabaseConfigured) {
      saveBlogToSupabase(newBlog).catch((e) => console.warn('Supabase blog save note:', e));
    }
    return newBlog;
  };

  const updateBlog = (id: string, data: Partial<BlogItem>) => {
    const updated = blogs.map((b) => (b.id === id ? { ...b, ...data } : b));
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    const target = updated.find((b) => b.id === id);
    if (target && isSupabaseConfigured) {
      saveBlogToSupabase(target).catch((e) => console.warn('Supabase blog update note:', e));
    }
  };

  const deleteBlog = (id: string) => {
    addTombstone(id);
    const updated = blogs.filter((b) => b.id !== id);
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    if (isSupabaseConfigured) {
      deleteBlogFromSupabase(id).catch((e) => console.warn('Supabase blog delete note:', e));
    }
  };

  const incrementBlogViews = (idOrSlug: string) => {
    const updated = blogs.map((b) => {
      if (b.id === idOrSlug || b.slug === idOrSlug) {
        return { ...b, views: (b.views || 0) + 1 };
      }
      return b;
    });
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    const target = updated.find((b) => b.id === idOrSlug || b.slug === idOrSlug);
    if (target && isSupabaseConfigured) {
      saveBlogToSupabase(target).catch((e) => console.warn('Supabase blog view note:', e));
    }
  };

  const toggleBlogLike = (idOrSlug: string) => {
    let nextLikes = 0;
    const updated = blogs.map((b) => {
      if (b.id === idOrSlug || b.slug === idOrSlug) {
        nextLikes = (b.likes || 0) + 1;
        return { ...b, likes: nextLikes };
      }
      return b;
    });
    setBlogs(updated);
    saveItem(STORAGE_KEYS.BLOGS, updated);
    const target = updated.find((b) => b.id === idOrSlug || b.slug === idOrSlug);
    if (target && isSupabaseConfigured) {
      saveBlogToSupabase(target).catch((e) => console.warn('Supabase blog like note:', e));
    }
    return nextLikes;
  };

  const addNews = (newsData: Omit<NewsItem, 'id' | 'likes'>) => {
    const newItem: NewsItem = {
      ...newsData,
      id: `news-${Date.now()}`,
      likes: 0,
      isVisible: true,
    };
    const updated = [newItem, ...news];
    setNews(updated);
    saveItem(STORAGE_KEYS.NEWS, updated);
    if (isSupabaseConfigured) {
      saveNewsToSupabase(newItem).catch((e) => console.warn('Supabase news save note:', e));
    }
    return newItem;
  };

  const updateNews = (id: string, data: Partial<NewsItem>) => {
    const updated = news.map((n) => (n.id === id ? { ...n, ...data } : n));
    setNews(updated);
    saveItem(STORAGE_KEYS.NEWS, updated);
    const target = updated.find((n) => n.id === id);
    if (target && isSupabaseConfigured) {
      saveNewsToSupabase(target).catch((e) => console.warn('Supabase news update note:', e));
    }
  };

  const deleteNews = (id: string) => {
    addTombstone(id);
    const updated = news.filter((n) => n.id !== id);
    setNews(updated);
    saveItem(STORAGE_KEYS.NEWS, updated);
    if (isSupabaseConfigured) {
      deleteNewsFromSupabase(id).catch((e) => console.warn('Supabase news delete note:', e));
    }
  };

  const addStudentToCRM = (student: Partial<BatchMember>) => {
    const isLead = student.role === 'Team Lead' || !!student.isTeamLead;
    const role = student.role || (isLead ? 'Team Lead' : 'Student');
    const teamName = student.teamName?.trim() || 'Unassigned';

    const newMember: BatchMember = {
      id: student.id || `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: student.name || 'New Student',
      rollNo: student.rollNo || `2300290100${Math.floor(100 + Math.random() * 900)}`,
      email: student.email || `${(student.name || 'student').toLowerCase().replace(/\s+/g, '.')}@kiet.edu`,
      phone: student.phone || undefined,
      domain: student.domain || 'IoT & Embedded Systems',
      year: student.year || '3rd Year',
      branch: student.branch || 'ECE',
      batchYear: (student.batchYear as string) || '2026',
      teamName,
      isTeamLead: isLead,
      role,
      photoUrl: student.photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name || 'Student')}&background=2563EB&color=fff&size=128`,
      skills: student.skills && student.skills.length > 0 ? student.skills : ['IoT', 'Microcontrollers', 'C++'],
      github: student.github || undefined,
      linkedin: student.linkedin || undefined,
      status: 'active',
      tempPassword: student.tempPassword || `SCL@${Math.floor(1000 + Math.random() * 9000)}`,
      passwordResetRequired: true,
    };
    const updated = [newMember, ...batches];
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    if (isSupabaseConfigured) {
      saveStudentToSupabase(newMember).catch((e) => console.warn('Supabase sync note:', e));
    }
    return newMember;
  };

  const addStudentsBulk = (newStudents: Partial<BatchMember>[]) => {
    const createdMembers: BatchMember[] = newStudents.map((s, idx) => {
      const isLead = s.role === 'Team Lead' || !!s.isTeamLead;
      const role = s.role || (isLead ? 'Team Lead' : 'Student');
      const teamName = s.teamName?.trim() || 'Unassigned';
      return {
        id: s.id || `mem-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        name: s.name || `Student ${idx + 1}`,
        rollNo: s.rollNo || `2300290100${Math.floor(100 + Math.random() * 900)}`,
        email: s.email || `${(s.name || 'student').toLowerCase().replace(/\s+/g, '.')}@kiet.edu`,
        phone: s.phone || undefined,
        domain: s.domain || 'IoT & Embedded Systems',
        year: s.year || '3rd Year',
        branch: s.branch || 'CSE',
        batchYear: (s.batchYear as string) || (batchInfos[0]?.year || 'Cream Layer I'),
        teamName,
        isTeamLead: isLead,
        role,
        photoUrl: s.photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name || 'Student')}&background=2563EB&color=fff&size=128`,
        skills: s.skills && s.skills.length > 0 ? s.skills : ['IoT', 'Python', 'Embedded C'],
        github: s.github || undefined,
        linkedin: s.linkedin || undefined,
        status: 'active',
        tempPassword: `SCL@${Math.floor(1000 + Math.random() * 9000)}`,
        passwordResetRequired: true,
      };
    });

    const updated = [...createdMembers, ...batches];
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    if (isSupabaseConfigured) {
      createdMembers.forEach((m) => {
        saveStudentToSupabase(m).catch((e) => console.warn('Supabase sync note:', e));
      });
    }
    return createdMembers;
  };

  const updateStudentRole = (memberId: string, newRole: 'Student' | 'Team Lead' | 'Mentor' | 'Faculty') => {
    const isLead = newRole === 'Team Lead';
    const updatedBatches = batches.map((b) =>
      b.id === memberId
        ? {
            ...b,
            role: newRole,
            isTeamLead: isLead,
          }
        : b
    );
    setBatches(updatedBatches);
    saveItem(STORAGE_KEYS.BATCHES, updatedBatches);

    // Also update teams if member is in a team
    const targetMember = batches.find((b) => b.id === memberId);
    if (targetMember) {
      if (isSupabaseConfigured) {
        const updatedTarget = updatedBatches.find((b) => b.id === memberId);
        if (updatedTarget) saveStudentToSupabase(updatedTarget).catch((e) => console.warn('Supabase role sync note:', e));
      }

      if (targetMember.teamName && targetMember.teamName !== 'Unassigned') {
        const updatedTeams = teams.map((t) => {
          if (t.name === targetMember.teamName) {
            const nextT = isLead
              ? {
                  ...t,
                  teamLead: {
                    id: targetMember.id,
                    name: targetMember.name,
                    email: targetMember.email,
                    rollNo: targetMember.rollNo,
                  },
                  members: t.members.map((m) =>
                    m.id === memberId || m.rollNo === targetMember.rollNo
                      ? { ...m, role: 'Team Lead' }
                      : m
                  ),
                }
              : {
                  ...t,
                  members: t.members.map((m) =>
                    m.id === memberId || m.rollNo === targetMember.rollNo
                      ? { ...m, role: newRole }
                      : m
                  ),
                };
            if (isSupabaseConfigured) saveTeamToSupabase(nextT).catch((e) => console.warn('Supabase team sync note:', e));
            return nextT;
          }
          return t;
        });
        setTeams(updatedTeams);
        saveItem(STORAGE_KEYS.TEAMS, updatedTeams);
      }
    }
  };

  const assignStudentsToTeam = (memberIds: string[], teamName: string, leadId?: string) => {
    const uniqueIds = Array.from(new Set(memberIds)).filter(Boolean);
    if (uniqueIds.length === 0) return;

    const targetStudents = uniqueIds
      .map((id) => batches.find((b) => b.id === id))
      .filter((s): s is BatchMember => Boolean(s));
    if (targetStudents.length === 0) return;

    const idSet = new Set(targetStudents.map((s) => s.id));
    const rollSet = new Set(targetStudents.map((s) => s.rollNo).filter(Boolean));

    const updatedBatches = batches.map((b) => {
      if (idSet.has(b.id)) {
        const isLead = leadId ? b.id === leadId : false;
        return {
          ...b,
          teamName,
          isTeamLead: isLead,
          role: (isLead ? 'Team Lead' : 'Student') as 'Student' | 'Team Lead',
        };
      }
      if (leadId && b.teamName === teamName && (b.isTeamLead || b.role === 'Team Lead')) {
        return {
          ...b,
          isTeamLead: false,
          role: 'Student' as const,
        };
      }
      return b;
    });
    setBatches(updatedBatches);
    saveItem(STORAGE_KEYS.BATCHES, updatedBatches);

    if (isSupabaseConfigured) {
      updatedBatches
        .filter((b) => idSet.has(b.id))
        .forEach((student) => {
          saveStudentToSupabase(student).catch((e) => console.warn('Supabase student team sync note:', e));
        });
    }

    const leadStudent = leadId ? targetStudents.find((s) => s.id === leadId) : undefined;

    const updatedTeams = teams.map((t) => {
      const cleanedMembers = t.members.filter(
        (m) => !idSet.has(m.id) && !rollSet.has(m.rollNo)
      );

      if (t.name === teamName) {
        const newRosterMembers = targetStudents.map((s) => ({
          id: s.id,
          name: s.name,
          rollNo: s.rollNo,
          email: s.email,
          role: (leadId && s.id === leadId ? 'Team Lead' : 'Student') as 'Student' | 'Team Lead',
          attendance: 100,
        }));
        const demotedPreviousLead = leadStudent
          ? cleanedMembers.map((m) =>
              m.role === 'Team Lead' ? { ...m, role: 'Student' } : m
            )
          : cleanedMembers;
        const newMembers = [...demotedPreviousLead, ...newRosterMembers];
        const nextTeam: TeamItem = {
          ...t,
          membersCount: newMembers.length,
          members: newMembers,
          teamLead: leadStudent
            ? {
                id: leadStudent.id,
                name: leadStudent.name,
                email: leadStudent.email,
                rollNo: leadStudent.rollNo,
              }
            : t.teamLead,
        };
        if (isSupabaseConfigured) {
          saveTeamToSupabase(nextTeam).catch((e) => console.warn('Supabase team sync note:', e));
        }
        return nextTeam;
      }

      const nextOther: TeamItem = {
        ...t,
        membersCount: cleanedMembers.length,
        members: cleanedMembers,
      };
      if (cleanedMembers.length !== t.members.length && isSupabaseConfigured) {
        saveTeamToSupabase(nextOther).catch((e) => console.warn('Supabase team sync note:', e));
      }
      return nextOther;
    });

    setTeams(updatedTeams);
    saveItem(STORAGE_KEYS.TEAMS, updatedTeams);
  };

  const assignStudentToTeam = (memberId: string, teamName: string, isLead: boolean = false) => {
    assignStudentsToTeam([memberId], teamName, isLead ? memberId : undefined);
  };

  const removeStudentFromTeam = (memberId: string) => {
    const updatedBatches = batches.map((b) =>
      b.id === memberId
        ? {
            ...b,
            teamName: 'Unassigned',
            isTeamLead: false,
            role: 'Student' as const,
          }
        : b
    );
    setBatches(updatedBatches);
    saveItem(STORAGE_KEYS.BATCHES, updatedBatches);

    const updatedStudent = updatedBatches.find((b) => b.id === memberId);
    if (updatedStudent && isSupabaseConfigured) {
      saveStudentToSupabase(updatedStudent).catch((e) => console.warn('Supabase student unassign note:', e));
    }

    // Remove from team roster
    const updatedTeams = teams.map((t) => {
      const filtered = t.members.filter((m) => m.id !== memberId);
      const nextT = {
        ...t,
        members: filtered,
        membersCount: filtered.length,
      };
      if (filtered.length !== t.members.length && isSupabaseConfigured) {
        saveTeamToSupabase(nextT).catch((e) => console.warn('Supabase team unassign note:', e));
      }
      return nextT;
    });
    setTeams(updatedTeams);
    saveItem(STORAGE_KEYS.TEAMS, updatedTeams);
  };

  const assignStudentsToBatch = (studentIds: string[], targetBatchYear: string) => {
    const updated = batches.map((b) =>
      studentIds.includes(b.id) ? { ...b, batchYear: targetBatchYear } : b
    );
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    if (isSupabaseConfigured) {
      updated
        .filter((b) => studentIds.includes(b.id))
        .forEach((s) => {
          saveStudentToSupabase(s).catch((e) => console.warn('Supabase student sync note:', e));
        });
    }
  };

  const addBatchFile = (
    batchId: string,
    file: { name: string; type: 'excel' | 'pdf'; size?: string; rowCount?: number }
  ) => {
    const updated = batchInfos.map((b) => {
      if (b.id !== batchId) return b;
      const existing = b.uploadedFiles || [];
      return {
        ...b,
        uploadedFiles: [
          ...existing,
          {
            ...file,
            uploadedAt: new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          },
        ],
      };
    });
    setBatchInfos(updated);
    saveItem(STORAGE_KEYS.BATCH_INFOS, updated);
    const target = updated.find((b) => b.id === batchId);
    if (target && isSupabaseConfigured) {
      saveBatchToSupabase(target).catch((e) => console.warn('Supabase batch file note:', e));
    }
  };

  const assignBatchMentor = (batchId: string, mentorLead: string) => {
    const updated = batchInfos.map((b) => (b.id === batchId ? { ...b, mentorLead } : b));
    setBatchInfos(updated);
    saveItem(STORAGE_KEYS.BATCH_INFOS, updated);
    const target = updated.find((b) => b.id === batchId);
    if (target && isSupabaseConfigured) {
      saveBatchToSupabase(target).catch((e) => console.warn('Supabase mentor update note:', e));
    }
  };

  const resetStudentPassword = (memberId: string) => {
    const newTemp = `SCL@${Math.floor(1000 + Math.random() * 9000)}`;
    const updated = batches.map((b) =>
      b.id === memberId ? { ...b, tempPassword: newTemp, passwordResetRequired: true } : b
    );
    setBatches(updated);
    saveItem(STORAGE_KEYS.BATCHES, updated);
    return newTemp;
  };

  const addBatch = (batchData: Omit<BatchInfo, 'id'>) => {
    const newBatch: BatchInfo = {
      ...batchData,
      id: `batch-${batchData.year || Date.now()}`,
    };
    const updated = [newBatch, ...batchInfos];
    setBatchInfos(updated);
    saveItem(STORAGE_KEYS.BATCH_INFOS, updated);
    if (isSupabaseConfigured) {
      saveBatchToSupabase(newBatch).catch((e) => console.warn('Supabase batch save note:', e));
    }
    return newBatch;
  };

  const updateBatch = (id: string, patch: Partial<BatchInfo>) => {
    const updated = batchInfos.map((b) => (b.id === id ? { ...b, ...patch } : b));
    setBatchInfos(updated);
    saveItem(STORAGE_KEYS.BATCH_INFOS, updated);
    const target = updated.find((b) => b.id === id);
    if (target && isSupabaseConfigured) {
      saveBatchToSupabase(target).catch((e) => console.warn('Supabase batch update note:', e));
    }
  };

  const deleteBatch = (id: string) => {
    addTombstone(id);
    const updated = batchInfos.filter((b) => b.id !== id);
    setBatchInfos(updated);
    saveItem(STORAGE_KEYS.BATCH_INFOS, updated);
    if (isSupabaseConfigured) {
      deleteBatchFromSupabase(id).catch((e) => console.warn('Supabase batch delete note:', e));
    }
  };

  const addFaculty = async (facultyData: Omit<LabInnovator, 'id'>) => {
    const newFac: LabInnovator = {
      ...facultyData,
      id: `fac-${Date.now()}`,
    };
    const prev = innovators;
    const updated = [...innovators, newFac];
    setInnovators(updated);
    saveItem(STORAGE_KEYS.INNOVATORS, updated);
    if (isSupabaseConfigured) {
      try {
        await saveFacultyToSupabase(newFac);
      } catch (err) {
        setInnovators(prev);
        saveItem(STORAGE_KEYS.INNOVATORS, prev);
        throw err;
      }
    }
    return newFac;
  };

  const updateFaculty = async (id: string, patch: Partial<LabInnovator>) => {
    const prev = innovators;
    const updated = innovators.map((f) => (f.id === id ? { ...f, ...patch } : f));
    setInnovators(updated);
    saveItem(STORAGE_KEYS.INNOVATORS, updated);
    const target = updated.find((f) => f.id === id);
    if (target && isSupabaseConfigured) {
      try {
        await saveFacultyToSupabase(target);
      } catch (err) {
        setInnovators(prev);
        saveItem(STORAGE_KEYS.INNOVATORS, prev);
        throw err;
      }
    }
  };

  const deleteFaculty = async (id: string) => {
    const prev = innovators;
    const updated = innovators.filter((f) => f.id !== id);
    setInnovators(updated);
    saveItem(STORAGE_KEYS.INNOVATORS, updated);
    if (isSupabaseConfigured) {
      try {
        await deleteFacultyFromSupabase(id);
        addTombstone(id);
      } catch (err) {
        setInnovators(prev);
        saveItem(STORAGE_KEYS.INNOVATORS, prev);
        throw err;
      }
    } else {
      addTombstone(id);
    }
  };

  const toggleFacultyHead = async (id: string) => {
    const prev = innovators;
    const updated = innovators.map((f) => (f.id === id ? { ...f, isHead: !f.isHead } : f));
    setInnovators(updated);
    saveItem(STORAGE_KEYS.INNOVATORS, updated);
    const target = updated.find((f) => f.id === id);
    if (target && isSupabaseConfigured) {
      try {
        await saveFacultyToSupabase(target);
      } catch (err) {
        setInnovators(prev);
        saveItem(STORAGE_KEYS.INNOVATORS, prev);
        throw err;
      }
    }
    return target?.isHead;
  };

  const updateContactSettings = async (settings: Partial<ContactSettings>) => {
    const updated: ContactSettings = { ...contactSettings, ...settings };
    setContactSettings(updated);
    saveItem(STORAGE_KEYS.SETTINGS, updated);
    if (isSupabaseConfigured) {
      try {
        await saveSettingsToSupabase(updated);
      } catch (err) {
        console.error('Failed to sync settings to Supabase:', err);
      }
    }
  };

  // ── Network Locations CRUD (Public-safe metadata) ─────────────────────────
  const addNetworkLocation = async (
    locData: Omit<NetworkLocation, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const now = new Date().toISOString();
    const newLoc: NetworkLocation = {
      ...locData,
      id: `netloc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: now,
      updatedAt: now,
    };
    const prev = networkLocations;
    const updated = [newLoc, ...networkLocations];
    setNetworkLocations(updated);
    saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, updated);
    if (isSupabaseConfigured) {
      try {
        await saveNetworkLocationToSupabase(newLoc);
      } catch (err) {
        setNetworkLocations(prev);
        saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, prev);
        throw err;
      }
    }
    return newLoc;
  };

  const addNetworkLocationsBulk = async (
    items: Omit<NetworkLocation, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => {
    const now = new Date().toISOString();
    const created: NetworkLocation[] = items.map((locData, idx) => ({
      ...locData,
      id: `netloc-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      createdAt: now,
      updatedAt: now,
    }));
    const prev = networkLocations;
    const updated = [...created, ...networkLocations];
    setNetworkLocations(updated);
    saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, updated);
    if (isSupabaseConfigured) {
      try {
        await Promise.all(created.map((loc) => saveNetworkLocationToSupabase(loc)));
      } catch (err) {
        setNetworkLocations(prev);
        saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, prev);
        throw err;
      }
    }
    return created;
  };

  const updateNetworkLocation = async (id: string, patch: Partial<NetworkLocation>) => {
    const now = new Date().toISOString();
    const prev = networkLocations;
    const updated = networkLocations.map((l) =>
      l.id === id ? { ...l, ...patch, updatedAt: now } : l
    );
    setNetworkLocations(updated);
    saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, updated);
    const target = updated.find((l) => l.id === id);
    if (target && isSupabaseConfigured) {
      try {
        await saveNetworkLocationToSupabase(target);
      } catch (err) {
        setNetworkLocations(prev);
        saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, prev);
        throw err;
      }
    }
  };

  const deleteNetworkLocation = async (id: string) => {
    const prev = networkLocations;
    const updated = networkLocations.filter((l) => l.id !== id);
    setNetworkLocations(updated);
    saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, updated);
    if (isSupabaseConfigured) {
      try {
        await deleteNetworkLocationFromSupabase(id);
        addTombstone(id);
      } catch (err) {
        setNetworkLocations(prev);
        saveItem(STORAGE_KEYS.NETWORK_LOCATIONS, prev);
        throw err;
      }
    } else {
      addTombstone(id);
    }
  };

  const toggleNetworkLocationActive = async (id: string) => {
    const target = networkLocations.find((l) => l.id === id);
    if (!target) return false;
    const nextActive = !target.isActive;
    await updateNetworkLocation(id, { isActive: nextActive });
    return nextActive;
  };

  // Submit Network Credentials (write-only from public shareable page + local mirror)
  const submitNetworkCredential = async (
    credData: Omit<NetworkCredential, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ) => {
    const now = new Date().toISOString();
    const newCred: NetworkCredential = {
      ...credData,
      id: `netcred-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    // Update local mirror safely for offline/local-dev parity
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.NETWORK_CREDENTIALS);
        const existing: NetworkCredential[] = raw ? JSON.parse(raw) : [];
        localStorage.setItem(
          STORAGE_KEYS.NETWORK_CREDENTIALS,
          JSON.stringify([newCred, ...(Array.isArray(existing) ? existing : [])])
        );
      } catch {
        // ignore quota
      }
    }

    if (isSupabaseConfigured) {
      await saveNetworkCredentialToSupabase(newCred);
    }
    return newCred;
  };

  return {
    mounted,
    innovators,
    projects,
    news,
    blogs,
    batches,
    batchInfos,
    gallery,
    quests,
    teams,
    tasks,
    submissions,
    contactSettings,
    networkLocations,
    updateContactSettings,
    addNetworkLocation,
    addNetworkLocationsBulk,
    updateNetworkLocation,
    deleteNetworkLocation,
    toggleNetworkLocationActive,
    submitNetworkCredential,
    user,
    setUser: updateUser,
    switchUser,
    addProject,
    toggleProjectVisibility,
    updateProject,
    deleteProject,
    addBlog,
    updateBlog,
    deleteBlog,
    toggleBlogVisibility,
    incrementBlogViews,
    toggleBlogLike,
    addNews,
    updateNews,
    deleteNews,
    toggleNewsVisibility,
    addStudentToCRM,
    addStudentsBulk,
    updateStudentRole,
    assignStudentToTeam,
    assignStudentsToTeam,
    removeStudentFromTeam,
    assignStudentsToBatch,
    addBatchFile,
    assignBatchMentor,
    resetStudentPassword,
    addBatch,
    updateBatch,
    deleteBatch,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    toggleFacultyHead,
    addIntern,
    updateIntern,
    deleteIntern,
    bulkAddInterns,
    approveSubmission,
    rejectSubmission,
    deleteSubmission,
    addQuickSubmission,
    postQuest,
    updateQuest,
    deleteQuest,
    applyForQuest,
    assignTask,
    updateTask,
    deleteTask,
    submitTaskVideo,
    createTeam,
    updateTeam,
    deleteTeam,
    updateTeamColor,
    markAttendance,
  };
}

/**
 * Admin-only hook for viewing & managing submitted network credentials.
 * Kept separate from usePortalStore so saved passwords are never subscribed
 * on public pages.
 */
export function useAdminNetworkCredentials() {
  const [credentials, setCredentials] = useState<NetworkCredential[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.NETWORK_CREDENTIALS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCredentials(parsed.filter((c: NetworkCredential) => !isTombstoned(c.id)));
        }
      }
    } catch {
      // ignore local parse errors
    }

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const unsub = subscribeToNetworkCredentials((SupabaseCreds) => {
      if (!mounted) return;
      const clean = SupabaseCreds
        .filter((c) => {
          if (isTombstoned(c.id)) {
            deleteNetworkCredentialFromSupabase(c.id).catch(() => {});
            return false;
          }
          return true;
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      setCredentials(clean);
      try {
        localStorage.setItem(STORAGE_KEYS.NETWORK_CREDENTIALS, JSON.stringify(clean));
      } catch {
        // ignore quota
      }
      setLoading(false);
    });

    const fallbackTimer = setTimeout(() => {
      if (mounted) setLoading(false);
    }, 1500);

    return () => {
      mounted = false;
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  const persistLocal = (next: NetworkCredential[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.NETWORK_CREDENTIALS, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const addCredential = async (
    credData: Omit<NetworkCredential, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ) => {
    const now = new Date().toISOString();
    const newCred: NetworkCredential = {
      ...credData,
      id: `netcred-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    const updated = [newCred, ...credentials];
    setCredentials(updated);
    persistLocal(updated);
    if (isSupabaseConfigured) {
      await saveNetworkCredentialToSupabase(newCred);
    }
    return newCred;
  };

  const updateCredential = async (id: string, patch: Partial<NetworkCredential>) => {
    const now = new Date().toISOString();
    const updated = credentials.map((c) =>
      c.id === id ? { ...c, ...patch, updatedAt: now } : c
    );
    setCredentials(updated);
    persistLocal(updated);
    const target = updated.find((c) => c.id === id);
    if (target && isSupabaseConfigured) {
      await saveNetworkCredentialToSupabase(target);
    }
  };

  const deleteCredential = async (id: string) => {
    addTombstone(id);
    const updated = credentials.filter((c) => c.id !== id);
    setCredentials(updated);
    persistLocal(updated);
    if (isSupabaseConfigured) {
      await deleteNetworkCredentialFromSupabase(id);
    }
  };

  return {
    credentials,
    loading,
    addCredential,
    updateCredential,
    deleteCredential,
  };
}
