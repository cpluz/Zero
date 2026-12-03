import { Outlet, redirect } from 'react-router';
import { brand } from '@/lib/brand';

export function clientLoader() {
  if (!brand.showLanding) throw redirect('/login');
  return null;
}

export default function FullWidthLayout() {
  return <Outlet />;
}
