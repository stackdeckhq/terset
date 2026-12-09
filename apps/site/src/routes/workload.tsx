import { createFileRoute } from '@tanstack/react-router';
import { docHead } from '../components/DocPage.tsx';
import { WORKLOAD_TITLE, WorkloadPage } from '../components/Workload.tsx';
import { REAL } from '../data/real.ts';

export const Route = createFileRoute('/workload')({
  head: () => docHead('/workload', WORKLOAD_TITLE),
  component: () => <WorkloadPage real={REAL} />,
});
