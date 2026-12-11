'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import Modal from '@/components/shared/Modal';
import { usePortalStore, useAdminNetworkCredentials } from '@/lib/store';
import { NetworkLocation, NetworkCredential } from '@/lib/data';
import { getNetworkShareUrl, formatWifiClipboardText } from '@/lib/networkHelpers';
import {
  Wifi,
  Plus,
  Share2,
  Copy,
  Check,
  MapPin,
  Folder,
  Search,
  Eye,
  EyeOff,
  Trash2,
  Edit3,
  ExternalLink,
  CheckCircle2,
  X,
  KeyRound,
  Mail,
  MessageCircle,
  Loader2,
} from 'lucide-react';

interface LocationDraftRow {
  name: string;
  folder: string;
}

export default function AdminNetworkCredentialsPage() {
  const {
    mounted,
    networkLocations,
    addNetworkLocationsBulk,
    updateNetworkLocation,
    deleteNetworkLocation,
    toggleNetworkLocationActive,
  } = usePortalStore();

  const {
    credentials,
    loading: loadingCredentials,
    addCredential,
    updateCredential,
    deleteCredential,
  } = useAdminNetworkCredentials();

  const [activeTab, setActiveTab] = useState<'credentials' | 'locations'>('credentials');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [notification, setNotification] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  // Share Modal State (single universal link only)
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Add / Edit Location Modal State
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<NetworkLocation | null>(null);
  const [editLocName, setEditLocName] = useState('');
  const [editLocFolder, setEditLocFolder] = useState('');
  const [editLocActive, setEditLocActive] = useState(true);
  const [locationRows, setLocationRows] = useState<LocationDraftRow[]>([
    { name: '', folder: '' },
  ]);
  const [savingLocation, setSavingLocation] = useState(false);

  // Add / Edit Credential Modal State (one location at a time)
  const [credModalOpen, setCredModalOpen] = useState(false);
  const [editingCredential, setEditingCredential] = useState<NetworkCredential | null>(null);
  const [credLocationId, setCredLocationId] = useState<string>('');
  const [credNetworkName, setCredNetworkName] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [savingCredential, setSavingCredential] = useState(false);

  // Delete Confirmations
  const [deletingLocation, setDeletingLocation] = useState<NetworkLocation | null>(null);
  const [deletingCredential, setDeletingCredential] = useState<NetworkCredential | null>(null);

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const copyText = async (text: string, key: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      if (label) notify(label);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify('Unable to copy automatically — please copy manually.');
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? getNetworkShareUrl(window.location.origin)
      : '/network-credentials';

  // Stats
  const activeLocationCount = networkLocations.filter((l) => l.isActive !== false).length;
  const coveredLocationIds = useMemo(() => {
    const set = new Set<string>();
    credentials.forEach((c) => {
      (c.locationIds || []).forEach((id) => set.add(id));
    });
    return set;
  }, [credentials]);

  // Filtered Credentials
  const filteredCredentials = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return credentials.filter((c) => {
      const matchesLoc =
        locationFilter === 'all' || (c.locationIds || []).includes(locationFilter);
      const matchesSearch =
        !q ||
        c.networkName.toLowerCase().includes(q) ||
        (c.locationNames || []).some((n) => n.toLowerCase().includes(q));
      return matchesLoc && matchesSearch;
    });
  }, [credentials, searchQuery, locationFilter]);

  // Filtered Locations
  const filteredLocations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return networkLocations.filter((l) => {
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        (l.zone && l.zone.toLowerCase().includes(q))
      );
    });
  }, [networkLocations, searchQuery]);

  // Open Location Modal (Add 1, 4, 5, or as many as desired with Location + Folder)
  const openAddLocationModal = () => {
    setEditingLocation(null);
    setLocationRows([{ name: '', folder: '' }]);
    setLocationModalOpen(true);
  };

  const openEditLocationModal = (loc: NetworkLocation) => {
    setEditingLocation(loc);
    setEditLocName(loc.name);
    setEditLocFolder(loc.zone || '');
    setEditLocActive(loc.isActive !== false);
    setLocationModalOpen(true);
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLocation(true);
    try {
      if (editingLocation) {
        if (!editLocName.trim()) {
          setSavingLocation(false);
          return;
        }
        await updateNetworkLocation(editingLocation.id, {
          name: editLocName.trim(),
          zone: editLocFolder.trim(),
          isActive: editLocActive,
        });
        notify(`✓ Updated "${editLocName.trim()}" and synced to Firebase.`);
      } else {
        const validRows = locationRows.filter((r) => r.name.trim());
        if (validRows.length === 0) {
          setSavingLocation(false);
          return;
        }
        await addNetworkLocationsBulk(
          validRows.map((r) => ({
            name: r.name.trim(),
            zone: r.folder.trim(),
            description: '',
            photoUrl: '',
            isActive: true,
          }))
        );
        notify(
          `✓ Added ${validRows.length} location${validRows.length > 1 ? 's' : ''} to Firebase.`
        );
      }
      setLocationModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save location');
    } finally {
      setSavingLocation(false);
    }
  };

  // Open Credential Modal
  const openAddCredentialModal = () => {
    setEditingCredential(null);
    setCredLocationId(networkLocations[0]?.id || '');
    setCredNetworkName('');
    setCredPassword('');
    setShowModalPassword(false);
    setCredModalOpen(true);
  };

  const openEditCredentialModal = (cred: NetworkCredential) => {
    setEditingCredential(cred);
    setCredLocationId(cred.locationIds?.[0] || '');
    setCredNetworkName(cred.networkName || '');
    setCredPassword(cred.password || '');
    setShowModalPassword(false);
    setCredModalOpen(true);
  };

  const handleSaveCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credNetworkName.trim() || !credPassword.trim() || !credLocationId) {
      return;
    }
    setSavingCredential(true);
    try {
      const selectedLoc = networkLocations.find((l) => l.id === credLocationId);
      const locationNames = selectedLoc
        ? [selectedLoc.name]
        : editingCredential?.locationNames || [];

      if (editingCredential) {
        await updateCredential(editingCredential.id, {
          locationIds: [credLocationId],
          locationNames,
          networkName: credNetworkName.trim(),
          password: credPassword,
          securityType: 'WPA2/WPA3',
        });
        notify(`✓ Credentials for "${credNetworkName.trim()}" updated in Firebase.`);
      } else {
        await addCredential({
          locationIds: [credLocationId],
          locationNames,
          networkName: credNetworkName.trim(),
          password: credPassword,
          securityType: 'WPA2/WPA3',
        });
        notify(`✓ Wi-Fi credentials for "${credNetworkName.trim()}" saved to Firebase.`);
      }
      setCredModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save credentials');
    } finally {
      setSavingCredential(false);
    }
  };

  const handleConfirmDeleteLocation = async () => {
    if (!deletingLocation) return;
    const name = deletingLocation.name;
    try {
      await deleteNetworkLocation(deletingLocation.id);
      setDeletingLocation(null);
      notify(`Location "${name}" deleted from Firebase.`);
    } catch (err) {
      setDeletingLocation(null);
      notify(err instanceof Error ? err.message : 'Failed to delete location');
    }
  };

  const handleConfirmDeleteCredential = async () => {
    if (!deletingCredential) return;
    const name = deletingCredential.networkName;
    try {
      await deleteCredential(deletingCredential.id);
      setDeletingCredential(null);
      notify(`Credentials for "${name}" removed from Firebase.`);
    } catch (err) {
      setDeletingCredential(null);
      notify(err instanceof Error ? err.message : 'Failed to delete credentials');
    }
  };

  return (
    <div className="space-y-6 text-left max-w-7xl mx-auto pb-20">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] sm:text-[30px] font-black text-[#0A0A0A] tracking-tight">
              Network Credentials &amp; Locations
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {networkLocations.length} Locations
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {credentials.length} Credentials Saved
            </span>
          </div>
          <p className="text-[14px] text-[#6B7280] mt-1">
            Add locations &amp; folders, share the single collection link, and view saved Wi-Fi credentials stored in Firebase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            onClick={() => setShareModalOpen(true)}
            icon={<Share2 className="w-4 h-4 text-blue-600" />}
          >
            Share Link
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={openAddLocationModal}
            icon={<MapPin className="w-4 h-4 text-blue-600" />}
          >
            + Add Locations
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={openAddCredentialModal}
            icon={<Plus className="w-4 h-4" />}
          >
            Add Credentials
          </Button>
        </div>
      </div>

      {/* Single Universal Share Link Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-blue-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-[#0A0A0A]">
                Shareable Network Credentials Link
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Firebase Sync
              </span>
            </div>
            <p className="text-[13px] text-[#6B7280] mt-0.5">
              Send this one link to everyone — they select a location and enter the Wi-Fi name and password.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              copyText(shareUrl, 'banner-link', '✓ Shareable link copied to clipboard!')
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold transition-all shadow-xs"
          >
            {copiedId === 'banner-link' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Share Link</span>
              </>
            )}
          </button>
          <Link
            href="/network-credentials"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-slate-800 text-[13px] font-semibold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Page</span>
          </Link>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-[13px] font-medium flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notification}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4 border-[#E5E7EB]">
          <div className="text-[12px] font-semibold text-[#6B7280]">Total Locations</div>
          <div className="text-[26px] font-black text-[#0A0A0A] mt-1">{networkLocations.length}</div>
        </Card>
        <Card className="p-4 border-[#E5E7EB]">
          <div className="text-[12px] font-semibold text-blue-600">Active on Share Link</div>
          <div className="text-[26px] font-black text-blue-700 mt-1">{activeLocationCount}</div>
        </Card>
        <Card className="p-4 border-[#E5E7EB]">
          <div className="text-[12px] font-semibold text-emerald-600">Saved Credentials</div>
          <div className="text-[26px] font-black text-emerald-700 mt-1">{credentials.length}</div>
        </Card>
        <Card className="p-4 border-[#E5E7EB]">
          <div className="text-[12px] font-semibold text-indigo-600">Locations Covered</div>
          <div className="text-[26px] font-black text-indigo-700 mt-1">{coveredLocationIds.size}</div>
        </Card>
      </div>

      {/* Tabs + Search Bar */}
      <Card className="p-4 sm:p-5 border-[#E5E7EB] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('credentials')}
              className={`px-4 py-2 rounded-xl text-[13.5px] font-bold transition-all flex items-center gap-2 ${
                activeTab === 'credentials'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>Saved Credentials</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono ${
                  activeTab === 'credentials' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {credentials.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('locations')}
              className={`px-4 py-2 rounded-xl text-[13.5px] font-bold transition-all flex items-center gap-2 ${
                activeTab === 'locations'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Folder className="w-4 h-4" />
              <span>Locations &amp; Folders</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono ${
                  activeTab === 'locations' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {networkLocations.length}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className={activeTab === 'credentials' ? 'md:col-span-8' : 'md:col-span-12'}>
            <Input
              placeholder={
                activeTab === 'credentials'
                  ? 'Search by Wi-Fi name or location...'
                  : 'Search locations or folders...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              icon={<Search className="w-4 h-4 text-gray-400" />}
            />
          </div>

          {activeTab === 'credentials' && (
            <div className="md:col-span-4">
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="all">All Locations ({networkLocations.length})</option>
                {networkLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.zone ? `${loc.name} (${loc.zone})` : loc.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </Card>

      {/* TAB 1: SAVED CREDENTIALS */}
      {activeTab === 'credentials' ? (
        !mounted || loadingCredentials ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((idx) => (
              <Card key={idx} className="p-6 border-[#E5E7EB] animate-pulse space-y-4">
                <div className="h-5 w-1/2 bg-gray-200 rounded" />
                <div className="h-16 w-full bg-gray-100 rounded-xl" />
                <div className="h-8 w-2/3 bg-gray-100 rounded" />
              </Card>
            ))}
          </div>
        ) : filteredCredentials.length === 0 ? (
          <Card className="p-12 text-center border-[#E5E7EB] bg-white space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
              <Wifi className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#0A0A0A]">
                {credentials.length === 0
                  ? 'No network credentials saved yet'
                  : 'No credentials match your search'}
              </h3>
              <p className="text-[13.5px] text-[#6B7280]">
                {networkLocations.length === 0
                  ? 'Start by adding your locations & folders, then share the link so people can submit Wi-Fi credentials.'
                  : 'Share the link or click "Add Credentials" to save Wi-Fi details directly.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {networkLocations.length === 0 ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openAddLocationModal}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add Locations
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShareModalOpen(true)}
                    icon={<Share2 className="w-4 h-4" />}
                  >
                    Share Link
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={openAddCredentialModal}
                    icon={<Plus className="w-4 h-4" />}
                  >
                    Add Credentials
                  </Button>
                </>
              )}
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredCredentials.map((cred) => {
              const isRevealed = Boolean(revealedPasswords[cred.id]);
              const matchedLoc = networkLocations.find((l) =>
                (cred.locationIds || []).includes(l.id)
              );

              return (
                <Card
                  key={cred.id}
                  className="p-5 sm:p-6 border-[#E5E7EB] hover:shadow-md transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                          <Wifi className="w-5 h-5" />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-[17px] font-extrabold text-[#0A0A0A] truncate">
                            {cred.networkName}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {(cred.locationNames || []).map((locName, idx) => (
                              <span
                                key={`${cred.id}-loc-${idx}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200"
                              >
                                <MapPin className="w-3 h-3 text-blue-600" />
                                <span>{locName}</span>
                              </span>
                            ))}
                            {matchedLoc?.zone && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <Folder className="w-3 h-3" />
                                <span>{matchedLoc.zone}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            formatWifiClipboardText(cred),
                            `all-${cred.id}`,
                            `✓ Copied details for "${cred.networkName}"`
                          )
                        }
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors shrink-0"
                        title="Copy full Wi-Fi details"
                      >
                        {copiedId === `all-${cred.id}` ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Credentials Box */}
                    <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="text-[#6B7280] font-medium flex items-center gap-1.5">
                          <Wifi className="w-3.5 h-3.5 text-blue-600" />
                          Wi-Fi Name:
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[#0A0A0A] truncate">
                            {cred.networkName}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(cred.networkName, `ssid-${cred.id}`, '✓ Wi-Fi Name copied')
                            }
                            className="text-slate-400 hover:text-blue-600 p-1 rounded"
                            title="Copy Wi-Fi Name"
                          >
                            {copiedId === `ssid-${cred.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[13px] pt-2 border-t border-slate-200/70">
                        <span className="text-[#6B7280] font-medium flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                          Password:
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-bold text-[#0A0A0A] bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                            {isRevealed ? cred.password : '••••••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPasswords((prev) => ({
                                ...prev,
                                [cred.id]: !prev[cred.id],
                              }))
                            }
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                            title={isRevealed ? 'Hide Password' : 'Show Password'}
                          >
                            {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(cred.password, `pass-${cred.id}`, '✓ Password copied')
                            }
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white border border-transparent hover:border-blue-200 transition-colors"
                            title="Copy Password"
                          >
                            {copiedId === `pass-${cred.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                    <div className="text-[11.5px] text-[#6B7280]">
                      {cred.createdAt
                        ? `Saved ${new Date(cred.createdAt).toLocaleDateString()}`
                        : 'Saved in Firebase'}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditCredentialModal(cred)}
                        className="p-1.5 rounded-lg border border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                        title="Edit Credentials"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCredential(cred)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                        title="Delete Credentials"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        /* TAB 2: LOCATIONS & FOLDERS */
        filteredLocations.length === 0 ? (
          <Card className="p-12 text-center border-[#E5E7EB] bg-white space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100">
              <Folder className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#0A0A0A]">No locations added yet</h3>
              <p className="text-[13.5px] text-[#6B7280]">
                Add 1, 4, 5, or as many locations and folders as you need.
              </p>
            </div>
            <div className="flex justify-center pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={openAddLocationModal}
                icon={<Plus className="w-4 h-4" />}
              >
                Add Locations
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLocations.map((loc) => {
              const locCredCount = credentials.filter((c) =>
                (c.locationIds || []).includes(loc.id)
              ).length;

              return (
                <Card
                  key={loc.id}
                  className="p-5 border-[#E5E7EB] flex flex-col justify-between gap-4 hover:shadow-md transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                        <Folder className="w-5 h-5" />
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          loc.isActive !== false
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {loc.isActive !== false ? 'Active' : 'Hidden'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-[16.5px] font-extrabold text-[#0A0A0A] leading-snug">
                        {loc.name}
                      </h3>
                      {loc.zone && (
                        <p className="text-[12.5px] font-semibold text-blue-600 flex items-center gap-1 mt-1">
                          <Folder className="w-3.5 h-3.5" />
                          <span>{loc.zone}</span>
                        </p>
                      )}
                      <p className="text-[12px] text-[#6B7280] mt-1.5">
                        {locCredCount} Credential{locCredCount !== 1 ? 's' : ''} saved
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const next = await toggleNetworkLocationActive(loc.id);
                          notify(
                            next
                              ? `✓ "${loc.name}" is now active on the share link.`
                              : `"${loc.name}" hidden from the share link.`
                          );
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Update failed');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11.5px] font-semibold text-slate-700 transition-colors"
                    >
                      {loc.isActive !== false ? 'Hide' : 'Activate'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditLocationModal(loc)}
                        className="p-1.5 rounded-lg border border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                        title="Edit Location"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingLocation(loc)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                        title="Delete Location"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* ════════════════════════════════════════════════════════════════════
          SINGLE SHARE LINK MODAL
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Share Network Credentials Link"
        subtitle="Send this single link to everyone — they select a location and enter its Wi-Fi name and password."
        icon={<Share2 className="w-5 h-5" />}
        maxWidth="lg"
      >
        <div className="space-y-5 text-left">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="text-[12px] font-bold uppercase tracking-wider text-slate-500 block">
              Public Collection URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-mono text-[13px] text-slate-800 select-all focus:outline-none"
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  copyText(shareUrl, 'modal-share', '✓ Shareable link copied!')
                }
                icon={copiedId === 'modal-share' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              >
                {copiedId === 'modal-share' ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Please submit the Wi-Fi credentials for your KIET Smart City Lab location here: ${shareUrl}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[13px] font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(
                'KIET Smart City Lab — Network Credentials'
              )}&body=${encodeURIComponent(
                `Hi,\n\nPlease select your location and enter the Wi-Fi name and password using this link:\n${shareUrl}\n\nThank you!`
              )}`}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100 text-[13px] font-bold transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>Email</span>
            </a>
            <Link
              href="/network-credentials"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 text-[13px] font-bold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open Page</span>
            </Link>
          </div>
        </div>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          ADD / EDIT LOCATION & FOLDER MODAL
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={editingLocation ? 'Edit Location' : 'Add Locations & Folders'}
        subtitle={
          editingLocation
            ? 'Update location name and folder.'
            : 'Add as many locations (1, 4, 5, or more) as you wish with optional folder names.'
        }
        icon={<Folder className="w-5 h-5" />}
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveLocation} className="space-y-5 text-left">
          {editingLocation ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Location Name *"
                  placeholder="e.g. BUS Terminal"
                  value={editLocName}
                  onChange={(e) => setEditLocName(e.target.value)}
                  required
                />
                <Input
                  label="Folder / Area (Optional)"
                  placeholder="e.g. Campus Block A"
                  value={editLocFolder}
                  onChange={(e) => setEditLocFolder(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editLocActive}
                  onChange={(e) => setEditLocActive(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <span className="text-[13px] font-bold text-slate-900">
                  Show on Share Link
                </span>
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-slate-600">
                  Enter Location Name and Folder (optional). Click &ldquo;+ Add Another&rdquo; to add 4, 5, or more at once.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLocationRows((prev) => [...prev, { name: '', folder: '' }])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[12px] font-bold hover:bg-blue-100 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {locationRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                  >
                    <div className="sm:col-span-6">
                      <input
                        type="text"
                        placeholder={`Location ${idx + 1} Name *`}
                        value={row.name}
                        onChange={(e) =>
                          setLocationRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        required={idx === 0}
                        className="w-full px-3 py-2 text-[13.5px] rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        placeholder="Folder / Area (Optional)"
                        value={row.folder}
                        onChange={(e) =>
                          setLocationRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, folder: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 text-[13.5px] rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {locationRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLocationRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                          title="Remove row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <Button type="button" variant="secondary" size="sm" onClick={() => setLocationModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingLocation}
              icon={
                savingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )
              }
            >
              {savingLocation
                ? 'Saving...'
                : editingLocation
                ? 'Save Changes'
                : 'Save Locations'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          ADD / EDIT CREDENTIAL MODAL (SINGLE LOCATION)
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={credModalOpen}
        onClose={() => setCredModalOpen(false)}
        title={editingCredential ? 'Edit Network Credentials' : 'Add Network Credentials'}
        subtitle="Select one location and save Wi-Fi credentials directly to Firebase."
        icon={<KeyRound className="w-5 h-5" />}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveCredential} className="space-y-4 text-left">
          <div className="space-y-1.5">
            <label className="block text-[14px] font-medium text-[#0A0A0A]">
              Location Area *
            </label>
            {networkLocations.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-[13px] text-slate-600 flex items-center justify-between">
                <span>Please add at least one location first.</span>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setCredModalOpen(false);
                    openAddLocationModal();
                  }}
                >
                  + Add Location
                </Button>
              </div>
            ) : (
              <select
                value={credLocationId}
                onChange={(e) => setCredLocationId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">Select location...</option>
                {networkLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.zone ? `${loc.name} (${loc.zone})` : loc.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <Input
            label="Wi-Fi Name *"
            placeholder="e.g. KIET-SmartCityLab"
            value={credNetworkName}
            onChange={(e) => setCredNetworkName(e.target.value)}
            icon={<Wifi className="w-4 h-4 text-gray-400" />}
            required
          />

          <div className="space-y-1.5 text-left">
            <label className="block text-[14px] font-medium text-[#0A0A0A]">
              Password *
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showModalPassword ? 'text' : 'password'}
                value={credPassword}
                onChange={(e) => setCredPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[15px] text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => setShowModalPassword(!showModalPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <Button type="button" variant="secondary" size="sm" onClick={() => setCredModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={
                savingCredential ||
                !credLocationId ||
                !credNetworkName.trim() ||
                !credPassword.trim()
              }
              icon={
                savingCredential ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )
              }
            >
              {savingCredential
                ? 'Saving to Firebase...'
                : editingCredential
                ? 'Save Changes'
                : 'Save Credentials'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Location Modal */}
      <Modal
        isOpen={!!deletingLocation}
        onClose={() => setDeletingLocation(null)}
        title="Delete Location"
        maxWidth="md"
      >
        {deletingLocation && (
          <div className="space-y-4 text-left">
            <p className="text-[14px] text-[#0A0A0A]">
              Remove <strong>{deletingLocation.name}</strong> from your network locations? Existing submitted credentials referencing this location will remain archived.
            </p>
            <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDeletingLocation(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDeleteLocation}>
                Delete Location
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Credential Modal */}
      <Modal
        isOpen={!!deletingCredential}
        onClose={() => setDeletingCredential(null)}
        title="Delete Network Credentials"
        maxWidth="md"
      >
        {deletingCredential && (
          <div className="space-y-4 text-left">
            <p className="text-[14px] text-[#0A0A0A]">
              Permanently delete saved credentials for <strong>{deletingCredential.networkName}</strong> from Firebase?
            </p>
            <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDeletingCredential(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDeleteCredential}>
                Delete Credentials
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
