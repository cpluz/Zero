import HomeContent from '@/components/home/HomeContent';
import { redirect } from 'react-router';
import { brand } from '@/lib/brand';

export function clientLoader() {
  if (!brand.showLanding) throw redirect('/login');
  return null;
}

export default function HomeRoute() {
  return <HomeContent />;
}
