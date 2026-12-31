import { z } from 'zod';
import type { PaymentStatus } from '@/db/schema';

export const PAYMENT_FILTERS = ['all', 'pending', 'paid'] as const;
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

export const ALLOCATION_FILTERS = ['all', 'unallocated', 'allocated'] as const;
export type AllocationFilter = (typeof ALLOCATION_FILTERS)[number];

export interface StudentFilters {
  payment: PaymentFilter;
  allocation: AllocationFilter;
  search: string;
}

export const DEFAULT_STUDENT_FILTERS: StudentFilters = {
  payment: 'all',
  allocation: 'all',
  search: '',
};

export interface FilterableStudent {
  fullName: string;
  paymentStatus: PaymentStatus;
  allocatedLockerNumber: number | null;
}

export type RawSearchParamsInput =
  | URLSearchParams
  | Record<string, string | string[] | undefined>
  | null
  | undefined;

const MAX_SEARCH_LENGTH = 120;

export const studentsApiQuerySchema = z.object({
  unitId: z.string().uuid().optional(),
  unitSlug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  payment: z.enum(PAYMENT_FILTERS).default('all'),
  allocation: z.enum(ALLOCATION_FILTERS).default('all'),
  q: z.string().max(MAX_SEARCH_LENGTH).default(''),
});

export type StudentsApiQuery = z.infer<typeof studentsApiQuerySchema>;

/**
 * Normaliza nome de aluno para busca e detecção de homônimos insensível a acentos, caixa e espaços extras.
 */
export function normalizeStudentName(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value
    .replace(/\u00A0/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Identifica IDs de alunos com possível duplicidade (mesmo nome normalizado na mesma unidade escolar).
 * Deve ser executado sobre o conjunto completo da unidade ANTES da aplicação de sub-filtros.
 */
export function computeDuplicateStudentIds<
  T extends { id: string; schoolUnitId: string; fullName: string },
>(students: readonly T[]): Set<string> {
  const groups = new Map<string, string[]>();

  for (const student of students) {
    const normalized = normalizeStudentName(student.fullName);
    if (!normalized) {
      continue;
    }
    const key = `${student.schoolUnitId}::${normalized}`;
    const existing = groups.get(key);
    if (existing) {
      existing.push(student.id);
    } else {
      groups.set(key, [student.id]);
    }
  }

  const duplicateIds = new Set<string>();
  for (const ids of groups.values()) {
    if (ids.length >= 2) {
      for (const id of ids) {
        duplicateIds.add(id);
      }
    }
  }

  return duplicateIds;
}

/**
 * Aplica filtros combinados de pagamento, alocação e busca sem acentos por nome.
 */
export function filterStudents<T extends FilterableStudent>(
  students: readonly T[],
  filters: Partial<StudentFilters>
): T[] {
  const payment = filters.payment ?? 'all';
  const allocation = filters.allocation ?? 'all';
  const normalizedSearch = normalizeStudentName(filters.search);

  return students.filter((student) => {
    if (payment !== 'all' && student.paymentStatus !== payment) {
      return false;
    }
    if (allocation === 'unallocated' && student.allocatedLockerNumber !== null) {
      return false;
    }
    if (allocation === 'allocated' && student.allocatedLockerNumber === null) {
      return false;
    }
    if (
      normalizedSearch.length > 0 &&
      !normalizeStudentName(student.fullName).includes(normalizedSearch)
    ) {
      return false;
    }
    return true;
  });
}

export function hasActiveStudentFilters(filters: StudentFilters): boolean {
  return (
    filters.payment !== 'all' ||
    filters.allocation !== 'all' ||
    normalizeStudentName(filters.search).length > 0
  );
}

function readFirstParam(input: RawSearchParamsInput, key: string): string | undefined {
  if (!input) {
    return undefined;
  }
  if (input instanceof URLSearchParams) {
    return input.get(key) ?? undefined;
  }
  const value = input[key];
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

/**
 * Interpreta query params de `/alunos` de forma segura (fallback para valores padrão quando ausentes ou inválidos).
 */
export function parseStudentFilterParams(input: RawSearchParamsInput): StudentFilters {
  const rawPayment = readFirstParam(input, 'payment');
  const rawAllocation = readFirstParam(input, 'allocation');
  const rawSearch = readFirstParam(input, 'q');

  const payment: PaymentFilter =
    rawPayment && (PAYMENT_FILTERS as readonly string[]).includes(rawPayment)
      ? (rawPayment as PaymentFilter)
      : 'all';

  const allocation: AllocationFilter =
    rawAllocation && (ALLOCATION_FILTERS as readonly string[]).includes(rawAllocation)
      ? (rawAllocation as AllocationFilter)
      : 'all';

  const search = typeof rawSearch === 'string' ? rawSearch.trim().slice(0, MAX_SEARCH_LENGTH) : '';

  return {
    payment,
    allocation,
    search,
  };
}

/**
 * Serializa apenas os filtros ativos para querystring de `/alunos`.
 */
export function buildStudentsQueryString(filters: StudentFilters): string {
  const params = new URLSearchParams();
  if (filters.payment !== 'all') {
    params.set('payment', filters.payment);
  }
  if (filters.allocation !== 'all') {
    params.set('allocation', filters.allocation);
  }
  const trimmedSearch = filters.search.trim();
  if (trimmedSearch.length > 0) {
    params.set('q', trimmedSearch.slice(0, MAX_SEARCH_LENGTH));
  }
  return params.toString();
}
