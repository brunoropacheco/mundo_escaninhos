import { StudentsListView } from '@/components/students-list-view';
import { requireManagerSession } from '@/modules/auth/guard';
import { parseStudentFilterParams } from '@/modules/students/filters';
import { listActiveUnitStudents } from '@/modules/students/queries';
import {
  recordSchoolReportCoverageAction,
  updateStudentPaymentAction,
} from '../actions';

export const dynamic = 'force-dynamic';

interface AlunosPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AlunosPage({ searchParams }: AlunosPageProps = {}) {
  await requireManagerSession();
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialFilters = parseStudentFilterParams(resolvedSearchParams);
  const students = await listActiveUnitStudents();

  return (
    <StudentsListView
      initialStudents={students}
      initialFilters={initialFilters}
      onUpdatePayment={updateStudentPaymentAction}
      onOpenSchoolReport={recordSchoolReportCoverageAction}
    />
  );
}
