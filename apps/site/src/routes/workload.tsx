import { createFileRoute } from '@tanstack/react-router';
import { docHead } from '../components/DocPage.tsx';
import { WORKLOAD_TITLE, WorkloadPage } from '../components/Workload.tsx';
import { REAL } from '../data/real.ts';
import { REAL_ACCURACY } from '../data/real-accuracy.ts';
import { REAL_400_ACCURACY } from '../data/real-400-accuracy.ts';
import { WEATHER_12_ACCURACY, WEATHER_15_ACCURACY } from '../data/weather-accuracy.ts';

export const Route = createFileRoute('/workload')({
  head: () => docHead('/workload', WORKLOAD_TITLE),
  component: () => <WorkloadPage file={REAL_ACCURACY} real={REAL} real400={REAL_400_ACCURACY} weather15={WEATHER_15_ACCURACY} weather12={WEATHER_12_ACCURACY} />,
});
