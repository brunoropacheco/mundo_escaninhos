// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell';
import { OfflineProvider } from '@/components/offline-provider';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import AlunosPage from '@app/(app)/alunos/page';
import MapaPage from '@app/(app)/mapa/page';
import SenhasPage from '@app/(app)/senhas/page';
import LoginPage from '@app/login/page';

let mockPathname = '/alunos';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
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
          <AlunosPage />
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
          <AlunosPage />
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
          <AlunosPage />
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
          <AlunosPage />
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
});
