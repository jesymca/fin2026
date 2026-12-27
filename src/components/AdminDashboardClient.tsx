'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOARD_THEMES,
  CARD_STYLES,
  type AdminBoardDetail,
  type AdminBoardSummary,
  type AdminCardItem,
  type AdminModerationOverview,
  type AdminOverviewResponse,
  type AdminPurgeResponse,
  type BoardTheme,
  type CardStyle,
} from '@/lib/types';
import { AdminModerationSection } from './AdminModerationSection';
import {
  ANONYMOUS_SENDER_LABEL,
  CARD_STYLE_META,
  MAX_MESSAGE_LENGTH,
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  THEME_META,
} from '@/lib/constants';

function toLocalDatetimeInputValue(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export function AdminDashboardClient() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);

  // Login form state
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard data state
  const [activeTab, setActiveTab] = useState<'boards' | 'moderation'>('boards');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [moderation, setModeration] =
    useState<AdminModerationOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [loadingModeration, setLoadingModeration] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchEditable, setSearchEditable] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Selected board detail (Card CRUD panel)
  const [selectedBoard, setSelectedBoard] = useState<AdminBoardDetail | null>(
    null
  );
  const [loadingBoardDetail, setLoadingBoardDetail] = useState(false);

  // Create Board modal
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newBoardSlug, setNewBoardSlug] = useState('');
  const [newBoardTheme, setNewBoardTheme] = useState<BoardTheme>('gold-night');
  const [newBoardPassword, setNewBoardPassword] = useState('');
  const [newBoardUnlock, setNewBoardUnlock] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [createBoardError, setCreateBoardError] = useState<string | null>(null);

  // Edit Board modal
  const [editingBoard, setEditingBoard] = useState<AdminBoardSummary | null>(
    null
  );
  const [editTitle, setEditTitle] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editTheme, setEditTheme] = useState<BoardTheme>('gold-night');
  const [editUnlock, setEditUnlock] = useState('');
  const [editExpires, setEditExpires] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [savingBoard, setSavingBoard] = useState(false);
  const [editBoardError, setEditBoardError] = useState<string | null>(null);

  // Delete Board confirmation modal
  const [deletingBoard, setDeletingBoard] = useState<AdminBoardSummary | null>(
    null
  );
  const [deletingBoardLoading, setDeletingBoardLoading] = useState(false);

  // Create Card modal
  const [createCardOpen, setCreateCardOpen] = useState(false);
  const [newCardSender, setNewCardSender] = useState('');
  const [newCardMessage, setNewCardMessage] = useState('');
  const [newCardStyle, setNewCardStyle] = useState<CardStyle>('classic');
  const [newCardHidden, setNewCardHidden] = useState(false);
  const [creatingCard, setCreatingCard] = useState(false);
  const [createCardError, setCreateCardError] = useState<string | null>(null);

  // Edit Card modal
  const [editingCard, setEditingCard] = useState<AdminCardItem | null>(null);
  const [editCardSender, setEditCardSender] = useState('');
  const [editCardMessage, setEditCardMessage] = useState('');
  const [editCardStyle, setEditCardStyle] = useState<CardStyle>('classic');
  const [editCardHidden, setEditCardHidden] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [editCardError, setEditCardError] = useState<string | null>(null);

  // Purge All confirmation modal
  const [purgeAllOpen, setPurgeAllOpen] = useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = useState('');
  const [purging, setPurging] = useState(false);
  const [purgeError, setPurgeError] = useState<string | null>(null);

  // Busy IDs for inline actions
  const [togglingCardIds, setTogglingCardIds] = useState<
    Record<string, boolean>
  >({});
  const [deletingCardIds, setDeletingCardIds] = useState<
    Record<string, boolean>
  >({});

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setLoadingModeration(true);
    setBannerError(null);
    try {
      const ts = Date.now();
      const [overviewResponse, moderationResponse] = await Promise.all([
        fetch(`/api/admin/overview?_t=${ts}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, max-age=0',
            Pragma: 'no-cache',
          },
        }),
        fetch(`/api/admin/moderation?_t=${ts}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, max-age=0',
            Pragma: 'no-cache',
          },
        }),
      ]);

      if (overviewResponse.status === 401 || moderationResponse.status === 401) {
        setAuthenticated(false);
        setOverview(null);
        setModeration(null);
        setSelectedBoard(null);
        return;
      }

      const payload = (await overviewResponse.json().catch(() => null)) as
        | (AdminOverviewResponse & { error?: string })
        | null;
      if (!overviewResponse.ok || !payload) {
        setBannerError(
          payload?.error ?? 'No se pudo cargar el resumen administrativo.'
        );
        return;
      }
      setOverview(payload);

      const modPayload = (await moderationResponse.json().catch(() => null)) as
        | (AdminModerationOverview & { error?: string })
        | null;
      if (moderationResponse.ok && modPayload && !modPayload.error) {
        setModeration(modPayload);
      }

      setLastRefreshedAt(Date.now());
    } catch {
      setBannerError('Error de red al cargar los datos administrativos.');
    } finally {
      setLoadingOverview(false);
      setLoadingModeration(false);
    }
  }, []);

  const loadBoardDetail = useCallback(async (boardId: string) => {
    setLoadingBoardDetail(true);
    setBannerError(null);
    try {
      const response = await fetch(
        `/api/admin/boards/${encodeURIComponent(boardId)}?_t=${Date.now()}`,
        {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, max-age=0',
            Pragma: 'no-cache',
          },
        }
      );
      if (response.status === 401) {
        setAuthenticated(false);
        setOverview(null);
        setSelectedBoard(null);
        return;
      }
      if (response.status === 404) {
        setSelectedBoard(null);
        return;
      }
      const payload = (await response.json().catch(() => null)) as
        | (AdminBoardDetail & { error?: string })
        | null;
      if (!response.ok || !payload) {
        setBannerError(payload?.error ?? 'No se pudo abrir el mural.');
        return;
      }
      setSelectedBoard(payload);
    } catch {
      setBannerError('Error de conexión al cargar tarjetas del mural.');
    } finally {
      setLoadingBoardDetail(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch('/api/admin/session', {
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => null)) as {
          authenticated?: boolean;
          configured?: boolean;
          username?: string;
        } | null;

        if (!active) return;

        const isConfigured = data?.configured ?? true;
        const isAuthed = Boolean(data?.authenticated);
        setConfigured(isConfigured);
        setAuthenticated(isAuthed);
        setAdminUsername(data?.username ?? null);

        if (isAuthed) {
          await loadOverview();
        }
      } catch {
        if (!active) return;
        setConfigured(true);
        setAuthenticated(false);
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError(null);

    if (!usernameInput.trim() || !passwordInput) {
      setLoginError('Ingresa usuario y clave de superadministrador.');
      return;
    }

    setLoginLoading(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        username?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setLoginError(payload?.error ?? 'Credenciales inválidas.');
        return;
      }

      setSearchQuery('');
      setSearchEditable(false);
      setAuthenticated(true);
      setAdminUsername(payload.username ?? usernameInput.trim());
      setPasswordInput('');
      setShowLoginPassword(false);
      await loadOverview();
    } catch {
      setLoginError('Error de conexión al intentar iniciar sesión.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      setAuthenticated(false);
      setAdminUsername(null);
      setOverview(null);
      setModeration(null);
      setSelectedBoard(null);
      setActiveTab('boards');
      setBannerNotice(null);
      setBannerError(null);
    }
  }

  async function handlePurge(mode: 'expired' | 'rate_limits' | 'all') {
    setPurgeError(null);
    setBannerNotice(null);
    setBannerError(null);

    if (mode === 'all' && purgeConfirmText.trim() !== 'BORRAR TODO') {
      setPurgeError('Debes escribir exactamente BORRAR TODO para confirmar.');
      return;
    }

    setPurging(true);
    try {
      const response = await fetch('/api/admin/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'all'
            ? { mode: 'all', confirm: purgeConfirmText.trim() }
            : { mode }
        ),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AdminPurgeResponse & { error?: string })
        | null;

      if (!response.ok || !payload?.ok) {
        const msg = payload?.error ?? 'No se pudo completar la limpieza.';
        if (mode === 'all') {
          setPurgeError(msg);
        } else {
          setBannerError(msg);
        }
        return;
      }

      setBannerNotice(
        `Limpieza (${mode}) completada: ${payload.deletedBoards} murales, ${payload.deletedCards} tarjetas, ${payload.deletedRateLimits} rate limits eliminados.`
      );
      if (mode === 'all') {
        setPurgeAllOpen(false);
        setPurgeConfirmText('');
        setSelectedBoard(null);
      }
      await loadOverview();
      if (mode !== 'all' && selectedBoard) {
        await loadBoardDetail(selectedBoard.id);
      }
    } catch {
      const msg = 'Error de red al ejecutar la purga.';
      if (mode === 'all') {
        setPurgeError(msg);
      } else {
        setBannerError(msg);
      }
    } finally {
      setPurging(false);
    }
  }

  async function handleCreateBoardSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setCreateBoardError(null);

    if (newBoardTitle.trim().length < 2) {
      setCreateBoardError('El título debe tener al menos 2 caracteres.');
      return;
    }
    if (newBoardPassword.trim().length < MIN_OWNER_PASSWORD_LENGTH) {
      setCreateBoardError(
        `La clave privada debe tener al menos ${MIN_OWNER_PASSWORD_LENGTH} caracteres.`
      );
      return;
    }

    let unlockAt: number | undefined;
    if (newBoardUnlock.trim()) {
      const parsed = new Date(newBoardUnlock).getTime();
      if (Number.isNaN(parsed)) {
        setCreateBoardError('La fecha de apertura no es válida.');
        return;
      }
      unlockAt = parsed;
    }

    setCreatingBoard(true);
    try {
      const response = await fetch('/api/admin/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newBoardTitle.trim(),
          slug: newBoardSlug.trim() || undefined,
          theme: newBoardTheme,
          ownerPassword: newBoardPassword.trim(),
          ...(unlockAt !== undefined ? { unlockAt } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        slug?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.slug) {
        setCreateBoardError(payload?.error ?? 'No se pudo crear el mural.');
        return;
      }

      setCreateBoardOpen(false);
      setNewBoardTitle('');
      setNewBoardSlug('');
      setNewBoardTheme('gold-night');
      setNewBoardPassword('');
      setNewBoardUnlock('');
      setBannerNotice(`Mural "/${payload.slug}" creado correctamente.`);
      await loadOverview();
    } catch {
      setCreateBoardError('Error de conexión al crear el mural.');
    } finally {
      setCreatingBoard(false);
    }
  }

  function openEditBoardModal(board: AdminBoardSummary) {
    setEditingBoard(board);
    setEditTitle(board.title);
    setEditSlug(board.slug);
    setEditTheme(board.theme);
    setEditUnlock(toLocalDatetimeInputValue(board.unlockAt));
    setEditExpires(toLocalDatetimeInputValue(board.expiresAt));
    setEditPassword('');
    setEditBoardError(null);
  }

  async function handleEditBoardSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!editingBoard) return;
    setEditBoardError(null);

    const unlockMs = editUnlock ? new Date(editUnlock).getTime() : undefined;
    const expiresMs = editExpires ? new Date(editExpires).getTime() : undefined;

    if (unlockMs !== undefined && Number.isNaN(unlockMs)) {
      setEditBoardError('Fecha de apertura inválida.');
      return;
    }
    if (expiresMs !== undefined && Number.isNaN(expiresMs)) {
      setEditBoardError('Fecha de expiración inválida.');
      return;
    }
    if (
      editPassword.trim().length > 0 &&
      editPassword.trim().length < MIN_OWNER_PASSWORD_LENGTH
    ) {
      setEditBoardError(
        `La nueva clave debe tener al menos ${MIN_OWNER_PASSWORD_LENGTH} caracteres.`
      );
      return;
    }

    setSavingBoard(true);
    try {
      const response = await fetch(
        `/api/admin/boards/${encodeURIComponent(editingBoard.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: editTitle.trim(),
            slug: editSlug.trim().toLowerCase(),
            theme: editTheme,
            ...(unlockMs !== undefined ? { unlockAt: unlockMs } : {}),
            ...(expiresMs !== undefined ? { expiresAt: expiresMs } : {}),
            ...(editPassword.trim()
              ? { ownerPassword: editPassword.trim() }
              : {}),
          }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | (AdminBoardSummary & { error?: string })
        | null;

      if (!response.ok || !payload?.id) {
        setEditBoardError(payload?.error ?? 'No se pudo actualizar el mural.');
        return;
      }

      const targetId = editingBoard.id;
      setEditingBoard(null);
      setBannerNotice(`Mural "${payload.title}" actualizado.`);
      await loadOverview();
      if (selectedBoard?.id === targetId) {
        await loadBoardDetail(targetId);
      }
    } catch {
      setEditBoardError('Error de conexión al guardar cambios.');
    } finally {
      setSavingBoard(false);
    }
  }

  async function handleConfirmDeleteBoard() {
    if (!deletingBoard) return;
    setDeletingBoardLoading(true);
    setBannerError(null);
    try {
      const response = await fetch(
        `/api/admin/boards/${encodeURIComponent(deletingBoard.id)}`,
        { method: 'DELETE' }
      );
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setBannerError(payload?.error ?? 'No se pudo eliminar el mural.');
        return;
      }

      if (selectedBoard?.id === deletingBoard.id) {
        setSelectedBoard(null);
      }
      setBannerNotice(`Mural "/${deletingBoard.slug}" eliminado.`);
      setDeletingBoard(null);
      await loadOverview();
    } catch {
      setBannerError('Error de red al eliminar el mural.');
    } finally {
      setDeletingBoardLoading(false);
    }
  }

  async function handleCreateCardSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!selectedBoard) return;
    setCreateCardError(null);

    if (!newCardMessage.trim()) {
      setCreateCardError('El mensaje es obligatorio.');
      return;
    }

    setCreatingCard(true);
    try {
      const response = await fetch('/api/admin/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          boardId: selectedBoard.id,
          senderName: newCardSender.trim() || undefined,
          message: newCardMessage.trim(),
          style: newCardStyle,
          isHidden: newCardHidden,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setCreateCardError(payload?.error ?? 'No se pudo crear la tarjeta.');
        return;
      }

      setCreateCardOpen(false);
      setNewCardSender('');
      setNewCardMessage('');
      setNewCardStyle('classic');
      setNewCardHidden(false);
      await Promise.all([loadBoardDetail(selectedBoard.id), loadOverview()]);
    } catch {
      setCreateCardError('Error de red al crear tarjeta.');
    } finally {
      setCreatingCard(false);
    }
  }

  function openEditCardModal(card: AdminCardItem) {
    setEditingCard(card);
    setEditCardSender(card.rawSenderName ?? '');
    setEditCardMessage(card.message);
    setEditCardStyle(card.style);
    setEditCardHidden(card.isHidden);
    setEditCardError(null);
  }

  async function handleEditCardSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingCard || !selectedBoard) return;
    setEditCardError(null);

    if (!editCardMessage.trim()) {
      setEditCardError('El mensaje no puede estar vacío.');
      return;
    }

    setSavingCard(true);
    try {
      const response = await fetch(
        `/api/admin/cards/${encodeURIComponent(editingCard.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderName: editCardSender.trim() ? editCardSender.trim() : null,
            message: editCardMessage.trim(),
            style: editCardStyle,
            isHidden: editCardHidden,
          }),
        }
      );

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setEditCardError(payload?.error ?? 'No se pudo actualizar la tarjeta.');
        return;
      }

      setEditingCard(null);
      await Promise.all([loadBoardDetail(selectedBoard.id), loadOverview()]);
    } catch {
      setEditCardError('Error de red al actualizar tarjeta.');
    } finally {
      setSavingCard(false);
    }
  }

  async function handleToggleAdminCardHidden(card: AdminCardItem) {
    if (!selectedBoard) return;
    setTogglingCardIds((prev) => ({ ...prev, [card.id]: true }));
    setBannerError(null);
    try {
      const response = await fetch(
        `/api/admin/cards/${encodeURIComponent(card.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isHidden: !card.isHidden }),
        }
      );
      if (!response.ok) {
        setBannerError('No se pudo cambiar la visibilidad de la tarjeta.');
        return;
      }
      await Promise.all([loadBoardDetail(selectedBoard.id), loadOverview()]);
    } catch {
      setBannerError('Error de conexión al actualizar tarjeta.');
    } finally {
      setTogglingCardIds((prev) => ({ ...prev, [card.id]: false }));
    }
  }

  async function handleDeleteAdminCard(card: AdminCardItem) {
    if (!selectedBoard) return;
    setDeletingCardIds((prev) => ({ ...prev, [card.id]: true }));
    setBannerError(null);
    try {
      const response = await fetch(
        `/api/admin/cards/${encodeURIComponent(card.id)}`,
        { method: 'DELETE' }
      );
      if (!response.ok) {
        setBannerError('No se pudo eliminar la tarjeta.');
        return;
      }
      await Promise.all([loadBoardDetail(selectedBoard.id), loadOverview()]);
    } catch {
      setBannerError('Error de red al eliminar tarjeta.');
    } finally {
      setDeletingCardIds((prev) => ({ ...prev, [card.id]: false }));
    }
  }

  if (checkingSession) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center text-center">
        <Loader2
          className="h-8 w-8 animate-spin text-amber-300"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm text-amber-100/75">
          Comprobando sesión administrativa...
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-amber-300/30 bg-[#0d1426]/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-amber-50">
                Superadmin
              </h1>
              <p className="text-xs text-amber-100/75">
                Gestión total de murales, tarjetas y limpieza de datos.
              </p>
            </div>
          </div>

          {!configured ? (
            <div
              role="alert"
              className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-950/50 p-4 text-xs leading-relaxed text-amber-100 sm:text-sm"
            >
              <p className="font-bold text-amber-200">
                Panel superadmin sin configurar
              </p>
              <p className="mt-1">
                Define las variables de entorno{' '}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">
                  USERSUPERADMIN
                </code>{' '}
                y{' '}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">
                  CLAVESUPERADMIN
                </code>{' '}
                en el servidor para activar el inicio de sesión.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleLoginSubmit}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-sm font-semibold text-amber-100"
                >
                  Usuario
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={(event) => {
                    setUsernameInput(event.target.value);
                    if (loginError) setLoginError(null);
                  }}
                  placeholder="Usuario superadmin"
                  className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-semibold text-amber-100"
                >
                  Clave
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    name="password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(event) => {
                      setPasswordInput(event.target.value);
                      if (loginError) setLoginError(null);
                    }}
                    placeholder="Clave superadmin"
                    className="w-full rounded-2xl border border-white/15 bg-black/40 py-3 pr-12 pl-4 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={
                      showLoginPassword ? 'Ocultar clave' : 'Mostrar clave'
                    }
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-amber-200/75 transition hover:bg-white/10 hover:text-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {loginError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-100"
                >
                  {loginError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loginLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Validando acceso...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>Iniciar sesión</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const stats = overview?.stats;
  const boards = overview?.boards ?? [];
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredBoards = normalizedSearch
    ? boards.filter(
        (b) =>
          b.title.toLowerCase().includes(normalizedSearch) ||
          b.slug.toLowerCase().includes(normalizedSearch)
      )
    : boards;

  const isRefreshingAll = loadingOverview || loadingBoardDetail;

  async function handleRefreshAdmin() {
    const activeBoardId = selectedBoard?.id;
    await Promise.all([
      loadOverview(),
      activeBoardId ? loadBoardDetail(activeBoardId) : Promise.resolve(),
    ]);
  }

  return (
    <div key="admin-dashboard-view" className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-300/25 bg-[#0d1426]/90 p-5 shadow-xl backdrop-blur-md sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold text-amber-50">
              Panel Superadmin
            </h1>
            <p className="text-xs text-amber-100/75">
              Sesión activa{adminUsername ? `: ${adminUsername}` : ''} · Control
              total de la cápsula
              {lastRefreshedAt
                ? ` · Sincronizado ${new Date(lastRefreshedAt).toLocaleTimeString('es-ES')}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefreshAdmin()}
            disabled={isRefreshingAll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshingAll ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Actualizar todo</span>
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/25"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      {stats ? (
        <section
          aria-label="Estadísticas del sistema"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
        >
          {[
            { label: 'Total Murales', value: stats.totalBoards },
            { label: 'Activos', value: stats.activeBoards },
            { label: 'Expirados', value: stats.expiredBoards },
            { label: 'Total Tarjetas', value: stats.totalCards },
            { label: 'Tarjetas Ocultas', value: stats.hiddenCards },
            { label: 'Rate Limits', value: stats.rateLimitEntries },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
            >
              <p className="text-[11px] font-medium text-amber-100/65">
                {item.label}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-200">
                {item.value}
              </p>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setActiveTab('moderation')}
            className={`rounded-2xl border p-4 text-left backdrop-blur-sm transition ${
              (moderation?.stats.totalWordsDetected ?? 0) > 0
                ? 'border-rose-400/45 bg-rose-500/15 hover:bg-rose-500/25'
                : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
            }`}
          >
            <p className="text-[11px] font-medium text-rose-100/80">
              Ofensas Detectadas
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-bold ${
                (moderation?.stats.totalWordsDetected ?? 0) > 0
                  ? 'text-rose-200'
                  : 'text-emerald-200'
              }`}
            >
              {moderation?.stats.totalWordsDetected ?? 0}
            </p>
          </button>
        </section>
      ) : null}

      {/* Feedback banners */}
      {bannerNotice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-950/50 px-4 py-3 text-xs font-medium text-emerald-100 sm:text-sm"
        >
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded-lg p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {bannerError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 sm:text-sm"
        >
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            aria-label="Cerrar error"
            className="rounded-lg p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Section Switcher: Murales CRUD vs Filtro de Ofensas */}
      <nav
        aria-label="Secciones administrativas"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5"
      >
        <button
          type="button"
          onClick={() => setActiveTab('boards')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
            activeTab === 'boards'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'text-amber-100/80 hover:bg-white/10'
          }`}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          <span>Murales y Tarjetas ({boards.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('moderation')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
            activeTab === 'moderation'
              ? 'bg-rose-500 text-white shadow'
              : 'text-amber-100/85 hover:bg-white/10'
          }`}
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Filtro de Ofensas Venezolanas</span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
              activeTab === 'moderation'
                ? 'bg-black/25 text-white'
                : (moderation?.stats.totalWordsDetected ?? 0) > 0
                  ? 'bg-rose-500/25 text-rose-200'
                  : 'bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {moderation?.stats.totalWordsDetected ?? 0}
          </span>
        </button>
      </nav>

      {activeTab === 'moderation' ? (
        <AdminModerationSection
          moderation={moderation}
          loading={loadingModeration || loadingOverview}
          onRefreshDashboard={loadOverview}
          onModerationUpdated={(next) => setModeration(next)}
        />
      ) : (
        <>
          {/* Action Toolbar */}
      <section className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-200/60"
              aria-hidden="true"
            />
            <input
              id="admin-board-filter-input"
              name="fin2026-board-filter-query"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly={!searchEditable}
              onFocus={() => setSearchEditable(true)}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar mural por título o slug..."
              aria-label="Buscar mural por título o slug"
              className="w-full rounded-2xl border border-white/15 bg-black/35 py-2.5 pr-9 pl-10 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar filtro"
                className="absolute top-1/2 right-2.5 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-amber-100 hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCreateBoardError(null);
                setCreateBoardOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Nuevo Mural</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePurge('expired')}
              disabled={purging}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Limpiar expirados</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePurge('rate_limits')}
              disabled={purging}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Limpiar rate limits</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPurgeConfirmText('');
                setPurgeError(null);
                setPurgeAllOpen(true);
              }}
              disabled={purging}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-600/20 px-3 py-2 text-xs font-bold text-rose-100 transition hover:bg-rose-600/35 disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Borrar todas las pruebas (Iniciar Producción)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Split: Boards List + Selected Board Card CRUD */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Boards list */}
        <section
          aria-label="Lista de murales"
          className={`space-y-3 ${
            selectedBoard ? 'lg:col-span-5' : 'lg:col-span-12'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-amber-100/80">
            <span className="font-semibold">
              {normalizedSearch
                ? `Mostrando ${filteredBoards.length} de ${boards.length} murales (filtro: "${searchQuery.trim()}")`
                : `Todos los murales (${boards.length}) · Del más reciente al primero`}
            </span>
            {normalizedSearch ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 font-bold text-amber-200 transition hover:bg-amber-400/25"
              >
                Mostrar los {boards.length} murales
              </button>
            ) : null}
          </div>

          {filteredBoards.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center text-sm text-amber-100/70">
              {boards.length === 0
                ? 'No hay murales registrados en la base de datos.'
                : 'Ningún mural coincide con tu búsqueda.'}
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-3 ${
                selectedBoard ? '' : 'md:grid-cols-2'
              }`}
            >
              {filteredBoards.map((board) => {
                const themeMeta =
                  THEME_META[board.theme] ?? THEME_META['gold-night'];
                const isSelected = selectedBoard?.id === board.id;

                return (
                  <article
                    key={board.id}
                    className={`rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-amber-300 bg-amber-400/10'
                        : 'border-white/10 bg-[#0d1426]/80 hover:border-white/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
                            /{board.slug}
                          </span>
                          <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-amber-100/75">
                            {themeMeta.label}
                          </span>
                          {board.isExpired ? (
                            <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-200">
                              Expirado
                            </span>
                          ) : board.isUnlocked ? (
                            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                              Abierto
                            </span>
                          ) : (
                            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                              Sellado
                            </span>
                          )}
                        </div>

                        <h2 className="font-display mt-2 truncate text-lg font-semibold text-amber-50">
                          {board.title}
                        </h2>
                        <p className="mt-1 text-xs text-amber-100/70">
                          {board.totalCards} tarjetas ({board.hiddenCards}{' '}
                          ocultas) · Abre: {formatDateTime(board.unlockAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                      <button
                        type="button"
                        onClick={() => void loadBoardDetail(board.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/30"
                      >
                        <span>Tarjetas ({board.totalCards})</span>
                      </button>

                      <Link
                        href={`/${board.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => openEditBoardModal(board)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingBoard(board)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Card CRUD Panel */}
        {selectedBoard ? (
          <section
            aria-label="Tarjetas del mural seleccionado"
            className="rounded-3xl border border-amber-300/25 bg-[#0d1426]/90 p-5 shadow-2xl lg:col-span-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="min-w-0">
                <p className="font-mono text-xs text-amber-300">
                  /{selectedBoard.slug}
                </p>
                <h2 className="font-display text-xl font-semibold break-words text-amber-50">
                  {selectedBoard.title}
                </h2>
                <p className="mt-0.5 text-xs text-amber-100/70">
                  Expira: {formatDateTime(selectedBoard.expiresAt)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadBoardDetail(selectedBoard.id)}
                  disabled={loadingBoardDetail}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingBoardDetail ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Actualizar tarjetas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateCardError(null);
                    setCreateCardOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nueva tarjeta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBoard(null)}
                  aria-label="Cerrar panel de tarjetas"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-100 hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {loadingBoardDetail ? (
              <div className="flex items-center justify-center py-12">
                <Loader2
                  className="h-6 w-6 animate-spin text-amber-300"
                  aria-hidden="true"
                />
              </div>
            ) : selectedBoard.cards.length === 0 ? (
              <p className="py-10 text-center text-sm text-amber-100/70">
                Este mural no tiene tarjetas todavía.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {selectedBoard.cards.map((card) => {
                  const styleMeta =
                    CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
                  const isToggling = Boolean(togglingCardIds[card.id]);
                  const isDeleting = Boolean(deletingCardIds[card.id]);

                  return (
                    <article
                      key={card.id}
                      className={`rounded-2xl border p-4 ${styleMeta.surfaceClass} ${
                        card.isHidden ? 'opacity-75 ring-1 ring-rose-400/50' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">
                          — {card.senderName || ANONYMOUS_SENDER_LABEL}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="opacity-75">{styleMeta.label}</span>
                          {card.isHidden ? (
                            <span className="rounded-full bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                              Oculta
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                              Visible
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="font-display mt-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words sm:text-base">
                        {card.message}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2.5">
                        <span className="text-[11px] opacity-70">
                          {formatDateTime(card.createdAt)}
                        </span>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCardModal(card)}
                            className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-black/20 px-2.5 py-1 text-xs font-semibold hover:bg-black/35"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleAdminCardHidden(card)}
                            disabled={isToggling}
                            className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-black/20 px-2.5 py-1 text-xs font-semibold hover:bg-black/35 disabled:opacity-50"
                          >
                            {isToggling ? (
                              <Loader2
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                              />
                            ) : card.isHidden ? (
                              <Eye className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{card.isHidden ? 'Mostrar' : 'Ocultar'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteAdminCard(card)}
                            disabled={isDeleting}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300/40 bg-rose-950/60 px-2.5 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-900/70 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>
        </>
      )}

      {/* Modal: Create Board */}
      {createBoardOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-create-board-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCreateBoardOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="admin-create-board-title"
                className="font-display text-xl font-semibold"
              >
                Nuevo Mural (Admin)
              </h2>
              <button
                type="button"
                onClick={() => setCreateBoardOpen(false)}
                aria-label="Cerrar"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleCreateBoardSubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-new-title"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Título
                </label>
                <input
                  id="admin-new-title"
                  type="text"
                  required
                  maxLength={MAX_TITLE_LENGTH}
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-new-slug"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Slug personalizado (opcional — si queda vacío genera 4 chars)
                </label>
                <input
                  id="admin-new-slug"
                  type="text"
                  value={newBoardSlug}
                  onChange={(e) => setNewBoardSlug(e.target.value)}
                  placeholder="ej. fam2"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-new-theme"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Tema
                </label>
                <select
                  id="admin-new-theme"
                  value={newBoardTheme}
                  onChange={(e) => setNewBoardTheme(e.target.value as BoardTheme)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#090f1e] px-3 py-2 text-sm text-amber-50"
                >
                  {BOARD_THEMES.map((t) => (
                    <option key={t} value={t}>
                      {THEME_META[t].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-new-password"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Clave privada del dueño
                </label>
                <input
                  id="admin-new-password"
                  type="text"
                  required
                  maxLength={MAX_OWNER_PASSWORD_LENGTH}
                  value={newBoardPassword}
                  onChange={(e) => setNewBoardPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-new-unlock"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Fecha de apertura personalizada (opcional)
                </label>
                <input
                  id="admin-new-unlock"
                  type="datetime-local"
                  value={newBoardUnlock}
                  onChange={(e) => setNewBoardUnlock(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              {createBoardError ? (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {createBoardError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={creatingBoard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {creatingBoard ? 'Creando...' : 'Crear mural'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Edit Board */}
      {editingBoard ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-board-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditingBoard(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="admin-edit-board-title"
                className="font-display text-xl font-semibold"
              >
                Editar Mural
              </h2>
              <button
                type="button"
                onClick={() => setEditingBoard(null)}
                aria-label="Cerrar"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleEditBoardSubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-edit-title"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Título
                </label>
                <input
                  id="admin-edit-title"
                  type="text"
                  required
                  maxLength={MAX_TITLE_LENGTH}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-slug"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Slug
                </label>
                <input
                  id="admin-edit-slug"
                  type="text"
                  required
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-theme"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Tema
                </label>
                <select
                  id="admin-edit-theme"
                  value={editTheme}
                  onChange={(e) => setEditTheme(e.target.value as BoardTheme)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#090f1e] px-3 py-2 text-sm text-amber-50"
                >
                  {BOARD_THEMES.map((t) => (
                    <option key={t} value={t}>
                      {THEME_META[t].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-edit-unlock"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Fecha de apertura
                </label>
                <input
                  id="admin-edit-unlock"
                  type="datetime-local"
                  value={editUnlock}
                  onChange={(e) => setEditUnlock(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-expires"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Fecha de expiración
                </label>
                <input
                  id="admin-edit-expires"
                  type="datetime-local"
                  value={editExpires}
                  onChange={(e) => setEditExpires(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-password"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Nueva clave privada (dejar vacío para mantener la actual)
                </label>
                <input
                  id="admin-edit-password"
                  type="text"
                  maxLength={MAX_OWNER_PASSWORD_LENGTH}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              {editBoardError ? (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {editBoardError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={savingBoard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {savingBoard ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Confirm Delete Board */}
      {deletingBoard ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-board-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDeletingBoard(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-rose-400/40 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="admin-delete-board-title"
              className="font-display text-xl font-semibold text-rose-200"
            >
              Eliminar mural permanentemente
            </h2>
            <p className="mt-2 text-sm text-amber-100/80">
              ¿Seguro que deseas eliminar <strong>{deletingBoard.title}</strong>{' '}
              (<code className="font-mono">/{deletingBoard.slug}</code>) y todas
              sus {deletingBoard.totalCards} tarjetas?
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingBoard(null)}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-amber-100 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteBoard()}
                disabled={deletingBoardLoading}
                className="flex-1 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                {deletingBoardLoading ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal: Create Card */}
      {createCardOpen && selectedBoard ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-create-card-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCreateCardOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="admin-create-card-title"
                className="font-display text-xl font-semibold"
              >
                Nueva tarjeta en /{selectedBoard.slug}
              </h2>
              <button
                type="button"
                onClick={() => setCreateCardOpen(false)}
                aria-label="Cerrar"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleCreateCardSubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-card-sender"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Firma (opcional)
                </label>
                <input
                  id="admin-card-sender"
                  type="text"
                  maxLength={MAX_SENDER_LENGTH}
                  value={newCardSender}
                  onChange={(e) => setNewCardSender(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-card-message"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Mensaje
                </label>
                <textarea
                  id="admin-card-message"
                  rows={4}
                  required
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={newCardMessage}
                  onChange={(e) => setNewCardMessage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-card-style"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Estilo
                </label>
                <select
                  id="admin-card-style"
                  value={newCardStyle}
                  onChange={(e) => setNewCardStyle(e.target.value as CardStyle)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#090f1e] px-3 py-2 text-sm text-amber-50"
                >
                  {CARD_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {CARD_STYLE_META[s].label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-amber-100">
                <input
                  type="checkbox"
                  checked={newCardHidden}
                  onChange={(e) => setNewCardHidden(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>Crear como oculta</span>
              </label>

              {createCardError ? (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {createCardError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={creatingCard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {creatingCard ? 'Guardando...' : 'Crear tarjeta'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Edit Card */}
      {editingCard ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-edit-card-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditingCard(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/30 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="admin-edit-card-title"
                className="font-display text-xl font-semibold"
              >
                Editar Tarjeta
              </h2>
              <button
                type="button"
                onClick={() => setEditingCard(null)}
                aria-label="Cerrar"
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleEditCardSubmit}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="admin-edit-card-sender"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Firma (vacío para dejarla anónima)
                </label>
                <input
                  id="admin-edit-card-sender"
                  type="text"
                  maxLength={MAX_SENDER_LENGTH}
                  value={editCardSender}
                  onChange={(e) => setEditCardSender(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-card-message"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Mensaje
                </label>
                <textarea
                  id="admin-edit-card-message"
                  rows={4}
                  required
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={editCardMessage}
                  onChange={(e) => setEditCardMessage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-amber-50"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-edit-card-style"
                  className="block text-xs font-semibold text-amber-100"
                >
                  Estilo
                </label>
                <select
                  id="admin-edit-card-style"
                  value={editCardStyle}
                  onChange={(e) => setEditCardStyle(e.target.value as CardStyle)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#090f1e] px-3 py-2 text-sm text-amber-50"
                >
                  {CARD_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {CARD_STYLE_META[s].label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-amber-100">
                <input
                  type="checkbox"
                  checked={editCardHidden}
                  onChange={(e) => setEditCardHidden(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>Oculta al público</span>
              </label>

              {editCardError ? (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {editCardError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={savingCard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {savingCard ? 'Guardando...' : 'Guardar tarjeta'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Purge All Confirmation */}
      {purgeAllOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-purge-all-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPurgeAllOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-rose-400/50 bg-[#0d1426] p-6 text-amber-50 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h2
                id="admin-purge-all-title"
                className="font-display text-xl font-semibold"
              >
                Iniciar Producción (Borrar Todo)
              </h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-amber-100/80">
              Esta acción eliminará permanentemente{' '}
              <strong className="text-rose-200">
                todos los murales, todas las tarjetas y todos los rate limits
              </strong>{' '}
              de la base de datos. No se puede deshacer.
            </p>

            <div className="mt-4">
              <label
                htmlFor="purge-confirm-input"
                className="block text-xs font-semibold text-amber-100"
              >
                Escribe{' '}
                <code className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-rose-200">
                  BORRAR TODO
                </code>{' '}
                para confirmar:
              </label>
              <input
                id="purge-confirm-input"
                type="text"
                value={purgeConfirmText}
                onChange={(e) => {
                  setPurgeConfirmText(e.target.value);
                  if (purgeError) setPurgeError(null);
                }}
                placeholder="BORRAR TODO"
                className="mt-1.5 w-full rounded-xl border border-rose-400/40 bg-black/45 px-3 py-2.5 font-mono text-sm text-rose-100"
              />
            </div>

            {purgeError ? (
              <p role="alert" className="mt-2.5 text-xs font-medium text-rose-300">
                {purgeError}
              </p>
            ) : null}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setPurgeAllOpen(false)}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-amber-100 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handlePurge('all')}
                disabled={purging || purgeConfirmText.trim() !== 'BORRAR TODO'}
                className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {purging ? 'Borrando...' : 'Confirmar borrado'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
