// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/app-shell';
import { OfflineProvider } from '@/components/offline-provider';
import { StudentCard } from '@/components/student-card';
import { StudentsListView } from '@/components/students-list-view';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import type { UpdateStudentPaymentResult } from '@/modules/students/payment';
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
    whatsapp: {
      guardianUrl: 'https://wa.me/5531999991111',
      studentUrl: 'https://wa.me/5531999991111',
      hasDistinctStudent: false,
      primaryUrl: 'https://wa.me/5531999991111',
    },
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
    whatsapp: {
      guardianUrl: 'https://wa.me/5531999992222',
      studentUrl: 'https://wa.me/5531988883333',
      hasDistinctStudent: true,
      primaryUrl: 'https://wa.me/5531999992222',
    },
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
    whatsapp: {
      guardianUrl: null,
      studentUrl: null,
      hasDistinctStudent: false,
      primaryUrl: null,
    },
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

  it('renderiza cards Pendente, Pago e Armário 42 com Valor ref. só no Pendente, Associar escaninho só no Pago sem armário e Cartão de Senha só no Alocado (E02-REQ-03, E02-REQ-08, INV-5)', () => {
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
    const assocLink = within(paidCard).getByRole('link', { name: 'Associar escaninho' });
    expect(assocLink).toHaveAttribute('href', '/mapa?aluno=st-joao-1');
    expect(assocLink.className).toContain('min-h-[48px]');
    expect(within(paidCard).getByRole('button', { name: 'Desmarcar Pago' })).toBeInTheDocument();
    expect(within(paidCard).queryByRole('button', { name: 'Cartão de Senha' })).not.toBeInTheDocument();

    // Card Pendente (Joao  Pedro, desiredSectorName = null)
    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    expect(pendingCard).toHaveTextContent('6º Ano · Tarde · Resp.: Marcos Silva');
    expect(pendingCard).toHaveTextContent('Pendente');
    expect(pendingCard).not.toHaveTextContent('Setor Desejado');
    expect(pendingCard).toHaveTextContent('Altura: 1,44');
    expect(pendingCard).toHaveTextContent('Valor ref.: R$ 130,00');
    expect(pendingCard).toHaveTextContent('Possível duplicidade');
    expect(pendingCard).not.toHaveTextContent('Associar escaninho');
    expect(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' })).toBeInTheDocument();
    expect(within(pendingCard).queryByRole('button', { name: 'Cartão de Senha' })).not.toBeInTheDocument();

    // Card Alocado (Sofia Almeida)
    const allocatedCard = screen.getByRole('article', { name: 'Aluno Sofia Almeida' });
    expect(allocatedCard).toHaveTextContent('Armário 42');
    expect(allocatedCard).toHaveTextContent('Setor Desejado: Setor Único');
    expect(allocatedCard).toHaveTextContent('Altura: 1,62');
    expect(allocatedCard).not.toHaveTextContent('Valor ref.');
    expect(allocatedCard).not.toHaveTextContent('Possível duplicidade');
    expect(allocatedCard).not.toHaveTextContent('Associar escaninho');
    const cardHookBtn = within(allocatedCard).getByRole('button', { name: 'Cartão de Senha' });
    expect(cardHookBtn.className).toContain('min-h-[48px]');
    fireEvent.click(cardHookBtn);
    expect(
      screen.getByText('Cartão de Senha estará disponível na próxima etapa.')
    ).toBeInTheDocument();
  });

  it('suporta slot opcional actions em StudentCard', () => {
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

  it('mantém consulta, filtros, busca e Lista p/ escola utilizáveis offline enquanto desabilita mutações de sync/pagamento (E02-REQ-05, E02-REQ-06, AD-7)', () => {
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
    expect(screen.getByRole('button', { name: 'Marcar como Pago' })).toBeDisabled();
    for (const unmarkBtn of screen.getAllByRole('button', { name: 'Desmarcar Pago' })) {
      expect(unmarkBtn).toBeDisabled();
    }

    // Lista p/ escola permanece habilitada offline (AD-7)
    expect(screen.getByRole('button', { name: 'Lista p/ escola' })).toBeEnabled();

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

describe('Pagamento com guarda B1, WhatsApp, Lista Escolar e exclusividade de sheets (E02-REQ-06..09)', () => {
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

  it('marca como Pago com anti-duplo-toque, remove Valor ref., atualiza KPIs, libera Associar escaninho e permite reverter sem armário (E02-REQ-06, INV-5)', async () => {
    let resolveMarkPaid!: (res: UpdateStudentPaymentResult) => void;
    const onUpdatePayment = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<UpdateStudentPaymentResult>((resolve) => {
            resolveMarkPaid = resolve;
          })
      )
      .mockResolvedValueOnce({
        ok: true,
        data: {
          studentId: 'st-joao-2',
          schoolUnitId: 'u-esnasp',
          paymentStatus: 'pending',
          paidAt: null,
          unitKpis: {
            schoolUnitId: 'u-esnasp',
            freeLockersCount: 61,
            paidUnallocatedCount: 3,
            pendingPaymentCount: 4,
          },
        },
      });

    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView
            initialStudents={SAMPLE_STUDENTS}
            onUpdatePayment={onUpdatePayment}
          />
        </AppShell>
      </OfflineProvider>
    );

    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    const markPaidBtn = within(pendingCard).getByRole('button', { name: 'Marcar como Pago' });

    // Duplo toque rápido síncrono dispara apenas 1 chamada graças à guarda useRef
    fireEvent.click(markPaidBtn);
    fireEvent.click(markPaidBtn);
    expect(onUpdatePayment).toHaveBeenCalledTimes(1);
    expect(onUpdatePayment).toHaveBeenCalledWith({
      studentId: 'st-joao-2',
      paymentStatus: 'paid',
    });

    await act(async () => {
      resolveMarkPaid({
        ok: true,
        data: {
          studentId: 'st-joao-2',
          schoolUnitId: 'u-esnasp',
          paymentStatus: 'paid',
          paidAt: '2027-01-12T15:00:00.000Z',
          unitKpis: {
            schoolUnitId: 'u-esnasp',
            freeLockersCount: 61,
            paidUnallocatedCount: 4,
            pendingPaymentCount: 3,
          },
        },
      });
    });

    // Toast, remoção de Valor ref., atualização imediata dos KPIs e liberação de Associar escaninho
    await waitFor(() => {
      expect(screen.getByText('Pagamento salvo para Joao Pedro!')).toBeInTheDocument();
    });

    const updatedCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    expect(updatedCard).not.toHaveTextContent('Valor ref.');
    expect(within(updatedCard).getByRole('link', { name: 'Associar escaninho' })).toHaveAttribute(
      'href',
      '/mapa?aluno=st-joao-2'
    );

    const kpiRegion = screen.getByRole('region', { name: 'Indicadores da unidade' });
    expect(
      within(kpiRegion).getByRole('button', { name: /4\s*Pagos sem armário/i })
    ).toBeInTheDocument();
    expect(
      within(kpiRegion).getByRole('button', { name: /3\s*Aguardando pagto/i })
    ).toBeInTheDocument();
    expect(mockRouterRefresh).toHaveBeenCalledTimes(1);

    // Reversão paid -> pending sem armário restaura Valor ref. e KPIs
    fireEvent.click(within(updatedCard).getByRole('button', { name: 'Desmarcar Pago' }));
    await waitFor(() => {
      expect(
        screen.getByText('Pagamento marcado como pendente para Joao Pedro.')
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('article', { name: 'Aluno Joao Pedro' })).toHaveTextContent(
      'Valor ref.: R$ 130,00'
    );
    expect(
      within(kpiRegion).getByRole('button', { name: /3\s*Pagos sem armário/i })
    ).toBeInTheDocument();
    expect(
      within(kpiRegion).getByRole('button', { name: /4\s*Aguardando pagto/i })
    ).toBeInTheDocument();
  });

  it('aciona guarda B1 na UI em aluno alocado e também quando o servidor devolve ALLOCATION_ACTIVE_B1 por estado desatualizado (E02-REQ-07, AD-5)', async () => {
    const onUpdatePayment = vi.fn().mockResolvedValueOnce({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });

    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView
            initialStudents={SAMPLE_STUDENTS}
            onUpdatePayment={onUpdatePayment}
          />
        </AppShell>
      </OfflineProvider>
    );

    // 1. Bloqueio imediato na UI para aluno alocado (Sofia Almeida - Armário 42) sem chamar servidor
    const allocatedCard = screen.getByRole('article', { name: 'Aluno Sofia Almeida' });
    fireEvent.click(within(allocatedCard).getByRole('button', { name: 'Desmarcar Pago' }));

    expect(onUpdatePayment).not.toHaveBeenCalled();
    const b1Dialog = screen.getByRole('dialog');
    expect(b1Dialog).toHaveTextContent(
      'Libere o armário 42 antes de remover o pagamento.'
    );
    const releaseLink = within(b1Dialog).getByRole('link', { name: 'Liberar armário' });
    expect(releaseLink).toHaveAttribute('href', '/mapa?armario=42');
    expect(releaseLink.className).toContain('min-h-[48px]');

    fireEvent.click(within(b1Dialog).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 2. Estado desatualizado no cliente (João Pedro aparece sem armário, mas servidor devolve ALLOCATION_ACTIVE_B1)
    const paidCard = screen.getByRole('article', { name: 'Aluno João Pedro' });
    fireEvent.click(within(paidCard).getByRole('button', { name: 'Desmarcar Pago' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'Libere o armário 42 antes de remover o pagamento.'
      );
    });
    expect(screen.getByRole('link', { name: 'Liberar armário' })).toHaveAttribute(
      'href',
      '/mapa?armario=42'
    );
    expect(mockRouterRefresh).toHaveBeenCalled();
  });

  it('limpa caches offline e redireciona para /login?reason=expired ao receber UNAUTHORIZED no pagamento (INV-1, INV-2)', async () => {
    const deleteSpy = vi.fn().mockResolvedValue(true);
    const keysSpy = vi.fn().mockResolvedValue(['mundo-escaninhos-readonly-v1']);
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { keys: keysSpy, delete: deleteSpy },
    });

    const onUpdatePayment = vi.fn().mockResolvedValueOnce({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView
            initialStudents={SAMPLE_STUDENTS}
            onUpdatePayment={onUpdatePayment}
          />
        </AppShell>
      </OfflineProvider>
    );

    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    fireEvent.click(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' }));

    await waitFor(() => {
      expect(keysSpy).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalledWith('mundo-escaninhos-readonly-v1');
      expect(mockRouterReplace).toHaveBeenCalledWith('/login?reason=expired');
    });
  });

  it('renderiza WhatsApp direto, sheet de escolha Responsável/Aluno e botão desabilitado quando ausente (E02-REQ-08)', () => {
    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView initialStudents={SAMPLE_STUDENTS} />
        </AppShell>
      </OfflineProvider>
    );

    // 1. Número único -> link direto wa.me
    const paidCard = screen.getByRole('article', { name: 'Aluno João Pedro' });
    const directWaLink = within(paidCard).getByRole('link', { name: 'WhatsApp' });
    expect(directWaLink).toHaveAttribute('href', 'https://wa.me/5531999991111');
    expect(directWaLink).toHaveAttribute('target', '_blank');
    expect(directWaLink).toHaveAttribute('rel', 'noopener noreferrer');

    // 2. Número do aluno distinto -> abre sheet Responsável / Aluno
    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    fireEvent.click(within(pendingCard).getByRole('button', { name: 'WhatsApp' }));

    const waDialog = screen.getByRole('dialog');
    expect(within(waDialog).getByRole('link', { name: /WhatsApp do Responsável/i })).toHaveAttribute(
      'href',
      'https://wa.me/5531999992222'
    );
    expect(within(waDialog).getByRole('link', { name: /WhatsApp do Aluno/i })).toHaveAttribute(
      'href',
      'https://wa.me/5531988883333'
    );
    fireEvent.click(within(waDialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 3. Telefone ausente/inválido -> botão desabilitado sem erro
    const allocatedCard = screen.getByRole('article', { name: 'Aluno Sofia Almeida' });
    expect(within(allocatedCard).getByRole('button', { name: 'WhatsApp' })).toBeDisabled();
  });

  it('abre Lista p/ escola (alocados vs. vazia), copia lista com fallback amigável, exporta CSV UTF-8 BOM offline e respeita no máximo 1 sheet aberto (E02-REQ-09, AD-7)', async () => {
    const writeTextMock = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('clipboard blocked'));
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    const createdBlobs: Blob[] = [];
    const createObjectUrlSpy = vi.fn((blob: Blob) => {
      createdBlobs.push(blob);
      return 'blob:lista-escaninhos';
    });
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrlSpy,
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const onOpenSchoolReport = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        schoolUnitId: 'u-esnasp',
        coverage: { allocatedCount: 1, paidCount: 2, coveragePct: 50 },
      },
    });

    render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView
            initialStudents={SAMPLE_STUDENTS}
            onOpenSchoolReport={onOpenSchoolReport}
          />
        </AppShell>
      </OfflineProvider>
    );

    // Abre Lista p/ escola na unidade ESNASP (1 aluno alocado: Sofia Almeida - Armário 42)
    fireEvent.click(screen.getByRole('button', { name: 'Lista p/ escola' }));
    expect(onOpenSchoolReport).toHaveBeenCalledWith({ unitId: 'u-esnasp' });

    const reportDialog = screen.getByRole('dialog');
    expect(reportDialog).toHaveTextContent('SESI — Unidade São Paulo / ESNASP');
    expect(reportDialog).toHaveTextContent('Sofia Almeida');
    expect(reportDialog).toHaveTextContent('8º Ano · Manhã');
    expect(reportDialog).toHaveTextContent('Escaninho 42');
    expect(reportDialog).not.toHaveTextContent('João Pedro');

    // Copiar lista com sucesso -> toast
    fireEvent.click(within(reportDialog).getByRole('button', { name: 'Copiar lista' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Lista copiada!')).toBeInTheDocument();
    });
    expect(writeTextMock.mock.calls[0]?.[0]).toContain('SESI — Unidade São Paulo / ESNASP (2027)');
    expect(writeTextMock.mock.calls[0]?.[0]).toContain('Sofia Almeida | 8º Ano | Manhã | 42');

    // Falha de clipboard -> aviso amigável inline + textarea selecionável para cópia manual
    fireEvent.click(within(reportDialog).getByRole('button', { name: 'Copiar lista' }));
    await waitFor(() => {
      expect(within(reportDialog).getByRole('alert')).toHaveTextContent(
        'Não foi possível copiar automaticamente.'
      );
    });
    const fallbackTextarea = within(reportDialog).getByRole('textbox', {
      name: 'Texto da lista escolar para cópia manual',
    });
    expect(fallbackTextarea).toHaveValue(
      'SESI — Unidade São Paulo / ESNASP (2027)\nNome | Série | Turno | Nº do Escaninho\nSofia Almeida | 8º Ano | Manhã | 42'
    );

    // Fica offline -> Exportar CSV continua funcionando com UTF-8 BOM e separador ; (revoke adiado para Safari)
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    act(() => {
      setNavigatorOnline(false);
    });
    fireEvent.click(within(reportDialog).getByRole('button', { name: 'Exportar CSV' }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).not.toHaveBeenCalled();
    const revokeCall = setTimeoutSpy.mock.calls.find((call) => call[1] === 1000);
    expect(revokeCall).toBeDefined();
    (revokeCall?.[0] as () => void)();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:lista-escaninhos');
    const csvText = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const bytes = new Uint8Array(reader.result as ArrayBuffer);
        expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
        resolve(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(createdBlobs[0]!);
    });
    expect(csvText.startsWith('\uFEFFNome;Série;Turno;Nº do Escaninho\r\n')).toBe(true);
    expect(csvText).toContain('Sofia Almeida;8º Ano;Manhã;42');

    // Exclusividade de sheets: abrir Seletor de Unidade fecha Lista p/ escola (máximo 1 dialog aberto)
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog')).toHaveTextContent('Selecionar Unidade Escolar');

    // Troca para Unidade Única (0 alocados) offline e abre Lista p/ escola -> onOpenSchoolReport suprimido offline
    fireEvent.click(screen.getByRole('button', { name: /Unidade Única/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Lista p/ escola' }));
    expect(onOpenSchoolReport).toHaveBeenCalledTimes(1);

    const emptyReportDialog = screen.getByRole('dialog');
    expect(emptyReportDialog).toHaveTextContent('Colégio Santo Antônio — Unidade Única');
    expect(emptyReportDialog).toHaveTextContent('Nenhum aluno alocado nesta unidade ainda');
    expect(within(emptyReportDialog).getByRole('button', { name: 'Copiar lista' })).toBeDisabled();
    expect(within(emptyReportDialog).getByRole('button', { name: 'Exportar CSV' })).toBeDisabled();
  });

  it('trata erro não-B1, rejeição de promise, invalidação de overrides no rerender, UNAUTHORIZED no relatório, clipboard ausente, Escape/backdrop, exclusividade reversa e fallback studentUrl', async () => {
    const deleteSpy = vi.fn().mockResolvedValue(true);
    const keysSpy = vi.fn().mockResolvedValue(['mundo-escaninhos-readonly-v1']);
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { keys: keysSpy, delete: deleteSpy },
    });
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });

    const studentOnlyWa: StudentListItem = {
      ...SAMPLE_STUDENTS[1],
      whatsapp: {
        guardianUrl: null,
        studentUrl: 'https://wa.me/5531988889999',
        hasDistinctStudent: false,
        primaryUrl: 'https://wa.me/5531988889999',
      },
    };
    const initialList: StudentListItem[] = [SAMPLE_STUDENTS[0], studentOnlyWa, SAMPLE_STUDENTS[2]];

    const onUpdatePayment = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        code: 'INTERNAL_ERROR',
        message: 'Falha temporária ao salvar.',
      })
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        ok: true,
        data: {
          studentId: 'st-joao-2',
          schoolUnitId: 'u-esnasp',
          paymentStatus: 'paid',
          paidAt: '2027-01-12T15:00:00.000Z',
          unitKpis: {
            schoolUnitId: 'u-esnasp',
            freeLockersCount: 61,
            paidUnallocatedCount: 4,
            pendingPaymentCount: 3,
          },
        },
      });

    const onOpenSchoolReport = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: {
          schoolUnitId: 'u-esnasp',
          coverage: { allocatedCount: 1, paidCount: 2, coveragePct: 50 },
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Entre novamente para continuar.',
      });

    const { rerender } = render(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={INITIAL_KPIS}>
          <StudentsListView
            initialStudents={initialList}
            onUpdatePayment={onUpdatePayment}
            onOpenSchoolReport={onOpenSchoolReport}
          />
        </AppShell>
      </OfflineProvider>
    );

    // Fallback guardianUrl === null && studentUrl !== null -> link direto wa.me sem sheet
    const pendingCard = screen.getByRole('article', { name: 'Aluno Joao Pedro' });
    const studentOnlyLink = within(pendingCard).getByRole('link', { name: 'WhatsApp' });
    expect(studentOnlyLink).toHaveAttribute('href', 'https://wa.me/5531988889999');

    // 1. Erro não-B1: exibe toast, mantém status Pendente e reabilita botão
    fireEvent.click(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' }));
    await waitFor(() => {
      expect(screen.getByText('Falha temporária ao salvar.')).toBeInTheDocument();
    });
    expect(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' })).toBeEnabled();
    expect(pendingCard).toHaveTextContent('Pendente');

    // 2. Promise rejeitada: exibe toast padrão, mantém status Pendente e reabilita botão
    fireEvent.click(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' }));
    await waitFor(() => {
      expect(
        screen.getByText('Não foi possível salvar o pagamento. Tente novamente.')
      ).toBeInTheDocument();
    });
    expect(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' })).toBeEnabled();
    expect(pendingCard).toHaveTextContent('Pendente');

    // 3. Sucesso aplica override local; rerender com novas props invalida kpiOverrides e paymentOverrideState
    fireEvent.click(within(pendingCard).getByRole('button', { name: 'Marcar como Pago' }));
    await waitFor(() => {
      expect(screen.getByText('Pagamento salvo para Joao Pedro!')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /4\s*Pagos sem armário/i })).toBeInTheDocument();

    const refreshedKpis: Record<string, UnitKpis> = {
      ...INITIAL_KPIS,
      'u-esnasp': {
        schoolUnitId: 'u-esnasp',
        freeLockersCount: 60,
        paidUnallocatedCount: 5,
        pendingPaymentCount: 2,
      },
    };
    const refreshedStudents: StudentListItem[] = initialList.map((s) => ({ ...s }));
    rerender(
      <OfflineProvider>
        <AppShell units={ACTIVE_UNITS} initialUnitKpis={refreshedKpis}>
          <StudentsListView
            initialStudents={refreshedStudents}
            onUpdatePayment={onUpdatePayment}
            onOpenSchoolReport={onOpenSchoolReport}
          />
        </AppShell>
      </OfflineProvider>
    );
    expect(screen.getByRole('button', { name: /5\s*Pagos sem armário/i })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Aluno Joao Pedro' })).toHaveTextContent('Pendente');

    // 4. Exclusividade reversa: abrir Lista p/ escola enquanto UnitSelectorSheet está aberto fecha o seletor
    fireEvent.click(screen.getByRole('button', { name: 'Trocar unidade escolar' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Selecionar Unidade Escolar');
    fireEvent.click(screen.getByRole('button', { name: 'Lista p/ escola' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog')).toHaveTextContent('Lista p/ escola');

    // Clipboard undefined exibe fallback textarea
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Copiar lista' }));
    expect(
      within(screen.getByRole('dialog')).getByRole('textbox', {
        name: 'Texto da lista escolar para cópia manual',
      })
    ).toBeInTheDocument();

    // Fecha por tecla Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Fecha B1 sheet por clique no backdrop
    const allocatedCard = screen.getByRole('article', { name: 'Aluno Sofia Almeida' });
    fireEvent.click(within(allocatedCard).getByRole('button', { name: 'Desmarcar Pago' }));
    const b1Backdrop = screen.getByRole('dialog');
    fireEvent.click(b1Backdrop);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 5. UNAUTHORIZED em onOpenSchoolReport fecha dialog, limpa caches e redireciona para /login?reason=expired
    fireEvent.click(screen.getByRole('button', { name: 'Lista p/ escola' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(keysSpy).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalledWith('mundo-escaninhos-readonly-v1');
      expect(mockRouterReplace).toHaveBeenCalledWith('/login?reason=expired');
    });
  });
});
