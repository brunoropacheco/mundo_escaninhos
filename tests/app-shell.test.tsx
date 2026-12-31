// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell';
import { OfflineProvider } from '@/components/offline-provider';
import { StudentsListView } from '@/components/students-list-view';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import MapaPage from '@app/(app)/mapa/page';
import SenhasPage from '@app/(app)/senhas/page';
import LoginPage from '@app/login/page';

let mockPathname = '/alunos';
let mockSearchParams = new URLSearchParams();
const mockRouterReplace = vi.fn();
const mockRouterPush = vi.fn();
const mockRouterRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({
    replace: mockRouterReplace,
    push: mockRouterPush,
    refresh: mockRouterRefresh,
  }),
}));

vi.mock('@app/login/actions', () => ({
  signInWithGoogleAction: vi.fn(),
  switchGoogleAccountAction: vi.fn(),
}));

const MOCK_ACTIVE_UNITS: ActiveSchoolUnit[] = [
  {
    id: 'u-csa',
    slug: 'colegio-santo-antonio-unidade-unica',
    institutionName: 'Colégio Santo Antônio',
    unitName: 'Unidade Única',
    status: 'active',
    referenceAnnualPriceCents: 16000,
    displayOrder: 1,
    sectorCount: 2,
    blockCount: 13,
    totalLockers: 208,
    sectors: [
      {
        id: 's-1',
        name: 'Acima da Prefeitura',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 64,
        blockCount: 4,
        totalLockers: 64,
      },
      {
        id: 's-2',
        name: 'Saída da Rua Alagoas',
        displayOrder: 2,
        lockerNumberStart: 65,
        lockerNumberEnd: 208,
        blockCount: 9,
        totalLockers: 144,
      },
    ],
  },
  {
    id: 'u-floresta',
    slug: 'colegio-batista-mineiro-unidade-floresta',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Floresta',
    status: 'active',
    referenceAnnualPriceCents: 15000,
    displayOrder: 2,
    sectorCount: 4,
    blockCount: 8,
    totalLockers: 128,
    sectors: [],
  },
  {
    id: 'u-castelo',
    slug: 'colegio-batista-mineiro-unidade-castelo',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Castelo',
    status: 'active',
    referenceAnnualPriceCents: 15000,
    displayOrder: 3,
    sectorCount: 2,
    blockCount: 6,
    totalLockers: 96,
    sectors: [],
  },
  {
    id: 'u-belvedere',
    slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Nova Lima Belvedere',
    status: 'active',
    referenceAnnualPriceCents: 22000,
    displayOrder: 5,
    sectorCount: 3,
    blockCount: 6,
    totalLockers: 96,
    sectors: [
      {
        id: 's-b1',
        name: '3º andar',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 32,
        blockCount: 2,
        totalLockers: 32,
      },
    ],
  },
  {
    id: 'u-esnasp',
    slug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    status: 'active',
    referenceAnnualPriceCents: 13000,
    displayOrder: 6,
    sectorCount: 1,
    blockCount: 4,
    totalLockers: 64,
    sectors: [
      {
        id: 's-esnasp',
        name: 'Setor Único',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 64,
        blockCount: 4,
        totalLockers: 64,
      },
    ],
  },
  {
    id: 'u-sjb',
    slug: 'sesi-unidade-sao-joao-batista',
    institutionName: 'SESI',
    unitName: 'Unidade São João Batista',
    status: 'active',
    referenceAnnualPriceCents: 13000,
    displayOrder: 7,
    sectorCount: 2,
    blockCount: 4,
    totalLockers: 64,
    sectors: [],
  },
];

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value,
  });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

describe('Shell PWA, seletor de unidade, modo offline e tela /login (E01-REQ-02, E01-REQ-03, E01-REQ-07, E01-REQ-08)', () => {
  beforeEach(() => {
    mockPathname = '/alunos';
    mockSearchParams = new URLSearchParams();
    mockRouterReplace.mockReset();
    mockRouterPush.mockReset();
    mockRouterRefresh.mockReset();
    window.localStorage.clear();
    setNavigatorOnline(true);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renderiza seletor em 2 linhas, bottom-sheet agrupado com 6 unidades (sem Buritis), Valor ref. BRL e 3 abas com href/aria-current >= 48px (E01-REQ-07)', () => {
    render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    const selectorButton = screen.getByRole('button', { name: 'Trocar unidade escolar' });
    expect(selectorButton).toHaveTextContent('Colégio Santo Antônio');
    expect(selectorButton).toHaveTextContent('Unidade Única');
    expect(selectorButton.className).toContain('min-h-[48px]');

    // Valor de referência visível em BRL
    expect(screen.getByText(/Valor ref\.:/i)).toHaveTextContent('R$ 160,00');

    // Verifica href, aria-current e alvos táteis >= 48px nas abas (desktop + mobile)
    const alunosLinks = screen.getAllByRole('link', { name: /Alunos/i });
    const mapaLinks = screen.getAllByRole('link', { name: /Mapa/i });
    const senhasLinks = screen.getAllByRole('link', { name: /Senhas/i });

    expect(alunosLinks).toHaveLength(2);
    expect(mapaLinks).toHaveLength(2);
    expect(senhasLinks).toHaveLength(2);

    for (const link of alunosLinks) {
      expect(link).toHaveAttribute('href', '/alunos');
      expect(link).toHaveAttribute('aria-current', 'page');
      expect(link.className).toMatch(/min-h-\[(48|52)px\]/);
    }
    for (const link of mapaLinks) {
      expect(link).toHaveAttribute('href', '/mapa');
      expect(link).not.toHaveAttribute('aria-current');
      expect(link.className).toMatch(/min-h-\[(48|52)px\]/);
    }
    for (const link of senhasLinks) {
      expect(link).toHaveAttribute('href', '/senhas');
      expect(link).not.toHaveAttribute('aria-current');
      expect(link.className).toMatch(/min-h-\[(48|52)px\]/);
    }

    // Abre bottom-sheet e verifica agrupamento e ausência de Unidade Buritis
    fireEvent.click(selectorButton);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Colégio Santo Antônio');
    expect(dialog).toHaveTextContent('Colégio Batista Mineiro');
    expect(dialog).toHaveTextContent('SESI');
    expect(dialog).toHaveTextContent('Unidade Única');
    expect(dialog).toHaveTextContent('Unidade Nova Lima Belvedere');
    expect(dialog).not.toHaveTextContent('Buritis');

    // Troca unidade preservando aba atual (/alunos) e persistindo em localStorage
    fireEvent.click(screen.getByRole('button', { name: /Unidade Nova Lima Belvedere/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(selectorButton).toHaveTextContent('Unidade Nova Lima Belvedere');
    expect(screen.getByText(/Valor ref\.:/i)).toHaveTextContent('R$ 220,00');
    expect(screen.getByRole('heading', { name: 'Alunos' })).toBeInTheDocument();
    expect(window.localStorage.getItem('mundo_escaninhos_active_unit_slug')).toBe(
      'colegio-batista-mineiro-unidade-nova-lima-belvedere'
    );
  });

  it('preserva aba ativa em MapaPage e SenhasPage ao trocar de unidade e faz fallback seguro de slug pending_setup', () => {
    // Slug inativo (Buritis) no localStorage deve cair na primeira unidade ativa
    window.localStorage.setItem(
      'mundo_escaninhos_active_unit_slug',
      'colegio-batista-mineiro-unidade-buritis'
    );

    mockPathname = '/mapa';
    const { rerender } = render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS}>
          <MapaPage />
        </AppShell>
      </OfflineProvider>
    );

    expect(screen.getByRole('heading', { name: 'Mapa de Escaninhos' })).toBeInTheDocument();
    expect(screen.getByText(/Estrutura física pronta para Unidade Única/i)).toBeInTheDocument();

    // Troca para Belvedere mantendo aba Mapa ativa
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    fireEvent.click(screen.getByRole('button', { name: /Unidade Nova Lima Belvedere/i }));
    expect(screen.getByRole('heading', { name: 'Mapa de Escaninhos' })).toBeInTheDocument();
    expect(
      screen.getByText(/Estrutura física pronta para Unidade Nova Lima Belvedere/i)
    ).toBeInTheDocument();
    expect(screen.getByText('3º andar')).toBeInTheDocument();

    // Navega para /senhas preservando a unidade selecionada em localStorage
    mockPathname = '/senhas';
    rerender(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS}>
          <SenhasPage />
        </AppShell>
      </OfflineProvider>
    );
    expect(screen.getByRole('heading', { name: 'Senhas dos Cadeados' })).toBeInTheDocument();
    expect(screen.getByText(/3º andar: 1–32/i)).toBeInTheDocument();
  });

  it('usa singular "1 setor" quando unidade tem um setor cujo nome não é Setor Único', () => {
    const singleNamedSectorUnit: ActiveSchoolUnit[] = [
      {
        ...MOCK_ACTIVE_UNITS[0],
        sectorCount: 1,
        sectors: [
          {
            id: 's-single',
            name: 'Prédio Central',
            displayOrder: 1,
            lockerNumberStart: 1,
            lockerNumberEnd: 16,
            blockCount: 1,
            totalLockers: 16,
          },
        ],
      },
    ];

    render(
      <OfflineProvider>
        <AppShell units={singleNamedSectorUnit}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    expect(screen.getByText(/208 escaninhos · 1 setor$/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('208 escaninhos · 1 setor');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('1 setores');
  });

  it('ativa faixa offline e desabilita Sincronizar e Sair quando navigator.onLine = false (E01-REQ-08)', async () => {
    const onSignOut = vi.fn().mockResolvedValue(undefined);
    render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS} onSignOut={onSignOut}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    const headerSync = screen.getByRole('button', { name: /↻ Sincronizar/i });
    const emptySync = screen.getByRole('button', { name: 'Sincronizar agora' });
    const signOutBtn = screen.getByRole('button', { name: 'Sair da conta' });
    expect(headerSync).toBeEnabled();
    expect(emptySync).toBeEnabled();
    expect(signOutBtn).toBeEnabled();

    act(() => {
      setNavigatorOnline(false);
    });

    await waitFor(() => {
      expect(
        screen.getByText('Sem internet. Consulta disponível; alterações aguardam conexão.')
      ).toBeInTheDocument();
    });

    expect(headerSync).toBeDisabled();
    expect(emptySync).toBeDisabled();
    expect(signOutBtn).toBeDisabled();
    expect(screen.getByText('Unidade Única')).toBeInTheDocument();
  });

  it('limpa caches ao sair da conta e recupera botão Sair em caso de erro (LGPD)', async () => {
    const deleteSpy = vi.fn().mockResolvedValue(true);
    const keysSpy = vi.fn().mockResolvedValue(['mundo-escaninhos-readonly-v1']);
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { keys: keysSpy, delete: deleteSpy },
    });

    const onSignOut = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(undefined);

    render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS} onSignOut={onSignOut}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    const signOutBtn = screen.getByRole('button', { name: 'Sair da conta' });
    fireEvent.click(signOutBtn);

    await waitFor(() => {
      expect(
        screen.getByText('Não foi possível sair agora. Tente novamente.')
      ).toBeInTheDocument();
      expect(signOutBtn).toBeEnabled();
    });

    fireEvent.click(signOutBtn);
    await waitFor(() => {
      expect(keysSpy).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalledWith('mundo-escaninhos-readonly-v1');
      expect(onSignOut).toHaveBeenCalledTimes(2);
    });
  });

  it('renderiza mensagens de bloqueio, sessão expirada e parâmetros duplicados na página /login (E01-REQ-02, E01-REQ-03)', async () => {
    const deniedElement = await LoginPage({
      searchParams: Promise.resolve({ error: ['AccessDenied', 'Other'] }),
    });
    render(deniedElement);
    expect(screen.getByText('Esta conta Google não tem permissão')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar conta' })).toBeInTheDocument();

    cleanup();

    const expiredElement = await LoginPage({
      searchParams: Promise.resolve({ reason: ['expired'] }),
    });
    render(expiredElement);
    expect(screen.getByText('Entre novamente para continuar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument();

    cleanup();

    const otherErrorWithExpired = await LoginPage({
      searchParams: Promise.resolve({ error: 'Configuration', reason: 'expired' }),
    });
    render(otherErrorWithExpired);
    expect(
      screen.getByText('Não foi possível concluir o login com o Google. Tente novamente.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Entre novamente para continuar')).not.toBeInTheDocument();
  });

  it('aciona sincronização real com estado Sincronizando..., exibe horário America/Sao_Paulo, contagem da unidade ativa e banner âmbar em divergência parcial (E01-REQ-10, E01-REQ-13)', async () => {
    let resolveSync!: (value: {
      ok: true;
      data: {
        cycleYear: number;
        syncedAt: string;
        totalRowsRead: number;
        importedCount: number;
        insertedCount: number;
        updatedCount: number;
        unmatchedCount: number;
        invalidRowCount: number;
        activeUnitCounts: Record<string, number>;
      };
    }) => void;

    const onSync = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSync = resolve;
        })
    );

    render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS} onSync={onSync}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    const headerSync = screen.getByRole('button', { name: /↻ Sincronizar/i });
    fireEvent.click(headerSync);

    expect(headerSync).toBeDisabled();
    expect(headerSync).toHaveTextContent('Sincronizando...');
    expect(onSync).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSync({
        ok: true,
        data: {
          cycleYear: 2027,
          // 12:14 UTC => 09:14 em America/Sao_Paulo
          syncedAt: '2027-01-15T12:14:00.000Z',
          totalRowsRead: 5,
          importedCount: 3,
          insertedCount: 3,
          updatedCount: 0,
          unmatchedCount: 2,
          invalidRowCount: 0,
          activeUnitCounts: {
            'u-csa': 3,
            'u-floresta': 0,
          },
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByText(/Atualizado 09:14/i)).toBeInTheDocument();
    });

    // Banner âmbar exato da matriz (E01-REQ-13)
    expect(
      screen.getByText(
        '2 cadastros da planilha não reconhecem a unidade. Verifique Colégio e Unidade.'
      )
    ).toBeInTheDocument();

    // Contagem neutra na aba Alunos sem expor Buritis ou PII e refresh do App Router disparado
    expect(screen.getByText('3 alunos sincronizados nesta unidade')).toBeInTheDocument();
    expect(mockRouterRefresh).toHaveBeenCalledTimes(1);
    expect(document.body).not.toHaveTextContent('Buritis');
  });

  it('exibe faixa vermelha com Tentar novamente preservando horário/contagem anteriores em caso de falha e recupera ao tentar novamente (E01-REQ-14)', async () => {
    const onSync = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        code: 'SHEETS_TIMEOUT',
        message: 'Não foi possível atualizar a planilha. Dados anteriores preservados.',
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          cycleYear: 2027,
          syncedAt: '2027-01-15T13:45:00.000Z',
          totalRowsRead: 4,
          importedCount: 4,
          insertedCount: 1,
          updatedCount: 3,
          unmatchedCount: 0,
          invalidRowCount: 0,
          activeUnitCounts: { 'u-csa': 4 },
        },
      });

    render(
      <OfflineProvider>
        <AppShell
          units={MOCK_ACTIVE_UNITS}
          initialSyncedAt="2027-01-15T12:14:00.000Z"
          initialStudentCounts={{ 'u-csa': 3 }}
          onSync={onSync}
        >
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    expect(screen.getByText(/Atualizado 09:14/i)).toBeInTheDocument();
    expect(screen.getByText('3 alunos sincronizados nesta unidade')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /↻ Sincronizar/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível atualizar a planilha. Dados anteriores preservados.'
      );
    });

    // Dados anteriores preservados
    expect(screen.getByText(/Atualizado 09:14/i)).toBeInTheDocument();
    expect(screen.getByText('3 alunos sincronizados nesta unidade')).toBeInTheDocument();

    // Botão Tentar novamente dispara retry e limpa a faixa vermelha ao recuperar
    const retryBtn = screen.getByRole('button', { name: 'Tentar novamente' });
    expect(retryBtn.className).toContain('min-h-[48px]');
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText(/Atualizado 10:45/i)).toBeInTheDocument();
      expect(screen.getByText('4 alunos sincronizados nesta unidade')).toBeInTheDocument();
    });
    expect(onSync).toHaveBeenCalledTimes(2);
  });

  it('trata rejeição de onSync em Sincronizar agora, dedupa duplo clique rápido, exibe aviso de invalidRowCount e redireciona em UNAUTHORIZED limpando caches', async () => {
    const deleteSpy = vi.fn().mockResolvedValue(true);
    const keysSpy = vi.fn().mockResolvedValue(['mundo-escaninhos-readonly-v1']);
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { keys: keysSpy, delete: deleteSpy },
    });

    // 1. Duplo clique rápido síncrono dispara onSync apenas 1 vez e trata promessa rejeitada no botão "Sincronizar agora"
    let rejectFirst!: (err: Error) => void;
    const onSync = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectFirst = reject;
          })
      )
      .mockResolvedValueOnce({
        ok: true,
        data: {
          cycleYear: 2027,
          syncedAt: '2027-01-15T14:00:00.000Z',
          totalRowsRead: 4,
          importedCount: 3,
          insertedCount: 3,
          updatedCount: 0,
          unmatchedCount: 0,
          invalidRowCount: 1,
          activeUnitCounts: { 'u-csa': 3 },
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Entre novamente para continuar.',
      });

    const { rerender } = render(
      <OfflineProvider>
        <AppShell units={MOCK_ACTIVE_UNITS} onSync={onSync}>
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );

    const alunosSyncBtn = screen.getByRole('button', { name: 'Sincronizar agora' });
    fireEvent.click(alunosSyncBtn);
    fireEvent.click(alunosSyncBtn);
    expect(onSync).toHaveBeenCalledTimes(1);
    expect(alunosSyncBtn).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      rejectFirst(new Error('network crash'));
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível atualizar a planilha. Dados anteriores preservados.'
      );
      expect(alunosSyncBtn).toHaveAttribute('aria-busy', 'false');
    });

    // 2. Sucesso com invalidRowCount > 0 mostra aviso âmbar conciso sem PII
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => {
      expect(
        screen.getByText(
          '1 cadastro da planilha possui dados obrigatórios incompletos ou telefone inválido e foi ignorado.'
        )
      ).toBeInTheDocument();
      expect(screen.getByText('3 alunos sincronizados nesta unidade')).toBeInTheDocument();
    });

    // 3. Atualização de props initialSyncedAt / initialStudentCounts sincroniza estado no refresh
    rerender(
      <OfflineProvider>
        <AppShell
          units={MOCK_ACTIVE_UNITS}
          initialSyncedAt="2027-01-15T15:30:00.000Z"
          initialStudentCounts={{ 'u-csa': 7 }}
          onSync={onSync}
        >
          <StudentsListView initialStudents={[]} />
        </AppShell>
      </OfflineProvider>
    );
    expect(screen.getByText(/Atualizado 12:30/i)).toBeInTheDocument();
    expect(screen.getByText('7 alunos sincronizados nesta unidade')).toBeInTheDocument();

    // 4. UNAUTHORIZED limpa caches offline e redireciona para /login?reason=expired sem mostrar "Tentar novamente"
    fireEvent.click(screen.getByRole('button', { name: /↻ Sincronizar/i }));
    await waitFor(() => {
      expect(keysSpy).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalledWith('mundo-escaninhos-readonly-v1');
      expect(mockRouterReplace).toHaveBeenCalledWith('/login?reason=expired');
    });
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).not.toBeInTheDocument();
  });
});
