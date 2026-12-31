// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell';
import { OfflineProvider } from '@/components/offline-provider';
import { StudentCard } from '@/components/student-card';
import { StudentsListView } from '@/components/students-list-view';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import type { StudentListItem, UnitKpis } from '@/modules/students/queries';
import MapaPage from '@app/(app)/mapa/page';
import SenhasPage from '@app/(app)/senhas/page';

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

const ACTIVE_UNITS: ActiveSchoolUnit[] = [
  {
    id: 'u-esnasp',
    slug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    status: 'active',
    referenceAnnualPriceCents: 13000,
    displayOrder: 1,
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
    id: 'u-csa',
    slug: 'colegio-santo-antonio-unidade-unica',
    institutionName: 'Colégio Santo Antônio',
    unitName: 'Unidade Única',
    status: 'active',
    referenceAnnualPriceCents: 16000,
    displayOrder: 2,
    sectorCount: 2,
    blockCount: 13,
    totalLockers: 208,
    sectors: [
      {
        id: 's-pref',
        name: 'Acima da Prefeitura',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 64,
        blockCount: 4,
        totalLockers: 64,
      },
    ],
  },
];

const INITIAL_KPIS: Record<string, UnitKpis> = {
  'u-esnasp': {
    schoolUnitId: 'u-esnasp',
    freeLockersCount: 61,
    paidUnallocatedCount: 3,
    pendingPaymentCount: 4,
  },
  'u-csa': {
    schoolUnitId: 'u-csa',
    freeLockersCount: 208,
    paidUnallocatedCount: 0,
    pendingPaymentCount: 0,
  },
};

const SAMPLE_STUDENTS: StudentListItem[] = [
  {
    id: 'st-joao-1',
    cycleYear: 2027,
    schoolUnitId: 'u-esnasp',
    schoolUnitSlug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    referenceAnnualPriceCents: 13000,
    fullName: 'João Pedro',
    grade: '7º Ano',
    shift: 'Manhã',
    guardianName: 'Carla Silva',
    desiredSectorId: 's-esnasp',
    desiredSectorName: 'Setor Único',
    heightLabel: '1,58',
    paymentStatus: 'paid',
    paidAt: '2027-01-10T12:00:00.000Z',
    allocatedLockerId: null,
    allocatedLockerNumber: null,
    possibleDuplicate: true,
    submittedAt: '2027-01-09T10:00:00.000Z',
  },
  {
    id: 'st-joao-2',
    cycleYear: 2027,
    schoolUnitId: 'u-esnasp',
    schoolUnitSlug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    referenceAnnualPriceCents: 13000,
    fullName: 'Joao  Pedro',
    grade: '6º Ano',
    shift: 'Tarde',
    guardianName: 'Marcos Silva',
    desiredSectorId: null,
    desiredSectorName: null,
    heightLabel: '1,44',
    paymentStatus: 'pending',
    paidAt: null,
    allocatedLockerId: null,
    allocatedLockerNumber: null,
    possibleDuplicate: true,
    submittedAt: '2027-01-09T11:00:00.000Z',
  },
  {
    id: 'st-sofia',
    cycleYear: 2027,
    schoolUnitId: 'u-esnasp',
    schoolUnitSlug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    referenceAnnualPriceCents: 13000,
    fullName: 'Sofia Almeida',
    grade: '8º Ano',
    shift: 'Manhã',
    guardianName: 'Helena Almeida',
    desiredSectorId: 's-esnasp',
    desiredSectorName: 'Setor Único',
    heightLabel: '1,62',
    paymentStatus: 'paid',
    paidAt: '2027-01-10T13:00:00.000Z',
    allocatedLockerId: 'l-42',
    allocatedLockerNumber: 42,
    possibleDuplicate: false,
    submittedAt: '2027-01-09T12:00:00.000Z',
  },
];

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value,
  });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

describe('Mini-Dashboard global, listagem de alunos, filtros, duplicidades e offline (E02-REQ-01..05)', () => {
  beforeEach(() => {
    mockPathname = '/alunos';
    mockSearchParams = new URLSearchParams();
    mockRouterReplace.mockReset();
    mockRouterPush.mockReset();
    mockRouterRefresh.mockReset();
    window.history.replaceState(null, '', '/alunos');
    window.localStorage.clear();
    setNavigatorOnline(true);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('exibe Mini-Dashboard clicável em /alunos, /mapa e /senhas com destaque índigo em Pagos sem armário e navegação em 1 toque (E02-REQ-01)', () => {
    mockPathname = '/mapa';
    const { rerender } = render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <MapaPage />
        </AppShell>
      </OfflineProvider>
    );

    const kpiRegion = screen.getByRole('region', { name: 'Indicadores da unidade' });
    const freeLink = within(kpiRegion).getByRole('link', { name: /61\s*Escaninhos livres/i });
    const priorityBtn = within(kpiRegion).getByRole('button', {
      name: /3\s*Pagos sem armário/i,
    });
    const pendingBtn = within(kpiRegion).getByRole('button', {
      name: /4\s*Aguardando pagto/i,
    });

    expect(freeLink).toHaveAttribute('href', '/mapa');
    expect(freeLink.className).toContain('min-h-[70px]');
    expect(priorityBtn.className).toContain('border-2');
    expect(priorityBtn.className).toContain('border-[var(--brand-primary)]');
    expect(priorityBtn.className).toContain('bg-[var(--brand-soft)]');
    expect(priorityBtn.className).toContain('min-h-[70px]');
    expect(pendingBtn.className).toContain('min-h-[70px]');

    // Toque em Pagos sem armário fora de /alunos navega para /alunos filtrado
    fireEvent.click(priorityBtn);
    expect(mockRouterPush).toHaveBeenCalledWith('/alunos?payment=paid&allocation=unallocated');

    // Também visível em /senhas e toque em Aguardando pagto navega para /alunos?payment=pending
    mockPathname = '/senhas';
    rerender(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <SenhasPage />
        </AppShell>
      </OfflineProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /4\s*Aguardando pagto/i }));
    expect(mockRouterPush).toHaveBeenCalledWith('/alunos?payment=pending');
  });

  it('renderiza cards Pendente, Pago e Armário 42 com Valor ref. só no Pendente, sem Associar escaninho e selo Possível duplicidade (E02-REQ-03, INV-5)', () => {
    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    // Card Pago sem armário (João Pedro)
    const paidCard = screen.getByRole('article', { name: 'Aluno João Pedro' });
    expect(paidCard).toHaveTextContent('7º Ano · Manhã · Resp.: Carla Silva');
    expect(paidCard).toHaveTextContent('Pago');
    expect(paidCard).toHaveTextContent('Setor Desejado: Setor Único');
    expect(paidCard).toHaveTextContent('Altura: 1,58');
    expect(paidCard).toHaveTextContent('Possível duplicidade');
    expect(paidCard).not.toHaveTextContent('Valor ref.');

    // Card Pendente (Joao  Pedro, desiredSectorName = null)
    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    expect(pendingCard).toHaveTextContent('6º Ano · Tarde · Resp.: Marcos Silva');
    expect(pendingCard).toHaveTextContent('Pendente');
    expect(pendingCard).not.toHaveTextContent('Setor Desejado');
    expect(pendingCard).toHaveTextContent('Altura: 1,44');
    expect(pendingCard).toHaveTextContent('Valor ref.: R$ 130,00');
    expect(pendingCard).toHaveTextContent('Possível duplicidade');
    expect(pendingCard).not.toHaveTextContent('Associar escaninho');

    // Card Alocado (Sofia Almeida)
    const allocatedCard = screen.getByRole('article', { name: 'Aluno Sofia Almeida' });
    expect(allocatedCard).toHaveTextContent('Armário 42');
    expect(allocatedCard).toHaveTextContent('Setor Desejado: Setor Único');
    expect(allocatedCard).toHaveTextContent('Altura: 1,62');
    expect(allocatedCard).not.toHaveTextContent('Valor ref.');
    expect(allocatedCard).not.toHaveTextContent('Possível duplicidade');
  });

  it('suporta slot opcional actions em StudentCard para compatibilidade com a história 2.2', () => {
    render(
      <StudentCard
        student={SAMPLE_STUDENTS[0]}
        actions={<button type="button">Ação futura</button>}
      />
    );
    expect(screen.getByRole('button', { name: 'Ação futura' })).toBeInTheDocument();
  });

  it('combina filtros de Pagamento, Alocação, busca sem acentos, KPIs em 1 toque e estados vazios (E02-REQ-02, E02-REQ-04)', () => {
    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    // Toque em Pagos sem armário no Mini-Dashboard filtra imediatamente dentro de /alunos
    fireEvent.click(screen.getByRole('button', { name: /3\s*Pagos sem armário/i }));
    expect(screen.getByRole('article', { name: 'Aluno João Pedro' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Aluno Joao Pedro' })).not.toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Aluno Sofia Almeida' })).not.toBeInTheDocument();
    // Selo Possível duplicidade permanece mesmo com apenas 1 homônimo visível
    expect(screen.getByRole('article', { name: 'Aluno João Pedro' })).toHaveTextContent(
      'Possível duplicidade'
    );

    // Combina busca sem acentos "joao"
    const searchInput = screen.getByRole('searchbox', { name: 'Buscar aluno pelo nome' });
    fireEvent.change(searchInput, { target: { value: 'joao' } });
    expect(screen.getByRole('article', { name: 'Aluno João Pedro' })).toBeInTheDocument();

    // Busca sem resultados exibe estado vazio (a) com botão Limpar filtros
    fireEvent.change(searchInput, { target: { value: 'inexistente' } });
    expect(
      screen.getByText('Nenhum aluno encontrado para este filtro')
    ).toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: 'Limpar filtros' });
    expect(clearBtn.className).toContain('min-h-[48px]');
    fireEvent.click(clearBtn);

    // Restaura todos os alunos da unidade e limpa busca
    expect(searchInput).toHaveValue('');
    expect(screen.getAllByRole('article')).toHaveLength(3);

    // Combina filtro Pago + Alocado nos chips
    const paymentGroup = screen.getByRole('group', { name: 'Filtrar por pagamento' });
    const allocationGroup = screen.getByRole('group', { name: 'Filtrar por alocação' });
    fireEvent.click(within(paymentGroup).getByRole('button', { name: 'Pago' }));
    fireEvent.click(within(allocationGroup).getByRole('button', { name: 'Alocado' }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Aluno Sofia Almeida' })).toBeInTheDocument();

    // Troca para unidade sem alunos sincronizados -> estado vazio (b) com Sincronizar agora
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    fireEvent.click(screen.getByRole('button', { name: /Unidade Única/i }));
    expect(screen.getByText('Nenhum aluno sincronizado nesta unidade')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeEnabled();
  });

  it('mantém consulta, filtros e busca utilizáveis offline enquanto desabilita botões de sync/gravação (E02-REQ-05, AD-7)', () => {
    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS} onSignOut={vi.fn()}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    act(() => {
      setNavigatorOnline(false);
    });

    expect(
      screen.getByText('Sem internet. Consulta disponível; alterações aguardam conexão.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /↻ Sincronizar/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeDisabled();

    // Busca e filtros continuam funcionando normalmente em modo somente leitura
    const searchInput = screen.getByRole('searchbox', { name: 'Buscar aluno pelo nome' });
    fireEvent.change(searchInput, { target: { value: 'joao' } });
    expect(screen.getAllByRole('article')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /4\s*Aguardando pagto/i }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Aluno Joao Pedro' })).toBeInTheDocument();

    // Unidade vazia offline mantém Sincronizar agora desabilitado
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    fireEvent.click(screen.getByRole('button', { name: /Unidade Única/i }));
    expect(screen.getByText('Nenhum aluno sincronizado nesta unidade')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeDisabled();
  });

  it('sincroniza filtros com searchParams na carga direta (aria-pressed), limpa URL em Limpar filtros e responde a novos searchParams após interação prévia', () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    // 1. Carga direta de /alunos?payment=paid&allocation=unallocated marca aria-pressed no MiniDashboard e filtra a lista
    mockSearchParams = new URLSearchParams('payment=paid&allocation=unallocated');
    window.history.replaceState(null, '', '/alunos?payment=paid&allocation=unallocated');
    replaceStateSpy.mockClear();

    const { rerender } = render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    const priorityBtn = screen.getByRole('button', { name: /3\s*Pagos sem armário/i });
    const pendingBtn = screen.getByRole('button', { name: /4\s*Aguardando pagto/i });
    expect(priorityBtn).toHaveAttribute('aria-pressed', 'true');
    expect(pendingBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Aluno João Pedro' })).toBeInTheDocument();

    // 2. Busca sem resultados + clique em "Limpar filtros" limpa a querystring via history.replaceState sem router.push
    const searchInput = screen.getByRole('searchbox', { name: 'Buscar aluno pelo nome' });
    fireEvent.change(searchInput, { target: { value: 'inexistente' } });
    expect(window.location.search).toBe('?payment=paid&allocation=unallocated&q=inexistente');

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(window.location.pathname).toBe('/alunos');
    expect(window.location.search).toBe('');
    expect(replaceStateSpy).toHaveBeenLastCalledWith(window.history.state, '', '/alunos');
    expect(mockRouterPush).not.toHaveBeenCalled();
    expect(priorityBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getAllByRole('article')).toHaveLength(3);

    // 3. Após interação prévia de filtros, navegação para novos searchParams (/alunos?payment=pending) atualiza estado e aria-pressed
    mockSearchParams = new URLSearchParams('payment=pending');
    rerender(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    expect(screen.getByRole('button', { name: /4\s*Aguardando pagto/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: /3\s*Pagos sem armário/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Aluno Joao Pedro' })).toBeInTheDocument();
  });
});
